
const express = require('express');
const os = require('os');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const notesRouter = require('./routes/notes');
const authRouter = require('./routes/auth');
const { register, metricsMiddleware } = require('./metrics');

const app = express();

mongoose.set('sanitizeFilter', true);
app.set('trust proxy', 1);

app.use(helmet());

// Bài 6: Thu thập số đo HTTP
app.use(metricsMiddleware);

app.use(express.json({ limit: '100kb' }));

app.use('/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20
}), authRouter);

// Bài 1: Hello Cloud API
app.get('/', (req, res) => {
  res.json({
    message: 'Xin chào từ đám mây!',
    host: os.hostname(),
    platform: os.type() + ' ' + os.release(),
    cpus: os.cpus().length,
    memoryGB: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
    uptimeSec: Math.round(os.uptime()),
    time: new Date().toISOString()
  });
});

// Bài 6 - Phần A: Health Check
app.get('/health', (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;

  res.status(dbUp ? 200 : 503).json({
    status: dbUp ? 'ok' : 'degraded',
    db: dbUp ? 'up' : 'down',
    uptimeSec: Math.round(process.uptime()),
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'local'
  });
});

// Bài 6 - Phần B: Prometheus Metrics
if (process.env.ENABLE_METRICS === 'true') {
  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  });
}

// Bài 3 và Bài 4: Notes API, MongoDB, Supabase, JWT
app.use('/notes', notesRouter);

// JSON 404 for unknown endpoints.
app.use((req, res) => {
  res.status(404).json({
    error: 'Không tìm thấy endpoint'
  });
});

// Express 5 forwards rejected async route handlers
// to this middleware.
app.use((err, req, res, next) => {
  console.error(err);

  const clientError =
    ['ValidationError', 'CastError', 'MulterError', 'SyntaxError'].includes(err.name) ||
    (typeof err.status === 'number' && err.status >= 400 && err.status < 500) ||
    err.code === 'LIMIT_FILE_SIZE';

  res.status(clientError ? 400 : 500).json({
    error: clientError ? err.message : 'Lỗi máy chủ'
  });
});

module.exports = app;
