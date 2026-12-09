const { User } = require('../models/associations');

exports.has = (requiredRole) => async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.user_id, {
      attributes: ['user_id', 'role']
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Kullanıcı bulunamadı.'
      });
    }

    if (user.role !== requiredRole) {
      return res.status(403).json({
        success: false,
        message: `Bu işlem için ${requiredRole} rolü gereklidir.`
      });
    }

    return next();
  } catch (error) {
    console.error('Rol kontrolü hatası:', error);

    return res.status(500).json({
      success: false,
      message: 'Yetki kontrolü sırasında sunucu hatası oluştu.'
    });
  }
};