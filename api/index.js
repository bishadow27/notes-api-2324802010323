
const app = require('../src/app');
const { connectDB } = require('../src/db');
const mongoose = require('mongoose');

let ready;

module.exports = async (req, res) => {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
    return res.status(500).json({
      error: 'Thiếu cấu hình máy chủ'
    });
  }

  if (mongoose.connection.readyState !== 1) {
    ready ??= connectDB(process.env.MONGODB_URI, 1)
      .catch(() => {
        console.error('Không kết nối được cơ sở dữ liệu');
      })
      .finally(() => {
        ready = undefined;
      });

    await ready;
  }

  return app(req, res);
};
