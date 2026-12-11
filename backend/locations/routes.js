const express = require('express');
const Location = require('../common/models/Location');
const { check } = require('../common/middlewares/IsAuthenticated');
const { has } = require('../common/middlewares/CheckPermission');

const router = express.Router();
const { Op } = require('sequelize');
const Event = require('../common/models/Event');
const sequelize = require('../common/database');
function validCoordinates(latitude, longitude) {
  if (latitude === null && longitude === null) {
    return true;
  }

  return (
    Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 &&
    Number.isFinite(longitude) && longitude >= -180 && longitude <= 180
  );
}
router.get('/', async (req, res) => {
  try {
    const locations = await Location.findAll({
  attributes: ['location_id', 'name', 'city', 'address', 'capacity', 'latitude', 'longitude'],
  order: [['city', 'ASC'], ['name', 'ASC'], ['location_id', 'ASC']]
    });

    return res.json({ success: true, data: locations });
  } catch (error) {
    console.error('Mekân listeleme hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Mekânlar listelenemedi.'
    });
  }
});
router.post('/', check, has('ADMIN'), async (req, res) => {
  const {
    name,
    address,
    city,
    capacity = null,
    latitude = null,
    longitude = null
  } = req.body ?? {};

  const locationName = typeof name === 'string' ? name.trim() : '';
  const locationAddress = typeof address === 'string' ? address.trim() : '';
  const locationCity = typeof city === 'string' ? city.trim() : '';

  if (
    !locationName || locationName.length > 150 ||
    !locationAddress ||
    !locationCity || locationCity.length > 100 ||
    (capacity !== null &&
      (!Number.isInteger(capacity) || capacity < 1 || capacity > 2147483647))
  ) {
    return res.status(400).json({
      success: false,
      message: 'Geçerli bir mekân adı, adres ve şehir girin. Kapasite belirtilirse pozitif tam sayı olmalıdır.'
    });
  }

  if (!validCoordinates(latitude, longitude)) {
    return res.status(400).json({
      success: false,
      message: 'Enlem ve boylam geçerli sayılar olarak birlikte gönderilmelidir.'
    });
  }

  try {
    const location = await Location.create({
      name: locationName,
      address: locationAddress,
      city: locationCity,
      capacity,
      latitude,
      longitude
    });

    return res.status(201).json({ success: true, data: location });
  } catch (error) {
    console.error('Mekân ekleme hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Mekân eklenemedi.'
    });
  }
});
router.patch('/:locationId', check, has('ADMIN'), async (req, res) => {
  const { locationId } = req.params;
  const id = Number(locationId);

  if (!/^[1-9]\d*$/.test(locationId) || id > 2147483647) {
    return res.status(400).json({
      success: false,
      message: 'Mekân numarası geçersiz.'
    });
  }

  const body = req.body ?? {};
  const updates = {};

  for (const [field, maxLength] of [
    ['name', 150],
    ['address', Infinity],
    ['city', 100]
  ]) {
    if (!Object.hasOwn(body, field)) continue;

    const value = typeof body[field] === 'string' ? body[field].trim() : '';

    if (!value || value.length > maxLength) {
      return res.status(400).json({
        success: false,
        message: `${field} alanı geçersiz.`
      });
    }

    updates[field] = value;
  }

  if (Object.hasOwn(body, 'capacity')) {
    const { capacity } = body;

    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 2147483647) {
      return res.status(400).json({
        success: false,
        message: 'Kapasite pozitif bir tam sayı olmalıdır.'
      });
    }

    updates.capacity = capacity;
  }
if (Object.hasOwn(body, 'latitude') || Object.hasOwn(body, 'longitude')) {
  const { latitude, longitude } = body;

  if (!validCoordinates(latitude, longitude)) {
    return res.status(400).json({
      success: false,
      message: 'Enlem ve boylam geçerli sayılar olarak birlikte gönderilmelidir.'
    });
  }

  updates.latitude = latitude;
  updates.longitude = longitude;
}
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Güncellenecek en az bir mekân alanı gönderin.'
    });
  }

  try {
    const location = await Location.findByPk(id);

    if (!location) {
      return res.status(404).json({
        success: false,
        message: 'Mekân bulunamadı.'
      });
    }

    if (updates.capacity !== undefined) {
      const largerEvent = await Event.findOne({
        where: {
          location_id: id,
          capacity: { [Op.gt]: updates.capacity }
        },
        attributes: ['event_id']
      });

      if (largerEvent) {
        return res.status(409).json({
          success: false,
          message: 'Mekân kapasitesi bağlı bir etkinliğin kapasitesinden düşük olamaz.'
        });
      }
    }

    await location.update(updates);
    return res.json({ success: true, data: location });
  } catch (error) {
    console.error('Mekân güncelleme hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Mekân güncellenemedi.'
    });
  }
});
router.delete('/:locationId', check, has('ADMIN'), async (req, res) => {
  const { locationId } = req.params;
  const id = Number(locationId);

  if (!/^[1-9]\d*$/.test(locationId) || id > 2147483647) {
    return res.status(400).json({
      success: false,
      message: 'Mekân numarası geçersiz.'
    });
  }

  try {
    const result = await sequelize.transaction(async (transaction) => {
      const location = await Location.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!location) {
        return { status: 404, message: 'Mekân bulunamadı.' };
      }

      const linkedEvent = await Event.findOne({
        where: { location_id: id },
        attributes: ['event_id'],
        transaction
      });

      if (linkedEvent) {
        return { status: 409, message: 'Etkinliğe bağlı mekân silinemez.' };
      }

      await location.destroy({ transaction });
      return { status: 200, message: 'Mekân silindi.' };
    });

    return res.status(result.status).json({
      success: result.status === 200,
      message: result.message
    });
  } catch (error) {
    console.error('Mekân silme hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Mekân silinemedi.'
    });
  }
});
module.exports = router;