const express = require('express');
const { Event, Registration } = require('../common/models/associations');
const { check } = require('../common/middlewares/IsAuthenticated');
const { getIstanbulDateTime } = require('./event-time');

const router = express.Router({ mergeParams: true });
const forecastCache = new Map();
const cacheTtlMs = 10 * 60 * 1000;
const cacheSize = 256;

async function fetchForecast(latitude, longitude, date, daysAhead) {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: 'Europe/Istanbul',
    forecast_days: String(daysAhead + 1),
    daily: [
      'temperature_2m_max', 'temperature_2m_min',
      'precipitation_probability_max', 'wind_gusts_10m_max', 'weather_code'
    ].join(',')
  }).toString();

  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Open-Meteo HTTP ${response.status}`);

  const { daily } = await response.json();
  const index = daily?.time?.indexOf(date) ?? -1;
  if (index === -1) return null;

  const rainProbability = daily.precipitation_probability_max?.[index] ?? null;
  const windGust = daily.wind_gusts_10m_max?.[index] ?? null;
  const weatherCode = daily.weather_code?.[index] ?? null;
  const warnings = [];

  if (rainProbability !== null && rainProbability >= 70) warnings.push('Yağış olasılığı yüksek.');
  if (windGust !== null && windGust >= 50) warnings.push('Kuvvetli rüzgâr bekleniyor.');
  if ([95, 96, 99].includes(weatherCode)) warnings.push('Gök gürültülü fırtına tahmini var.');

  return {
    status: 'available',
    fetched_at: new Date().toISOString(),
    temperature_max_c: daily.temperature_2m_max?.[index] ?? null,
    temperature_min_c: daily.temperature_2m_min?.[index] ?? null,
    precipitation_probability: rainProbability,
    wind_gust_kmh: windGust,
    weather_code: weatherCode,
    warnings
  };
}

function getForecast(latitude, longitude, date, daysAhead) {
  const key = JSON.stringify([Number(latitude), Number(longitude), date]);
  const cached = forecastCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.promise;

  forecastCache.delete(key);
  if (forecastCache.size >= cacheSize) {
    forecastCache.delete(forecastCache.keys().next().value);
  }

  const entry = { expiresAt: Date.now() + cacheTtlMs };

  entry.promise = fetchForecast(latitude, longitude, date, daysAhead).then((forecast) => {
    if (forecast) {
      entry.expiresAt = Date.now() + cacheTtlMs;
    } else if (forecastCache.get(key) === entry) {
      forecastCache.delete(key);
    }

    return forecast;
  }).catch((error) => {
    if (forecastCache.get(key) === entry) forecastCache.delete(key);
    throw error;
  });

  forecastCache.set(key, entry);
  return entry.promise;
}

async function sendWeather(req, res, userId) {
  const { eventId } = req.params;
  const id = Number(eventId);

  if (!/^[1-9]\d*$/.test(eventId) || id > 2147483647) {
    return res.status(400).json({ success: false, message: 'Etkinlik numarası geçersiz.' });
  }

  try {
    const event = await Event.findByPk(id, {
      attributes: ['event_id', 'event_date', 'is_outdoor', 'status'],
      include: [{ association: 'location', attributes: ['city', 'latitude', 'longitude'] }]
    });

    if (!event) {
      return res.status(404).json({ success: false, message: 'Etkinlik bulunamadı.' });
    }

    const data = {
      event_id: event.event_id,
      date: event.event_date,
      city: event.location?.city ?? null
    };

    if (userId !== undefined) {
      const registration = await Registration.findOne({
        where: { event_id: id, user_id: userId, status: 'CONFIRMED' },
        attributes: ['registration_id']
      });
      data.is_participant = Boolean(registration);
      data.participant_warnings = [];
    }

    if (!event.is_outdoor) {
      return res.json({ success: true, data: { ...data, status: 'not_outdoor' } });
    }

    const { latitude, longitude } = event.location ?? {};
    if (latitude == null || longitude == null) {
      return res.json({ success: true, data: { ...data, status: 'missing_location' } });
    }

    const [today] = getIstanbulDateTime();
    const daysAhead = (Date.parse(event.event_date) - Date.parse(today)) / 86400000;

    if (daysAhead < 0 || daysAhead >= 16) {
      return res.json({ success: true, data: { ...data, status: 'outside_forecast_range' } });
    }

    let forecast;
    try {
      forecast = await getForecast(latitude, longitude, event.event_date, daysAhead);
    } catch (error) {
      console.error('Tahmin servisi hatası:', error.message);
      return res.status(502).json({
        success: false,
        message: 'Hava durumu servisine şu anda ulaşılamıyor.'
      });
    }

    if (!forecast) {
      return res.json({ success: true, data: { ...data, status: 'forecast_unavailable' } });
    }

    if (data.is_participant && event.status !== 'CANCELLED') {
      data.participant_warnings = forecast.warnings;
    }

    return res.json({ success: true, data: { ...data, ...forecast } });
  } catch (error) {
    console.error('Etkinlik hava durumu hatası:', error);
    return res.status(500).json({ success: false, message: 'Etkinliğin hava durumu getirilemedi.' });
  }
}

router.get('/', (req, res) => sendWeather(req, res));
router.get('/me', check, (req, res) => sendWeather(req, res, req.user.user_id));

module.exports = router;