const sequelize = require('../common/database');
const {
  User,
  Category,
  Location,
  Event,
  Ticket,
  Registration
} = require('../common/models/associations');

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
  'location_id,',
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
    const capacity = body.capacity == null ? null : body.capacity;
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
      (body.category_id != null && !isValidId(body.category_id)) ||
      (body.location_id != null && !isValidId(body.location_id))
    ) {
      return res.status(400).json({
        success: false,
        message: 'Organizatör, kategori veya konum numarası geçersiz.'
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
      capacity !== null &&
      (!Number.isInteger(capacity) || capacity < 1)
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

    const organizerExists = await referenceExists(User, body.organizer_id);
    const categoryExists = await referenceExists(Category, body.category_id);
    const location = body.location_id == null
      ? null
      : await Location.findByPk(Number(body.location_id));

    if (!organizerExists || !categoryExists || (body.location_id != null && !location)) {
      return res.status(400).json({
        success: false,
        message: 'Organizatör, kategori veya konum bulunamadı.'
      });
    }

    if (
      location?.capacity != null &&
      capacity != null &&
      capacity > location.capacity
    ) {
      return res.status(400).json({
        success: false,
        message: 'Etkinlik kapasitesi mekân kapasitesini aşamaz.'
      });
    }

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
      category_id: body.category_id == null ? null : Number(body.category_id),
      location_id: body.location_id == null ? null : Number(body.location_id),
      created_at: new Date()
    });

    return res.status(201).json({
      success: true,
      message: 'Etkinlik oluşturuldu.',
      data: event
    });
  } catch (error) {
    console.error('Etkinlik oluşturma hatası:', error);

    return res.status(500).json({
      success: false,
      message: 'Etkinlik oluşturulamadı.'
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

    await event.update(updates);

    return res.json({
      success: true,
      message: 'Etkinlik güncellendi.',
      data: event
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