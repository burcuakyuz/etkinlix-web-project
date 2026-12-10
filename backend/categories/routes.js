const express = require('express');
const Category = require('../common/models/Category');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const categories = await Category.findAll({
      attributes: ['category_id', 'name', 'description'],
      order: [['name', 'ASC'], ['category_id', 'ASC']]
    });

    return res.json({ success: true, data: categories });
  } catch (error) {
    console.error('Kategori listeleme hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Kategoriler listelenemedi.'
    });
  }
});

module.exports = router;