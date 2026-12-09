const jwt = require('jsonwebtoken');

exports.check = (req, res, next) => {
  const authorization = req.headers.authorization;
  const match = /^Bearer\s+(.+)$/i.exec(authorization || '');

  if (!match) {
    return res.status(401).json({
      success: false,
      message: 'Geçerli bir Bearer token gereklidir.'
    });
  }

  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET yapılandırılmamış.');

    return res.status(500).json({
      success: false,
      message: 'Sunucu yapılandırma hatası.'
    });
  }

  try {
    const decoded = jwt.verify(match[1], process.env.JWT_SECRET);

    if (!Number.isInteger(decoded.user_id) || decoded.user_id < 1) {
      return res.status(401).json({
        success: false,
        message: 'Token geçersiz veya süresi dolmuş.'
      });
    }

    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Token geçersiz veya süresi dolmuş.'
    });
  }
};