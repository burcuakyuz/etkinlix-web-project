const jwt = require('jsonwebtoken');
const { createHash } = require('node:crypto');
const { QueryTypes } = require('sequelize');
const sequelize = require('../database');

exports.check = async (req, res, next) => {
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');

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

  const token = match[1];
  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256']
    });

    if (!Number.isInteger(decoded.user_id) || decoded.user_id < 1 ||
        !Number.isSafeInteger(decoded.exp)) {
      throw new Error('Geçersiz oturum bilgileri');
    }
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Token geçersiz veya süresi dolmuş.'
    });
  }

  // Doğrulanmış JWT'nin imzalanan bölümünden oturum özeti üret.
  const signedPart = token.slice(0, token.lastIndexOf('.'));
  const tokenHash = createHash('sha256').update(signedPart).digest('hex');

  try {
    const rows = await sequelize.query(
      'SELECT 1 FROM public.revoked_tokens WHERE token_hash = $1',
      { bind: [tokenHash], type: QueryTypes.SELECT }
    );

    if (rows.length > 0) {
      return res.status(401).json({
        success: false,
        message: 'Bu oturum kapatılmış. Lütfen tekrar giriş yapın.'
      });
    }
  } catch (error) {
    console.error('Oturum kontrol hatası:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Oturum kontrol edilemedi.'
    });
  }

  req.user = decoded;
  res.locals.tokenHash = tokenHash;
  return next();
};