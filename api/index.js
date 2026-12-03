const app = require('../src/app');
const { connectDB } = require('../src/db');

// Shared only by requests handled in this function instance.
let ready;

module.exports = async (req, res) => {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
    return res.status(500).json({ error: 'Thiếu cấu hình máy chủ' });
  }
  try {
    ready ??= connectDB(process.env.MONGODB_URI).catch((err) => {
      ready = undefined;
      throw err;
    });
    await ready;
    return app(req, res);
  } catch (err) {
    // Emit only an allowlisted category; never emit raw error objects/messages.
    const message = String(err.message || '');
    const category = !process.env.MONGODB_URI ? 'MISSING_URI'
      : err.code === 18 || /authentication failed|bad auth/i.test(message) ? 'AUTHENTICATION_FAILED'
      : /ENOTFOUND|querySrv|ENODATA/i.test(message) ? 'DNS_FAILED'
      : /timed out|server selection|ECONNREFUSED/i.test(message) ? 'NETWORK_OR_TLS'
      : /invalid.*uri|invalid.*scheme|connection string|unescaped/i.test(message) ? 'INVALID_URI'
      : 'DATABASE_INITIALIZATION_FAILED';
    console.error('database_connection_failed', category);
    // Connection errors can contain credentials; keep them out of responses/logs.
    return res.status(503).json({ error: 'Dịch vụ dữ liệu tạm thời không khả dụng' });
  }
};

