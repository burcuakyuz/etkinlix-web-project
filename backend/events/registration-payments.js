const express = require('express');
const sequelize = require('../common/database');
const { Event, Payment, Registration, Ticket } = require('../common/models/associations');
const { check } = require('../common/middlewares/IsAuthenticated');
const { has } = require('../common/middlewares/CheckPermission');
const { hasReachedEventTime } = require('./event-time');

const router = express.Router({ mergeParams: true });

function validateIds(req, res, next) {
  const ids = [req.params.eventId, req.params.registrationId];

  if (ids.some((id) => !/^[1-9]\d*$/.test(id) || Number(id) > 2147483647)) {
    return res.status(400).json({
      success: false,
      message: 'Etkinlik veya katılım numarası geçersiz.'
    });
  }

  res.locals.registrationWhere = {
    event_id: Number(req.params.eventId),
    registration_id: Number(req.params.registrationId),
    user_id: req.user.user_id
  };

  return next();
}

function requireTestPayments(req, res, next) {
  if (process.env.ENABLE_TEST_PAYMENTS !== 'true') {
    return res.status(404).json({
      success: false,
      message: 'Test ödeme rotası kapalı.'
    });
  }

  return next();
}

function paymentWhere(registration) {
  return {
    registration_id: registration.registration_id,
    provider_reference: `TEST-${registration.registration_id}`
  };
}

function paymentResponse(registration, payment) {
  return {
    registration_id: registration.registration_id,
    registration_status: registration.status,
    payment_id: payment?.payment_id ?? null,
    payment_status: payment?.status ?? null,
    amount: payment?.amount ?? null,
    refunded_at: payment?.refunded_at ?? null
  };
}

router.get('/payment', check, validateIds, async (req, res) => {
  try {
    const registration = await Registration.findOne({
      where: res.locals.registrationWhere
    });

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: 'Katılım kaydı bulunamadı.'
      });
    }

    const payment = await Payment.findOne({ where: paymentWhere(registration) });
    return res.json({ success: true, data: paymentResponse(registration, payment) });
  } catch (error) {
    console.error('Ödeme sorgulama hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Ödeme durumu getirilemedi.'
    });
  }
});

async function writePayment(req, res, target, { legacy = false } = {}) {
  try {
    const result = await sequelize.transaction(async (transaction) => {
      const where = res.locals.registrationWhere;
      const locked = { transaction, lock: transaction.LOCK.UPDATE };
      const event = await Event.findByPk(where.event_id, locked);
      const registration = event && await Registration.findOne({ where, ...locked });

      if (!registration) {
        return { status: 404, message: 'Katılım kaydı bulunamadı.' };
      }

      const paymentKey = paymentWhere(registration);
      let payment = await Payment.findOne({ where: paymentKey, ...locked });

      if (registration.status === 'CONFIRMED' && payment?.status === 'SUCCESS' && target !== 'FAILED') {
        return { status: 200, registration, payment };
      }

      if (
        registration.status !== 'PENDING' || event.status !== 'ACTIVE' ||
        hasReachedEventTime(event, event.start_time)
      ) {
        return { status: 409, message: 'Bu katılım için ödeme alınamaz.' };
      }

      if (payment?.status === target) {
        return { status: 200, registration, payment };
      }

      if (!legacy && target !== 'PENDING' && payment?.status !== 'PENDING') {
        return { status: 409, message: 'Önce bekleyen bir ödeme başlatın.' };
      }

      const newPayment = !payment;

      if (newPayment || target === 'PENDING') {
        const ticket = await Ticket.findOne({
          where: { ticket_id: registration.ticket_id, event_id: event.event_id },
          ...locked
        });

        if (!ticket || Number(ticket.price) <= 0) {
          return { status: 409, message: 'Geçerli bilet fiyatı bulunamadı.' };
        }
        const unitPriceKurus = Math.round(Number(ticket.price) * 100);
        const totalKurus = unitPriceKurus * registration.quantity;

        if (!Number.isSafeInteger(totalKurus) || totalKurus < 1 || totalKurus > 9999999999) {
          return { status: 409, message: 'Toplam tutar ödeme sınırını aşıyor.' };
        }

        const totalAmount = (totalKurus / 100).toFixed(2);
        if (newPayment) {
          payment = await Payment.create({
            ...paymentKey,
            amount: totalAmount,
            status: target
          }, { transaction });
        } else {
          await payment.update({ amount: totalAmount, status: target }, { transaction });
        }
      } else {
        await payment.update({ status: target }, { transaction });
      }

      if (target === 'SUCCESS') {
        await registration.update({ status: 'CONFIRMED' }, { transaction });
      }

      return { status: newPayment ? 201 : 200, registration, payment };
    });

    if (!result.payment) {
      return res.status(result.status).json({
        success: false,
        message: result.message
      });
    }

    return res.status(result.status).json({
      success: true,
      data: paymentResponse(result.registration, result.payment)
    });
  } catch (error) {
    console.error('Test ödeme hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Test ödemesi kaydedilemedi.'
    });
  }
}

router.post('/payment', check, requireTestPayments, validateIds, (req, res) => {
  return writePayment(req, res, 'PENDING');
});

router.post('/payment/simulate', check, requireTestPayments, validateIds, (req, res) => {
  const { outcome } = req.body ?? {};

  if (outcome !== 'SUCCESS' && outcome !== 'FAILED') {
    return res.status(400).json({
      success: false,
      message: 'Test sonucu SUCCESS veya FAILED olmalıdır.'
    });
  }

  return writePayment(req, res, outcome);
});

router.post('/test-payment', check, has('ADMIN'), requireTestPayments, validateIds, (req, res) => {
  return writePayment(req, res, 'SUCCESS', { legacy: true });
});

module.exports = router;
