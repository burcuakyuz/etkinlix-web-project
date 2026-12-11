const express = require('express');
const { UniqueConstraintError } = require('sequelize');
const sequelize = require('../common/database');
const { hasReachedEventTime } = require('./event-time');
const { Event, Registration } = require('../common/models/associations');
const EventReview = require('../common/models/EventReview');
const { check } = require('../common/middlewares/IsAuthenticated');

const router = express.Router({ mergeParams: true });

router.use((req, res, next) => {
  const { eventId } = req.params;
  const id = Number(eventId);

  if (!/^[1-9]\d*$/.test(eventId) || id > 2147483647) {
    return res.status(400).json({
      success: false,
      message: 'Etkinlik numarası geçersiz.'
    });
  }

  res.locals.eventId = id;
  return next();
});

router.get('/', async (req, res) => {
  const eventId = res.locals.eventId;

  try {
    if (!(await Event.findByPk(eventId, { attributes: ['event_id'] }))) {
      return res.status(404).json({
        success: false,
        message: 'Etkinlik bulunamadı.'
      });
    }

    const reviews = await EventReview.findAll({
      where: { event_id: eventId },
      attributes: ['review_id', 'rating', 'comment', 'created_at'],
      include: [{ association: 'author', attributes: ['name'] }],
      order: [['created_at', 'DESC'], ['review_id', 'DESC']]
    });

    const count = reviews.length;
    const total = reviews.reduce((sum, review) => sum + review.rating, 0);

    return res.json({
      success: true,
      data: {
        reviews,
        count,
        average_rating: count ? Number((total / count).toFixed(2)) : null
      }
    });
  } catch (error) {
    console.error('Değerlendirme listeleme hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Değerlendirmeler getirilemedi.'
    });
  }
});

router.post('/', check, async (req, res) => {
  const { rating, comment } = req.body ?? {};

  if (
    !Number.isInteger(rating) || rating < 1 || rating > 5 ||
    (comment != null &&
      (typeof comment !== 'string' || [...comment.trim()].length > 1000))
  ) {
    return res.status(400).json({
      success: false,
      message: 'Puan 1–5 arasında olmalı, yorum en fazla 1000 karakter olabilir.'
    });
  }

  try {
    const result = await sequelize.transaction(async (transaction) => {
      const event = await Event.findByPk(res.locals.eventId, {
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!event) {
        return { status: 404, message: 'Etkinlik bulunamadı.' };
      }

            if (event.status !== 'COMPLETED' || !hasReachedEventTime(event, event.end_time)) {
        return { status: 409, message: 'Etkinlik henüz tamamlanmadı.' };
      }

      const registration = await Registration.findOne({
        where: {
          event_id: event.event_id,
          user_id: req.user.user_id,
          status: 'CONFIRMED'
        },
        attributes: ['registration_id'],
        transaction
      });

      if (!registration) {
        return { status: 403, message: 'Değerlendirme için onaylı katılım gerekli.' };
      }

      const review = await EventReview.create({
        event_id: event.event_id,
        user_id: req.user.user_id,
        rating,
        comment: comment?.trim() || null,
        created_at: new Date()
      }, { transaction });

      return { status: 201, review };
    });

    if (!result.review) {
      return res.status(result.status).json({
        success: false,
        message: result.message
      });
    }

    return res.status(201).json({ success: true, data: result.review });
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      return res.status(409).json({
        success: false,
        message: 'Bu etkinliği zaten değerlendirdin.'
      });
    }

    console.error('Değerlendirme ekleme hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Değerlendirme kaydedilemedi.'
    });
  }
});

module.exports = router;