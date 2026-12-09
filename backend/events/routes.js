const express = require('express');
const { Op } = require('sequelize');
const {
  Event,
  Category,
  Location,
  Ticket
} = require('../common/models/associations');
const EventController = require('./controller');
const { check } = require('../common/middlewares/IsAuthenticated');
const { has } = require('../common/middlewares/CheckPermission');

const router = express.Router();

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
module.exports = router;