const express = require('express');
const { Op } = require('sequelize');
const {
  Event,
  Category,
  Location,
  Ticket,
  Registration,
  Payment
} = require('../common/models/associations');
const EventController = require('./controller');
const { check } = require('../common/middlewares/IsAuthenticated');
const { has } = require('../common/middlewares/CheckPermission');
const sequelize = require('../common/database');
const { getIstanbulDateTime, hasReachedEventTime } = require('./event-time');
const router = express.Router();
function validCoordinates(latitude, longitude) {
  if (latitude === null && longitude === null) {
    return true;
  }

  return Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 &&
    Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
}
router.use('/:eventId/reviews', require('./reviews'));

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === value
  );
}

function isValidId(value) {
  return (
    typeof value === 'string' &&
    /^[1-9]\d*$/.test(value) &&
    Number(value) <= 2147483647
  );
}

function toEventResponse(event) {
  const {
    category,
    location,
    tickets = [],
    ...fields
  } = event.get({ plain: true });

  const ticketOptions = tickets.map((ticket) => ({
    ticket_id: ticket.ticket_id,
    type: ticket.ticket_type,
    price: Number(ticket.price),
    remaining: ticket.available_quantity
  }));

  return {
    ...fields,
    description: fields.description ?? '',
    date: fields.event_date,
    city: location?.city ?? '',
    location: location?.name ?? '',
    category: category?.name ?? '',
    price: ticketOptions.length
      ? Math.min(...ticketOptions.map((ticket) => ticket.price))
      : null,
    tickets: ticketOptions
  };
}

router.get('/', async (req, res) => {
  const { city, categoryId, startDate, endDate } = req.query;

  if (
    (city !== undefined && (typeof city !== 'string' || !city.trim())) ||
    (categoryId !== undefined && !isValidId(categoryId)) ||
    (startDate !== undefined && !isValidDate(startDate)) ||
    (endDate !== undefined && !isValidDate(endDate)) ||
    (startDate && endDate && startDate > endDate)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Şehir, kategori veya tarih filtresi geçersiz.'
    });
  }

  const where = {};

  if (categoryId) {
    where.category_id = Number(categoryId);
  }

  if (startDate || endDate) {
    where.event_date = {};

    if (startDate) {
      where.event_date[Op.gte] = startDate;
    }

    if (endDate) {
      where.event_date[Op.lte] = endDate;
    }
  }

  const locationInclude = {
    model: Location,
    as: 'location'
  };

  if (city) {
    locationInclude.where = { city: city.trim() };
    locationInclude.required = true;
  }

  try {
    const events = await Event.findAll({
      where,
      include: [
        {
          model: Category,
          as: 'category'
        },
        locationInclude,
        {
          model: Ticket,
          as: 'tickets'
        }
      ],
      order: [
        ['event_date', 'ASC'],
        ['start_time', 'ASC'],
        ['event_id', 'ASC']
      ]
    });

    return res.json({
      success: true,
      data: events.map(toEventResponse)
    });
  } catch (error) {
    console.error('Etkinlik listeleme hatası:', error);

    return res.status(500).json({
      success: false,
      message: 'Etkinlikler listelenemedi.'
    });
  }
});
router.get('/recommendations', check, async (req, res) => {
  try {
    const registrations = await Registration.findAll({
      where: {
        user_id: req.user.user_id,
        status: { [Op.in]: ['PENDING', 'CONFIRMED'] }
      },
      attributes: ['event_id', 'status'],
      include: [{ association: 'event', attributes: ['category_id'] }]
    });

    const joinedEventIds = registrations.map((item) => item.event_id);
    const categoryIds = [...new Set(
      registrations
        .filter((item) => item.status === 'CONFIRMED')
        .map((item) => item.event?.category_id)
        .filter((id) => id != null)
    )];

        const [today, currentTime] = getIstanbulDateTime();

    const where = {
      status: 'ACTIVE',
      [Op.or]: [
        { event_date: { [Op.gt]: today } },
        {
          event_date: today,
          [Op.or]: [
            { start_time: null },
            { start_time: { [Op.gt]: currentTime } }
          ]
        }
      ],
      [Op.and]: sequelize.literal(`
        EXISTS (
          SELECT 1
          FROM "tickets" AS "available_ticket"
          WHERE "available_ticket"."event_id" = "Event"."event_id"
            AND "available_ticket"."available_quantity" > 0
        )
      `)
    };

    const options = {
      include: ['category', 'location', 'tickets'],
      order: [['event_date', 'ASC'], ['start_time', 'ASC'], ['event_id', 'ASC']]
    };

    const limit = 6;
    const preferred = categoryIds.length
      ? await Event.findAll({
          ...options,
          where: {
            ...where,
            category_id: { [Op.in]: categoryIds },
            event_id: { [Op.notIn]: joinedEventIds }
          },
          limit
        })
      : [];

    const excludedIds = [
      ...joinedEventIds,
      ...preferred.map((event) => event.event_id)
    ];

    const upcoming = preferred.length < limit
      ? await Event.findAll({
          ...options,
          where: {
            ...where,
            ...(excludedIds.length
              ? { event_id: { [Op.notIn]: excludedIds } }
              : {})
          },
          limit: limit - preferred.length
        })
      : [];

    return res.json({
      success: true,
      data: [...preferred, ...upcoming].map(toEventResponse)
    });
  } catch (error) {
    console.error('Etkinlik önerisi hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Etkinlik önerileri getirilemedi.'
    });
  }
});
router.get('/:eventId', async (req, res) => {
  const { eventId } = req.params;

  if (!isValidId(eventId)) {
    return res.status(400).json({
      success: false,
      message: 'Geçersiz etkinlik numarası.'
    });
  }

  try {
    const event = await Event.findByPk(Number(eventId), {
      include: [
        {
          model: Category,
          as: 'category'
        },
        {
          model: Location,
          as: 'location'
        },
        {
          model: Ticket,
          as: 'tickets'
        }
      ]
    });

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Etkinlik bulunamadı.'
      });
    }

    return res.json({
      success: true,
      data: toEventResponse(event)
    });
  } catch (error) {
    console.error('Etkinlik detay hatası:', error);

    return res.status(500).json({
      success: false,
      message: 'Etkinlik detayı alınamadı.'
    });
  }
});
router.post('/', check, has('ADMIN'), EventController.createEvent);
router.put('/:eventId', check, has('ADMIN'), EventController.updateEvent);
router.delete('/:eventId', check, has('ADMIN'), EventController.deleteEvent);
router.post('/:eventId/tickets', check, has('ADMIN'), async (req, res) => {
  const { eventId } = req.params;
  const { ticket_type, price, total_quantity } = req.body ?? {};
  const type = typeof ticket_type === 'string' ? ticket_type.trim() : '';
  const priceText =
    typeof price === 'number' || typeof price === 'string'
      ? String(price).trim()
      : '';

  if (
    !isValidId(eventId) ||
    !type ||
    type.length > 100 ||
    !/^\d{1,8}(\.\d{1,2})?$/.test(priceText) ||
    Number(priceText) <= 0 ||
    !Number.isInteger(total_quantity) ||
    total_quantity < 1 ||
    total_quantity > 2147483647
  ) {
    return res.status(400).json({
      success: false,
      message: 'Etkinlik numarası, bilet türü, fiyat veya kontenjan geçersiz.'
    });
  }

  try {
    const result = await sequelize.transaction(async (transaction) => {
      const event = await Event.findByPk(Number(eventId), {
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!event) {
        return { status: 404, message: 'Etkinlik bulunamadı.' };
      }

      const allocated = await Ticket.sum('total_quantity', {
        where: { event_id: event.event_id },
        transaction
      });

      if (
        event.capacity !== null &&
        Number(allocated ?? 0) + total_quantity > event.capacity
      ) {
        return { status: 409, message: 'Bilet toplamı etkinlik kapasitesini aşamaz.' };
      }

      const ticket = await Ticket.create({
        event_id: event.event_id,
        ticket_type: type,
        price: priceText,
        total_quantity,
        available_quantity: total_quantity
      }, { transaction });

      return { status: 201, ticket };
    });

    if (!result.ticket) {
      return res.status(result.status).json({
        success: false,
        message: result.message
      });
    }

    return res.status(201).json({ success: true, data: result.ticket });
  } catch (error) {
    console.error('Bilet oluşturma hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Bilet oluşturulamadı.'
    });
  }
});
router.patch('/:eventId/tickets/:ticketId', check, has('ADMIN'), async (req, res) => {
  const { eventId, ticketId } = req.params;
  const { price, total_quantity } = req.body ?? {};
  const changesPrice = price !== undefined;
  const changesQuantity = total_quantity !== undefined;
  const priceText =
    typeof price === 'number' || typeof price === 'string'
      ? String(price).trim()
      : '';

  if (
    !isValidId(eventId) ||
    !isValidId(ticketId) ||
    (!changesPrice && !changesQuantity) ||
    (changesPrice && (
      !/^\d{1,8}(\.\d{1,2})?$/.test(priceText) || Number(priceText) <= 0
    )) ||
    (changesQuantity && (
      !Number.isInteger(total_quantity) ||
      total_quantity < 1 ||
      total_quantity > 2147483647
    ))
  ) {
    return res.status(400).json({
      success: false,
      message: 'Etkinlik numarası, bilet numarası, fiyat veya kontenjan geçersiz.'
    });
  }

  try {
    const result = await sequelize.transaction(async (transaction) => {
      const event = await Event.findByPk(Number(eventId), {
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!event) {
        return { status: 404, message: 'Etkinlik bulunamadı.' };
      }

      const ticket = await Ticket.findOne({
        where: { ticket_id: Number(ticketId), event_id: event.event_id },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!ticket) {
        return { status: 404, message: 'Bu etkinliğe ait bilet bulunamadı.' };
      }

      const updates = {};

      if (changesPrice) {
        updates.price = priceText;
      }

      if (changesQuantity) {
        const reserved = ticket.total_quantity - ticket.available_quantity;

        if (total_quantity < reserved) {
          return { status: 409, message: 'Kontenjan ayrılan bilet sayısının altına düşemez.' };
        }

        const allocated = await Ticket.sum('total_quantity', {
          where: { event_id: event.event_id },
          transaction
        });

        const newTotal = Number(allocated ?? 0) - ticket.total_quantity + total_quantity;

        if (event.capacity !== null && newTotal > event.capacity) {
          return { status: 409, message: 'Bilet toplamı etkinlik kapasitesini aşamaz.' };
        }

        updates.total_quantity = total_quantity;
        updates.available_quantity = total_quantity - reserved;
      }

      await ticket.update(updates, { transaction });
      return { ticket };
    });

    if (!result.ticket) {
      return res.status(result.status).json({
        success: false,
        message: result.message
      });
    }

    return res.json({ success: true, data: result.ticket });
  } catch (error) {
    console.error('Bilet güncelleme hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Bilet güncellenemedi.'
    });
  }
});
router.delete('/:eventId/tickets/:ticketId', check, has('ADMIN'), async (req, res) => {
  const { eventId, ticketId } = req.params;

  if (!isValidId(eventId) || !isValidId(ticketId)) {
    return res.status(400).json({
      success: false,
      message: 'Etkinlik veya bilet numarası geçersiz.'
    });
  }

  try {
    const result = await sequelize.transaction(async (transaction) => {
      const event = await Event.findByPk(Number(eventId), {
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!event) {
        return { status: 404, message: 'Etkinlik bulunamadı.' };
      }

      const ticket = await Ticket.findOne({
        where: { ticket_id: Number(ticketId), event_id: event.event_id },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!ticket) {
        return { status: 404, message: 'Bu etkinliğe ait bilet bulunamadı.' };
      }

      const registration = await Registration.findOne({
        where: { ticket_id: ticket.ticket_id },
        attributes: ['registration_id'],
        transaction
      });

      if (registration) {
        return { status: 409, message: 'Katılım kaydı bulunan bilet türü silinemez.' };
      }

      await ticket.destroy({ transaction });
      return { status: 200, message: 'Bilet türü silindi.' };
    });

    return res.status(result.status).json({
      success: result.status === 200,
      message: result.message
    });
  } catch (error) {
    console.error('Bilet silme hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Bilet türü silinemedi.'
    });
  }
});
router.post('/:eventId/registrations', check, async (req, res) => {
  const { eventId } = req.params;
  const { ticket_id: ticketId } = req.body ?? {};

  if (
    !isValidId(eventId) ||
    !Number.isInteger(ticketId) ||
    ticketId < 1 ||
    ticketId > 2147483647
  ) {
    return res.status(400).json({
      success: false,
      message: 'Etkinlik veya bilet numarası geçersiz.'
    });
  }

  try {
    const result = await sequelize.transaction(async (transaction) => {
      const event = await Event.findByPk(Number(eventId), {
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!event) {
        return { status: 404, message: 'Etkinlik bulunamadı.' };
      }

      if (event.status !== 'ACTIVE') {
        return { status: 409, message: 'Bu etkinlik katılıma açık değil.' };
      }
      if (hasReachedEventTime(event, event.start_time)) {
        return { status: 409, message: 'Başlamış etkinliklere kayıt yapılamaz.' };
      }
      const ticket = await Ticket.findOne({
        where: { ticket_id: ticketId, event_id: event.event_id },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!ticket) {
        return { status: 404, message: 'Bu etkinliğe ait bilet bulunamadı.' };
      }

      const existingRegistration = await Registration.findOne({
        where: {
          user_id: req.user.user_id,
          event_id: event.event_id,
          status: { [Op.in]: ['PENDING', 'CONFIRMED'] }
        },
        transaction
      });

      if (existingRegistration) {
        return { status: 409, message: 'Bu etkinlik için zaten katılım kaydın var.' };
      }

      if (ticket.available_quantity < 1) {
        return { status: 409, message: 'Bu bilet türü için kontenjan kalmadı.' };
      }

      const registration = await Registration.create({
        user_id: req.user.user_id,
        event_id: event.event_id,
        ticket_id: ticket.ticket_id,
        registration_date: new Date(),
        status: 'PENDING'
      }, { transaction });

      await ticket.decrement('available_quantity', { by: 1, transaction });

      return { registration };
    });

    if (!result.registration) {
      return res.status(result.status).json({
        success: false,
        message: result.message
      });
    }

    return res.status(201).json({ success: true, data: result.registration });
  } catch (error) {
    console.error('Katılım oluşturma hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Katılım kaydı oluşturulamadı.'
    });
  }
});
router.get('/registrations/me', check, async (req, res) => {
  try {
    const registrations = await Registration.findAll({
      where: { user_id: req.user.user_id },
      attributes: [
        'registration_id', 'event_id', 'ticket_id', 'registration_date', 'status'
      ],
      include: [
        { association: 'event', attributes: ['event_id', 'title', 'event_date'] },
        { association: 'ticket', attributes: ['ticket_id', 'ticket_type', 'price'] }
      ],
      order: [['registration_date', 'DESC'], ['registration_id', 'DESC']]
    });

    return res.json({ success: true, data: registrations });
  } catch (error) {
    console.error('Katılım listeleme hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Katılım kayıtları listelenemedi.'
    });
  }
});

router.patch('/:eventId/registrations/:registrationId/cancel', check, async (req, res) => {
  const { eventId, registrationId } = req.params;

  if (!isValidId(eventId) || !isValidId(registrationId)) {
    return res.status(400).json({
      success: false,
      message: 'Etkinlik veya katılım numarası geçersiz.'
    });
  }

  try {
    const result = await sequelize.transaction(async (transaction) => {
      const event = await Event.findByPk(Number(eventId), {
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!event) {
        return { status: 404, message: 'Etkinlik bulunamadı.' };
      }

      const registration = await Registration.findOne({
        where: {
          registration_id: Number(registrationId),
          event_id: event.event_id,
          user_id: req.user.user_id
        },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!registration) {
        return { status: 404, message: 'Katılım kaydı bulunamadı.' };
      }

      if (registration.status === 'CANCELLED') {
        return { registration };
      }

            let paymentToRefund = null;

      if (registration.status === 'CONFIRMED') {
        if (event.status === 'COMPLETED') {
          return { status: 409, message: 'Tamamlanmış etkinliğin katılımı iptal edilemez.' };
        }

        if (process.env.ENABLE_TEST_PAYMENTS !== 'true') {
          return { status: 409, message: 'Test iadesi etkin değil.' };
        }

        paymentToRefund = await Payment.findOne({
          where: {
            registration_id: registration.registration_id,
            provider_reference: `TEST-${registration.registration_id}`,
            status: 'SUCCESS',
            refunded_at: null
          },
          transaction,
          lock: transaction.LOCK.UPDATE
        });

        if (!paymentToRefund) {
          return { status: 409, message: 'İade edilebilir test ödemesi bulunamadı.' };
        }
      } else if (registration.status !== 'PENDING') {
        return { status: 409, message: 'Bu katılım iptal edilemez.' };
      }

      const ticket = await Ticket.findOne({
        where: { ticket_id: registration.ticket_id, event_id: event.event_id },
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!ticket || ticket.available_quantity >= ticket.total_quantity) {
        return { status: 409, message: 'Bilet kontenjanı geri yüklenemedi.' };
      }
if (paymentToRefund) {
  await paymentToRefund.update({ refunded_at: new Date() }, { transaction });
}
      await registration.update({ status: 'CANCELLED' }, { transaction });
      await ticket.increment('available_quantity', { by: 1, transaction });

      return { registration };
    });

    if (!result.registration) {
      return res.status(result.status).json({
        success: false,
        message: result.message
      });
    }

    return res.json({ success: true, data: result.registration });
  } catch (error) {
    console.error('Katılım iptal hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Katılım kaydı iptal edilemedi.'
    });
  }
});
router.post(
  '/:eventId/registrations/:registrationId/test-payment',
  check,
  has('ADMIN'),
  async (req, res) => {
    const { eventId, registrationId } = req.params;

    if (process.env.ENABLE_TEST_PAYMENTS !== 'true') {
      return res.status(404).json({
        success: false,
        message: 'Test ödeme rotası kapalı.'
      });
    }

    if (!isValidId(eventId) || !isValidId(registrationId)) {
      return res.status(400).json({
        success: false,
        message: 'Etkinlik veya katılım numarası geçersiz.'
      });
    }

    try {
      const result = await sequelize.transaction(async (transaction) => {
        const event = await Event.findByPk(Number(eventId), {
          transaction,
          lock: transaction.LOCK.UPDATE
        });

        if (!event) {
          return { status: 404, message: 'Etkinlik bulunamadı.' };
        }

        const registration = await Registration.findOne({
          where: {
            registration_id: Number(registrationId),
            event_id: event.event_id,
            user_id: req.user.user_id
          },
          transaction,
          lock: transaction.LOCK.UPDATE
        });

        if (!registration) {
          return { status: 404, message: 'Katılım kaydı bulunamadı.' };
        }

        const reference = `TEST-${registration.registration_id}`;

        const existingPayment = await Payment.findOne({
          where: {
            registration_id: registration.registration_id,
            provider_reference: reference,
            status: 'SUCCESS'
          },
          transaction
        });

        if (existingPayment && registration.status === 'CONFIRMED') {
          return { status: 200, payment: existingPayment, registration };
        }

        if (registration.status !== 'PENDING' || event.status !== 'ACTIVE') {
          return { status: 409, message: 'Bu katılım için ödeme alınamaz.' };
        }

        const ticket = await Ticket.findOne({
          where: { ticket_id: registration.ticket_id, event_id: event.event_id },
          transaction,
          lock: transaction.LOCK.UPDATE
        });

        if (!ticket || Number(ticket.price) <= 0) {
          return { status: 409, message: 'Geçerli bilet fiyatı bulunamadı.' };
        }

        const payment = await Payment.create({
          registration_id: registration.registration_id,
          amount: ticket.price,
          status: 'SUCCESS',
          provider_reference: reference,
          created_at: new Date()
        }, { transaction });

        await registration.update({ status: 'CONFIRMED' }, { transaction });

        return { status: 201, payment, registration };
      });

      if (!result.payment) {
        return res.status(result.status).json({
          success: false,
          message: result.message
        });
      }

      return res.status(result.status).json({
        success: true,
        data: {
          payment_id: result.payment.payment_id,
          amount: result.payment.amount,
          payment_status: result.payment.status,
          registration_id: result.registration.registration_id,
          registration_status: result.registration.status
        }
      });
    } catch (error) {
      console.error('Test ödeme hatası:', error);
      return res.status(500).json({
        success: false,
        message: 'Test ödemesi kaydedilemedi.'
      });
    }
  }
);
router.get('/:eventId/weather', async (req, res) => {
  const { eventId } = req.params;

  if (!isValidId(eventId)) {
    return res.status(400).json({
      success: false,
      message: 'Etkinlik numarası geçersiz.'
    });
  }

  try {
    const event = await Event.findByPk(Number(eventId), {
      attributes: ['event_id', 'event_date', 'is_outdoor'],
      include: [{
        association: 'location',
        attributes: ['city', 'latitude', 'longitude']
      }]
    });

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Etkinlik bulunamadı.'
      });
    }

    const data = {
      event_id: event.event_id,
      date: event.event_date,
      city: event.location?.city ?? null
    };

    if (!event.is_outdoor) {
      return res.json({
        success: true,
        data: { ...data, status: 'not_outdoor' }
      });
    }

    const { latitude, longitude } = event.location ?? {};

    if (latitude == null || longitude == null) {
      return res.json({
        success: true,
        data: { ...data, status: 'missing_location' }
      });
    }

    const today = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());

    const daysAhead =
      (Date.parse(event.event_date) - Date.parse(today)) / 86400000;

    if (daysAhead < 0 || daysAhead >= 16) {
      return res.json({
        success: true,
        data: { ...data, status: 'outside_forecast_range' }
      });
    }

    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      timezone: 'Europe/Istanbul',
      forecast_days: String(daysAhead + 1),
      daily: [
        'temperature_2m_max',
        'temperature_2m_min',
        'precipitation_probability_max',
        'wind_gusts_10m_max',
        'weather_code'
      ].join(',')
    }).toString();

    let daily;

    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });

      if (!response.ok) {
        throw new Error(`Open-Meteo HTTP ${response.status}`);
      }

      ({ daily } = await response.json());
    } catch (error) {
      console.error('Tahmin servisi hatası:', error.message);
      return res.status(502).json({
        success: false,
        message: 'Hava durumu servisine şu anda ulaşılamıyor.'
      });
    }

    const index = daily?.time?.indexOf(event.event_date) ?? -1;

    if (index === -1) {
      return res.json({
        success: true,
        data: { ...data, status: 'forecast_unavailable' }
      });
    }

    const rainProbability = daily.precipitation_probability_max?.[index] ?? null;
    const windGust = daily.wind_gusts_10m_max?.[index] ?? null;
    const weatherCode = daily.weather_code?.[index] ?? null;
    const warnings = [];

    if (rainProbability !== null && rainProbability >= 70) {
      warnings.push('Yağış olasılığı yüksek.');
    }

    if (windGust !== null && windGust >= 50) {
      warnings.push('Kuvvetli rüzgâr bekleniyor.');
    }

    if ([95, 96, 99].includes(weatherCode)) {
      warnings.push('Gök gürültülü fırtına tahmini var.');
    }

    return res.json({
      success: true,
      data: {
        ...data,
        status: 'available',
        temperature_max_c: daily.temperature_2m_max?.[index] ?? null,
        temperature_min_c: daily.temperature_2m_min?.[index] ?? null,
        precipitation_probability: rainProbability,
        wind_gust_kmh: windGust,
        weather_code: weatherCode,
        warnings
      }
    });
  } catch (error) {
    console.error('Etkinlik hava durumu hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Etkinliğin hava durumu getirilemedi.'
    });
  }
});
module.exports = router;