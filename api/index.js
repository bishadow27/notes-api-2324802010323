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
  } catch {
    // Connection errors can contain credentials; keep them out of responses/logs.
    return res.status(503).json({ error: 'Dịch vụ dữ liệu tạm thời không khả dụng' });
  }
};
