const express = require('express');
const Location = require('../common/models/Location');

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

module.exports = router;