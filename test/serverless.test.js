const { test } = require('node:test');
const assert = require('node:assert/strict');
const db = require('../src/db');

test('serverless handler shares initialization, retries failure and hides errors', async (t) => {
  const oldKey = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test-only-key-at-least-32-bytes-long';
  t.after(() => {
    if (oldKey === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = oldKey;
  });
  let calls = 0, handled = 0, release;
  const failure = new Error('simulated private connection failure');
  t.mock.method(db, 'connectDB', () => {
    calls++;
    if (calls === 1) return Promise.reject(failure);
    return new Promise(resolve => { release = resolve; });
  });
  const appPath = require.resolve('../src/app');
  const oldApp = require.cache[appPath];
  require.cache[appPath] = { id: appPath, filename: appPath, loaded: true, exports: () => { handled++; } };
  const handlerPath = require.resolve('../api');
  delete require.cache[handlerPath];
  t.after(() => {
    delete require.cache[handlerPath];
    if (oldApp) require.cache[appPath] = oldApp;
    else delete require.cache[appPath];
  });
  const handler = require('../api');
  const response = { status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
  await handler({}, response);
  assert.equal(response.code, 503);
  assert.ok(!JSON.stringify(response.body).includes(failure.message));
  const first = handler({}, response);
  const second = handler({}, response);
  assert.equal(calls, 2);
  assert.equal(handled, 0);
  release();
  await Promise.all([first, second]);
  await handler({}, response);
  assert.equal(calls, 2);
  assert.equal(handled, 3);
  delete process.env.JWT_SECRET;
  await handler({}, response);
  assert.equal(response.code, 500);
  assert.equal(handled, 3);
});
