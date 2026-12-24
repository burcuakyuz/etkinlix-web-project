const sequelize = require('../common/database');
const {
  User,
  Category,
  Location,
  Event,
  Ticket,
  Registration,
  Payment
} = require('../common/models/associations');

const { Op } = require('sequelize');
const { hasReachedEventTime } = require('./event-time');

const allowedStatuses = ['ACTIVE', 'CANCELLED', 'COMPLETED'];
const editableFields = [
  'title',
  'description',
  'event_date',
  'start_time',
  'end_time',
  'capacity',
  'status',
  'organizer_id',
  'category_id',
  'location_id',
  'is_outdoor'
];

function isValidId(value) {
  return (
    (typeof value === 'number' || /^\d+$/.test(String(value))) &&
    Number.isSafeInteger(Number(value)) &&
    Number(value) > 0
  );
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function normalizeTime(value) {
  if (value == null || value === '') {
    return null;
  }

  if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)) {
    return undefined;
  }

  return value.length === 5 ? `${value}:00` : value;
}

async function referenceExists(Model, id) {
  return id == null || Boolean(await Model.findByPk(Number(id)));
}

exports.createEvent = async (req, res) => {
  try {
    const body = req.body || {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const startTime = normalizeTime(body.start_time);
    const endTime = normalizeTime(body.end_time);
    const capacity = body.capacity;
    const status = body.status ?? 'ACTIVE';
    const isOutdoor = body.is_outdoor === undefined ? false : body.is_outdoor;

    if (typeof isOutdoor !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'is_outdoor true veya false olmalıdır.'
      });
    }

    if (!title || title.length > 200 || !isValidDate(body.event_date)) {
      return res.status(400).json({
        success: false,
        message: 'Başlık ve geçerli etkinlik tarihi zorunludur.'
      });
    }

    if (
      !isValidId(body.organizer_id) ||
      !isValidId(body.category_id) ||
      !isValidId(body.location_id)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Organizatör, kategori ve mekân zorunludur.'
      });
    }

    if (
      startTime === undefined ||
      endTime === undefined ||
      (startTime && endTime && startTime >= endTime)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Etkinlik saatlerini kontrol edin.'
      });
    }

    if (
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      capacity > 2147483647
    ) {
      return res.status(400).json({
        success: false,
        message: 'Kapasite pozitif bir tam sayı olmalıdır.'
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Etkinlik durumu geçersiz.'
      });
    }

    // İlk bilet bilgileri zorunludur.
    const initialTicket = body.initial_ticket;

    if (
      !initialTicket ||
      typeof initialTicket !== 'object' ||
      Array.isArray(initialTicket)
    ) {
      return res.status(400).json({
        success: false,
        message: 'İlk bilet bilgileri zorunludur.'
      });
    }

    const ticketType =
      typeof initialTicket.ticket_type === 'string'
        ? initialTicket.ticket_type.trim()
        : '';

    const rawPrice = initialTicket.price;
    const price = Number(rawPrice);
    const totalQuantity = initialTicket.total_quantity;

    if (!ticketType || ticketType.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Geçerli bir bilet türü giriniz.'
      });
    }

    if (
      !['number', 'string'].includes(typeof rawPrice) ||
      !/^\d+(\.\d{1,2})?$/.test(String(rawPrice)) ||
      !Number.isFinite(price) ||
      price < 0.01 ||
      price > 99999999.99
    ) {
      return res.status(400).json({
        success: false,
        message: 'Bilet fiyatı sıfırdan büyük ve geçerli olmalıdır.'
      });
    }

    if (!Number.isInteger(totalQuantity) || totalQuantity < 1) {
      return res.status(400).json({
        success: false,
        message: 'Bilet adedi pozitif bir tam sayı olmalıdır.'
      });
    }

    if (totalQuantity > capacity) {
      return res.status(400).json({
        success: false,
        message: 'Bilet adedi etkinlik kapasitesini aşamaz.'
      });
    }

    const organizerExists = await referenceExists(
      User,
      body.organizer_id
    );

    const categoryExists = await referenceExists(
      Category,
      body.category_id
    );

    const location = await Location.findByPk(
      Number(body.location_id)
    );

    if (!organizerExists || !categoryExists || !location) {
      return res.status(400).json({
        success: false,
        message: 'Organizatör, kategori veya mekân bulunamadı.'
      });
    }

    if (
      location.capacity != null &&
      capacity > location.capacity
    ) {
      return res.status(400).json({
        success: false,
        message: 'Etkinlik kapasitesi mekân kapasitesini aşamaz.'
      });
    }

    // Etkinlik ve ilk bilet tek transaction içinde oluşturulur.
    const result = await sequelize.transaction(async (transaction) => {
      const event = await Event.create({
        title,
        description: body.description ?? null,
        event_date: body.event_date,
        start_time: startTime,
        end_time: endTime,
        capacity,
        status,
        is_outdoor: isOutdoor,
        organizer_id: Number(body.organizer_id),
        category_id: Number(body.category_id),
        location_id: Number(body.location_id),
        created_at: new Date()
      }, { transaction });

      const ticket = await Ticket.create({
        event_id: event.event_id,
        ticket_type: ticketType,
        price,
        total_quantity: totalQuantity,
        available_quantity: totalQuantity
      }, { transaction });

      return {
        ...event.toJSON(),
        initial_ticket: ticket.toJSON()
      };
    });

    return res.status(201).json({
      success: true,
      message: 'Etkinlik ve ilk bilet başarıyla oluşturuldu.',
      data: result
    });

  } catch (error) {
    console.error('Etkinlik oluşturma hatası:', error);

    return res.status(500).json({
      success: false,
      message: 'Etkinlik ve ilk bilet oluşturulamadı.'
    });
  }
};
exports.updateEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    const body = req.body || {};

    if (!isValidId(eventId)) {
      return res.status(400).json({
        success: false,
        message: 'Etkinlik numarası geçersiz.'
      });
    }

    const unknownFields = Object.keys(body).filter(
      (field) => !editableFields.includes(field)
    );

    if (unknownFields.length > 0 || Object.keys(body).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Güncellenecek alanları kontrol edin.'
      });
    }

    const event = await Event.findByPk(Number(eventId));

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Etkinlik bulunamadı.'
      });
    }

    const updates = { ...body };

if (Object.hasOwn(body, 'is_outdoor') && typeof body.is_outdoor !== 'boolean') {
  return res.status(400).json({
    success: false,
    message: 'is_outdoor true veya false olmalıdır.'
  });
}
    if ('title' in body) {
      if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 200) {
        return res.status(400).json({
          success: false,
          message: 'Etkinlik başlığı geçersiz.'
        });
      }

      updates.title = body.title.trim();
    }

    if ('event_date' in body && !isValidDate(body.event_date)) {
      return res.status(400).json({
        success: false,
        message: 'Etkinlik tarihi geçersiz.'
      });
    }

    for (const field of ['start_time', 'end_time']) {
      if (field in body) {
        updates[field] = normalizeTime(body[field]);

        if (updates[field] === undefined) {
          return res.status(400).json({
            success: false,
            message: 'Etkinlik saati geçersiz.'
          });
        }
      }
    }

    if (
      'capacity' in body &&
      body.capacity != null &&
      (!Number.isInteger(body.capacity) || body.capacity < 1)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Kapasite pozitif bir tam sayı olmalıdır.'
      });
    }

    if ('status' in body && !allowedStatuses.includes(body.status)) {
      return res.status(400).json({
        success: false,
        message: 'Etkinlik durumu geçersiz.'
      });
    }
    if (body.status === 'CANCELLED') {
  return res.status(409).json({
    success: false,
    message: 'Etkinlik iptali için iptal endpointini kullanınız.'
  });
}

    for (const field of ['organizer_id', 'category_id', 'location_id']) {
      if (field in body && body[field] != null && !isValidId(body[field])) {
        return res.status(400).json({
          success: false,
          message: `${field} değeri geçersiz.`
        });
      }
    }

    const finalStart = updates.start_time ?? event.start_time;
    const finalEnd = updates.end_time ?? event.end_time;

    if (finalStart && finalEnd && finalStart >= finalEnd) {
      return res.status(400).json({
        success: false,
        message: 'Bitiş saati başlangıç saatinden sonra olmalıdır.'
      });
    }

    const checks = [
      ['organizer_id', User],
      ['category_id', Category],
      ['location_id', Location]
    ];

    for (const [field, Model] of checks) {
      if (field in updates && !(await referenceExists(Model, updates[field]))) {
        return res.status(400).json({
          success: false,
          message: `${field} için kayıt bulunamadı.`
        });
      }

      if (field in updates && updates[field] != null) {
        updates[field] = Number(updates[field]);
      }
    }

    const newCapacity = 'capacity' in updates ? updates.capacity : event.capacity;
    const newLocationId = 'location_id' in updates
      ? updates.location_id
      : event.location_id;

    if (newLocationId != null) {
      const location = await Location.findByPk(newLocationId);

      if (
        location?.capacity != null &&
        newCapacity != null &&
        newCapacity > location.capacity
      ) {
        return res.status(400).json({
          success: false,
          message: 'Etkinlik kapasitesi mekân kapasitesini aşamaz.'
        });
      }
    }

    if (newCapacity != null) {
      const ticketCapacity =
        Number(await Ticket.sum('total_quantity', {
          where: { event_id: Number(eventId) }
        })) || 0;

      if (newCapacity < ticketCapacity) {
        return res.status(400).json({
          success: false,
          message: 'Etkinlik kapasitesi mevcut bilet toplamından az olamaz.'
        });
      }
    }

    const updatedEvent = await sequelize.transaction(async (transaction) => {
  const lockedEvent = await Event.findByPk(Number(eventId), {
    transaction,
    lock: transaction.LOCK.UPDATE
  });

  if (!lockedEvent || lockedEvent.status === 'CANCELLED') {
    return null;
  }

  await lockedEvent.update(updates, { transaction });

  return lockedEvent;
});

if (!updatedEvent) {
  return res.status(409).json({
    success: false,
    message: 'Silinmiş veya iptal edilmiş etkinlik güncellenemez.'
  });
}

    return res.json({
      success: true,
      message: 'Etkinlik güncellendi.',
      data: updatedEvent
    });
  } catch (error) {
    console.error('Etkinlik güncelleme hatası:', error);

    return res.status(500).json({
      success: false,
      message: 'Etkinlik güncellenemedi.'
    });
  }
};

exports.deleteEvent = async (req, res) => {
  try {
    if (!isValidId(req.params.eventId)) {
      return res.status(400).json({
        success: false,
        message: 'Etkinlik numarası geçersiz.'
      });
    }

    const result = await sequelize.transaction(async (transaction) => {
      const event = await Event.findByPk(Number(req.params.eventId), {
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!event) {
        return {
          status: 404,
          body: { success: false, message: 'Etkinlik bulunamadı.' }
        };
      }

      const registrationCount = await Registration.count({
        where: { event_id: event.event_id },
        transaction
      });

      if (registrationCount > 0) {
        return {
          status: 409,
          body: {
            success: false,
            message: 'Katılım kaydı olan etkinlik silinemez.'
          }
        };
      }

      await Ticket.destroy({
        where: { event_id: event.event_id },
        transaction
      });

      await event.destroy({ transaction });

      return {
        status: 200,
        body: { success: true, message: 'Etkinlik silindi.' }
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    console.error('Etkinlik silme hatası:', error);

    return res.status(500).json({
      success: false,
      message: 'Etkinlik silinemedi.'
    });
  }
};
exports.cancelEvent = async (req, res) => {
  const { eventId } = req.params;

  if (!isValidId(eventId)) {
    return res.status(400).json({
      success: false,
      message: 'Etkinlik numarası geçersiz.'
    });
  }

  try {
    const result = await sequelize.transaction(async (transaction) => {
      const locked = {
        transaction,
        lock: transaction.LOCK.UPDATE
      };

      const fail = (status, message) => {
        const error = new Error(message);
        error.httpStatus = status;
        throw error;
      };

      const event = await Event.findByPk(Number(eventId), locked);

      if (!event) {
        fail(404, 'Etkinlik bulunamadı.');
      }

      if (event.status === 'CANCELLED') {
        return {
          event_id: event.event_id,
          status: 'CANCELLED',
          cancelled_registrations: 0,
          refunded_payments: 0,
          already_cancelled: true
        };
      }

      if (
        event.status === 'COMPLETED' ||
        hasReachedEventTime(event, event.end_time)
      ) {
        fail(409, 'Tamamlanmış etkinlik iptal edilemez.');
      }

      const registrations = await Registration.findAll({
        where: {
          event_id: event.event_id,
          status: {
            [Op.in]: ['PENDING', 'CONFIRMED']
          }
        },
        order: [['registration_id', 'ASC']],
        ...locked
      });

      let refundedPayments = 0;

      for (const registration of registrations) {
        const paymentWhere = {
          registration_id: registration.registration_id,
          provider_reference: `TEST-${registration.registration_id}`
        };

        const payment = await Payment.findOne({
          where: paymentWhere,
          ...locked
        });

        const ticket = await Ticket.findOne({
          where: {
            ticket_id: registration.ticket_id,
            event_id: event.event_id
          },
          ...locked
        });

        if (
          !ticket ||
          registration.quantity >
            ticket.total_quantity - ticket.available_quantity
        ) {
          fail(409, 'Bilet kontenjanı geri yüklenemedi.');
        }

        if (registration.status === 'CONFIRMED') {
          if (process.env.ENABLE_TEST_PAYMENTS !== 'true') {
            fail(409, 'Test iadesi etkin değil.');
          }

          if (
            !payment ||
            payment.status !== 'SUCCESS' ||
            payment.refunded_at
          ) {
            fail(409, 'İade edilebilir test ödemesi bulunamadı.');
          }

          await payment.update({
            refunded_at: new Date()
          }, { transaction });

          refundedPayments++;
        } else if (payment?.status === 'PENDING') {
          await payment.update({
            status: 'FAILED'
          }, { transaction });
        }

        await registration.update({
          status: 'CANCELLED'
        }, { transaction });

        await ticket.increment('available_quantity', {
          by: registration.quantity,
          transaction
        });
      }

      await event.update({
        status: 'CANCELLED'
      }, { transaction });

      return {
        event_id: event.event_id,
        status: event.status,
        cancelled_registrations: registrations.length,
        refunded_payments: refundedPayments,
        already_cancelled: false
      };
    });

    return res.json({
      success: true,
      message: 'Etkinlik iptal edildi.',
      data: result
    });
  } catch (error) {
    if (error.httpStatus) {
      return res.status(error.httpStatus).json({
        success: false,
        message: error.message
      });
    }

    console.error('Etkinlik iptal hatası:', error);

    return res.status(500).json({
      success: false,
      message: 'Etkinlik iptal edilemedi.'
    });
  }
};
