const express = require('express');
const { ForeignKeyConstraintError, UniqueConstraintError } = require('sequelize');
const sequelize = require('../common/database');
const { Category, Event } = require('../common/models/associations');
const { check } = require('../common/middlewares/IsAuthenticated');
const { has } = require('../common/middlewares/CheckPermission');

const router = express.Router();
const adminOnly = [check, has('ADMIN')];

function validateCategoryId(req, res, next) {
  const { categoryId } = req.params;
  const id = Number(categoryId);

  if (!/^[1-9]\d*$/.test(categoryId) || id > 2147483647) {
    return res.status(400).json({
      success: false,
      message: 'Kategori numarası geçersiz.'
    });
  }

  res.locals.categoryId = id;
  return next();
}

function categoryFields(body, requireName = false) {
  const fields = {};

  if (requireName || Object.hasOwn(body, 'name')) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';

    if (!name || [...name].length > 100) {
      return { message: 'Kategori adı 1 ile 100 karakter arasında olmalıdır.' };
    }

    fields.name = name;
  }

  if (Object.hasOwn(body, 'description')) {
    const { description } = body;

    if (description !== null && typeof description !== 'string') {
      return { message: 'Kategori açıklaması metin olmalıdır.' };
    }

    fields.description = description?.trim() || null;
  }

  if (Object.keys(fields).length === 0) {
    return { message: 'Güncellenecek en az bir kategori alanı gönderin.' };
  }

  return { fields };
}

function handleWriteError(error, res, message) {
  if (error instanceof UniqueConstraintError) {
    return res.status(409).json({
      success: false,
      message: 'Bu kategori adı zaten kullanılıyor.'
    });
  }

  if (error instanceof ForeignKeyConstraintError) {
    return res.status(409).json({
      success: false,
      message: 'Kullanımda olan kategori silinemez.'
    });
  }

  console.error(message, error);
  return res.status(500).json({ success: false, message });
}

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

router.post('/', ...adminOnly, async (req, res) => {
  const { fields, message } = categoryFields(req.body ?? {}, true);

  if (!fields) {
    return res.status(400).json({ success: false, message });
  }

  try {
    const category = await Category.create(fields);
    return res.status(201).json({ success: true, data: category });
  } catch (error) {
    return handleWriteError(error, res, 'Kategori eklenemedi.');
  }
});

router.patch('/:categoryId', ...adminOnly, validateCategoryId, async (req, res) => {
  const { fields, message } = categoryFields(req.body ?? {});

  if (!fields) {
    return res.status(400).json({ success: false, message });
  }

  try {
    const [, [category]] = await Category.update(fields, {
      where: { category_id: res.locals.categoryId },
      returning: true
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Kategori bulunamadı.'
      });
    }

    return res.json({ success: true, data: category });
  } catch (error) {
    return handleWriteError(error, res, 'Kategori güncellenemedi.');
  }
});

router.delete('/:categoryId', ...adminOnly, validateCategoryId, async (req, res) => {
  try {
    const result = await sequelize.transaction(async (transaction) => {
      const categoryId = res.locals.categoryId;
      const category = await Category.findByPk(categoryId, {
        transaction,
        lock: transaction.LOCK.UPDATE
      });

      if (!category) {
        return { status: 404, message: 'Kategori bulunamadı.' };
      }

      const linkedEvent = await Event.findOne({
        where: { category_id: categoryId },
        attributes: ['event_id'],
        transaction
      });

      if (linkedEvent) {
        return {
          status: 409,
          message: 'Etkinliğe bağlı kategori silinemez.'
        };
      }

      await category.destroy({ transaction });
      return { status: 200, message: 'Kategori silindi.' };
    });

    return res.status(result.status).json({
      success: result.status === 200,
      message: result.message
    });
  } catch (error) {
    return handleWriteError(error, res, 'Kategori silinemedi.');
  }
});

module.exports = router;