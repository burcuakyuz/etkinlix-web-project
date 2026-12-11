
const express = require('express');
const bcrypt = require('bcrypt');
const { User } = require('../common/models/associations');

const router = express.Router();
const jwt = require('jsonwebtoken');
const { check } = require('../common/middlewares/IsAuthenticated');
const EventReview = require('../common/models/EventReview');
router.post('/signup', async (req, res) => {
  try {
    const { name, surname, email, password, phone } = req.body || {};

    if (
      typeof name !== 'string' ||
      typeof surname !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !name.trim() ||
      !surname.trim() ||
      !email.trim() ||
      password.length < 8 ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      return res.status(400).json({
        message: 'Bilgileri kontrol edin. Şifre 8-72 bayt olmalıdır.'
      });
    }

    if (phone != null && typeof phone !== 'string') {
      return res.status(400).json({
        message: 'Telefon numarası geçersiz.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        message: 'Geçerli bir e-posta adresi giriniz.'
      });
    }

    const existingUser = await User.findOne({
      where: { email: normalizedEmail }
    });

    if (existingUser) {
      return res.status(409).json({
        message: 'Bu e-posta adresi zaten kayıtlı.'
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      surname: surname.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone?.trim() || null,
      role: 'PARTICIPANT'
    });

    return res.status(201).json({
      message: 'Kullanıcı başarıyla kaydedildi.',
      user: {
        user_id: user.user_id,
        name: user.name,
        surname: user.surname,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({
        message: 'Bu e-posta adresi zaten kayıtlı.'
      });
    }

    console.error('Kayıt hatası:', error);
    return res.status(500).json({
      message: 'Kayıt sırasında bir sunucu hatası oluştu.'
    });
  }
});


router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: 'E-posta ve şifre zorunludur.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      where: { email: normalizedEmail }
    });

    if (!user) {
      return res.status(401).json({
        message: 'E-posta veya şifre hatalı.'
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: 'E-posta veya şifre hatalı.'
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET yapılandırılmamış.');
      return res.status(500).json({
        message: 'Sunucu yapılandırma hatası.'
      });
    }

    const token = jwt.sign(
      {
        user_id: user.user_id,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );

    return res.status(200).json({
      message: 'Giriş başarılı.',
      token,
      user: {
        user_id: user.user_id,
        name: user.name,
        surname: user.surname,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    console.error('Giriş hatası:', error);

    return res.status(500).json({
      message: 'Giriş sırasında bir sunucu hatası oluştu.'
    });
  }
});
router.get('/users/me', check, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.user_id, {
      attributes: ['user_id', 'name', 'surname', 'email', 'phone', 'role']
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Kullanıcı bulunamadı.'
      });
    }

    return res.json({ success: true, data: user });
  } catch (error) {
    console.error('Profil getirme hatası:', error);
    return res.status(500).json({
      success: false,
      message: 'Profil bilgileri getirilemedi.'
    });
  }
});
router.get('/users/me/reviews', check, async (req, res) => {
  try {
    const reviews = await EventReview.findAll({
      where: { user_id: req.user.user_id },
      attributes: ['review_id', 'event_id', 'rating', 'comment', 'created_at'],
      include: [{
        association: 'event',
        attributes: ['event_id', 'title', 'event_date']
      }],
      order: [['created_at', 'DESC'], ['review_id', 'DESC']]
    });

    return res.json({ success: true, data: reviews });
  } catch (error) {
    console.error('Kullanıcı değerlendirmeleri listelenemedi:', error);
    return res.status(500).json({
      success: false,
      message: 'Değerlendirmelerin getirilemedi.'
    });
  }
});
module.exports = router;
