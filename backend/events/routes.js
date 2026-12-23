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
const EventReview = require('../common/models/EventReview');
const UserInterest = require('../common/models/UserInterest');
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
  total_quantity: ticket.total_quantity,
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
  const { city, categoryId, startDate, endDate, page, pageSize } = req.query;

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

  if (
    (page !== undefined && !isValidId(page)) ||
    (pageSize !== undefined && (!isValidId(pageSize) || Number(pageSize) > 100))
  ) {
    return res.status(400).json({
      success: false,
      message: 'Sayfa pozitif tam sayı, sayfa boyutu 1 ile 100 arasında olmalıdır.'
    });
  }

  const where = {};
  const paginated = page !== undefined || pageSize !== undefined;

  if (categoryId) {
    where.category_id = Number(categoryId);
  }

  if (startDate || endDate) {
    where.event_date = {};

    if (startDate) where.event_date[Op.gte] = startDate;
    if (endDate) where.event_date[Op.lte] = endDate;
  }

  const locationInclude = { model: Location, as: 'location' };

  if (city) {
    locationInclude.where = { city: city.trim() };
    locationInclude.required = true;
  }

  const options = {
    where,
    include: [
      { model: Category, as: 'category' },
      locationInclude,
      { model: Ticket, as: 'tickets', separate: paginated }
    ],
    order: [
      ['event_date', 'ASC'],
      ['start_time', 'ASC'],
      ['event_id', 'ASC']
    ]
  };

  try {
    if (!paginated) {
      const events = await Event.findAll(options);
      return res.json({ success: true, data: events.map(toEventResponse) });
    }

    const currentPage = Number(page ?? 1);
    const limit = Number(pageSize ?? 20);
    const { count, rows } = await Event.findAndCountAll({
      ...options,
      distinct: true,
      limit,
      offset: (currentPage - 1) * limit
    });

    return res.json({
      success: true,
      data: rows.map(toEventResponse),
      pagination: {
        page: currentPage,
        pageSize: limit,
        totalItems: count,
        totalPages: Math.ceil(count / limit)
      }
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
       const userId = req.user.user_id;
    const now = new Date();

    const [registrations, interests, reviews] = await Promise.all([
      Registration.findAll({
        where: {
          user_id: userId,
          status: { [Op.in]: ['PENDING', 'CONFIRMED'] }
        },
        attributes: ['event_id', 'status'],
        include: [{
          association: 'event',
          attributes: ['category_id', 'event_date', 'end_time', 'status']
        }]
      }),
      UserInterest.findAll({ where: { user_id: userId }, attributes: ['category_id'] }),
      EventReview.findAll({ where: { user_id: userId }, attributes: ['event_id', 'rating'] })
    ]);

    const joinedEventIds = registrations.map((item) => item.event_id);
    const scores = new Map(interests.map((item) => [item.category_id, 3]));
    const ratings = new Map(reviews.map((item) => [item.event_id, item.rating]));

    for (const registration of registrations) {
      const { event } = registration;

      if (
        registration.status !== 'CONFIRMED' || event?.category_id == null ||
        event.status === 'CANCELLED' || !hasReachedEventTime(event, event.end_time, now)
      ) {
        continue;
      }

      const rating = ratings.get(registration.event_id) ?? 3;
      const score = 1 + (rating - 3);
      scores.set(event.category_id, (scores.get(event.category_id) ?? 0) + score);
    }

    const [today, currentTime] = getIstanbulDateTime(now);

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

       if (joinedEventIds.length) {
      where.event_id = { [Op.notIn]: joinedEventIds };
    }

    const order = [['event_date', 'ASC'], ['start_time', 'ASC'], ['event_id', 'ASC']];
    const scoredCategories = [...scores].filter(([id, score]) =>
      Number.isInteger(id) && Number.isSafeInteger(score) && score !== 0
    );

    if (scoredCategories.length) {
      const clauses = scoredCategories.map(([id, score]) => `WHEN ${id} THEN ${score}`);
      order.unshift([
        sequelize.literal(`CASE "Event"."category_id" ${clauses.join(' ')} ELSE 0 END`),
        'DESC'
      ]);
    }

    const events = await Event.findAll({
      where,
      include: ['category', 'location', 'tickets'],
      order,
      limit: 6
    });

    return res.json({ success: true, data: events.map(toEventResponse) });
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
router.patch('/:eventId/cancel', check, has('ADMIN'), EventController.cancelEvent);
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
  const { ticket_id: ticketId, quantity = 1 } = req.body ?? {};

if (!Number.isInteger(quantity) || quantity < 1 || quantity > 2147483647) {
  return res.status(400).json({
    success: false,
    message: 'Bilet adedi pozitif bir tam sayı olmalıdır.'
  });
}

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

                  if (ticket.available_quantity < quantity) {
        return { status: 409, message: 'İstenen adet için yeterli bilet kalmadı.' };
      }

      const registration = await Registration.create({
        user_id: req.user.user_id,
        event_id: event.event_id,
        ticket_id: ticket.ticket_id,
        quantity,
        registration_date: new Date(),
        status: 'PENDING'
      }, { transaction });

      await ticket.decrement('available_quantity', { by: quantity, transaction });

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
        'registration_id', 'event_id', 'ticket_id','quantity', 'registration_date', 'status'
      ],
      include: [
  { association: 'event', attributes: ['event_id', 'title', 'event_date', 'status'] },
  { association: 'ticket', attributes: ['ticket_id', 'ticket_type', 'price'] },
  {
    association: 'payments',
    attributes: ['payment_id', 'status', 'amount', 'refunded_at'],
    required: false
  }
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
               if (event.status === 'COMPLETED' || hasReachedEventTime(event, event.end_time)) {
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

      if (!ticket || registration.quantity > ticket.total_quantity - ticket.available_quantity) {
  return { status: 409, message: 'Bilet kontenjanı geri yüklenemedi.' };
}
      if (paymentToRefund) {
        await paymentToRefund.update({ refunded_at: new Date() }, { transaction });
      } else {
        await Payment.update({ status: 'FAILED' }, {
          where: {
            registration_id: registration.registration_id,
            provider_reference: `TEST-${registration.registration_id}`,
            status: 'PENDING'
          },
          transaction
        });
      }
      await registration.update({ status: 'CANCELLED' }, { transaction });
      await ticket.increment('available_quantity', { by: registration.quantity, transaction });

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
router.use('/:eventId/registrations/:registrationId', require('./registration-payments'));
router.use('/:eventId/weather', require('./weather'));
module.exports = router;