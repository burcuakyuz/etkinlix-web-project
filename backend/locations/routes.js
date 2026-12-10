const express = require('express');
const Location = require('../common/models/Location');
const { check } = require('../common/middlewares/IsAuthenticated');
const { has } = require('../common/middlewares/CheckPermission');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const locations = await Location.findAll({
      attributes: ['location_id', 'name', 'city', 'address', 'capacity'],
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
  const { name, address, city, capacity = null } = req.body ?? {};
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

  try {
    const location = await Location.create({
      name: locationName,
      address: locationAddress,
      city: locationCity,
      capacity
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
module.exports = router;