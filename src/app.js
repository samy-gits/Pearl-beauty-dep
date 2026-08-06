const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const adminRoutes = require('./routes/admin');
const appointmentRoutes = require('./routes/appointments');
const { notFound, errorHandler } = require('./middleware/error');
const { sanitizeBody } = require('./utils/sanitize');
const { env } = require('./config/env');

const app = express();

app.disable('x-powered-by');

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

const allowedOrigins = env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true); // mobile apps / server-to-server
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('CORS blocked for this origin'));
  },
  credentials: true,
}));

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

app.use((req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeBody(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeBody(req.query);
  }
  next();
});

const publicBookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many booking attempts. Try again later.' },
});

const adminAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Try again later.' },
});

app.get('/health', (_req, res) => {
  res.json({
    success: true,
    message: 'OK',
    data: {
      app: env.APP_NAME,
      env: env.NODE_ENV,
      timezone: env.BUSINESS_TIMEZONE,
    },
  });
});

app.use('/admin/login', adminAuthLimiter);
app.use('/appointments', publicBookingLimiter, appointmentRoutes);
app.use('/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
