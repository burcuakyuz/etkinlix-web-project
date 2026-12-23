require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const authRoutes = require('./authorization/routes');
const eventRoutes = require('./events/routes');
const categoryRoutes = require('./categories/routes');
const locationRoutes = require('./locations/routes');

const app = express();

// HTTP güvenlik başlıkları
app.use(helmet());

// İzin verilen frontend adresleri
const allowedOrigins = (
  process.env.FRONTEND_ORIGINS ||
  'http://localhost:4200,http://127.0.0.1:4200'
).split(',').map(origin => origin.trim());

app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// JSON istek boyutu sınırı
app.use(express.json({ limit: '100kb' }));

// Kimlik doğrulama isteklerini sınırlandırma
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Çok fazla istek gönderdiniz. Lütfen daha sonra tekrar deneyin.'
  }
});

app.use('/login', authLimiter);
app.use('/signup', authLimiter);

// API rotaları
app.use('/', authRoutes);
app.use('/events', eventRoutes);
app.use('/categories', categoryRoutes);
app.use('/locations', locationRoutes);

app.get('/status', (req, res) => {
  res.status(200).json({
    status: 'Running',
    message: 'Etkinlix API çalışıyor.'
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});