
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const db = require('../src/db');

test('serverless health check, retry and graceful degradation', {
  timeout: 15000
}, async (t) => {
  const oldKey = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test-only-key-at-least-32-bytes-long';

  t.after(() => {
    if (oldKey === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = oldKey;
    }
  });

  let state = 0;
  let calls = 0;
  let release;
  let onDispatch;

  const oldState = Object.getOwnPropertyDescriptor(
    mongoose.connection, 'readyState'
  );

  Object.defineProperty(mongoose.connection, 'readyState', {
    configurable: true,
    get: () => state
  });

  t.after(() => {
    if (oldState) {
      Object.defineProperty(
        mongoose.connection, 'readyState', oldState
      );
    } else {
      delete mongoose.connection.readyState;
    }
  });

  const gate = new Promise(resolve => {
    release = () => {
      state = 1;
      resolve();
    };
  });

  t.mock.method(db, 'connectDB', (uri, retries) => {
    assert.equal(retries, 1);
    calls++;

    if (calls === 1) {
      return Promise.reject(
        new Error('simulated private connection failure')
      );
    }

    return gate;
  });

  const handlerPath = require.resolve('../api');
  delete require.cache[handlerPath];

  const handler = require('../api');

  t.after(() => {
    delete require.cache[handlerPath];
  });

  const server = http.createServer((req, res) => {
    const pending = handler(req, res);
    onDispatch?.();

    pending.catch(() => {
      res.statusCode = 500;
      res.end();
    });
  });

  await new Promise(resolve => {
    server.listen(0, '127.0.0.1', resolve);
  });

  t.after(() => new Promise(resolve => {
    release();
    server.close(resolve);
    server.closeAllConnections();
  }));

  const url =
    `http://127.0.0.1:${server.address().port}/health`;

  // Database failure: HTTP 503.
  const failed = await fetch(url);
  const failedText = await failed.text();
  const failedBody = JSON.parse(failedText);

  assert.equal(failed.status, 503);
  assert.equal(failedBody.status, 'degraded');
  assert.equal(failedBody.db, 'down');

  assert.ok(
    !failedText.includes('simulated private connection failure')
  );

  // Concurrent requests share one connection attempt.
  let dispatched = 0;

  const arrived = new Promise(resolve => {
    onDispatch = () => {
      dispatched++;
      if (dispatched === 2) resolve();
    };
  });

  const requests = Promise.all([
    fetch(url),
    fetch(url)
  ]);

  await arrived;
  release();

  const responses = await requests;
  onDispatch = undefined;

  for (const res of responses) {
    assert.equal(res.status, 200);

    const body = await res.json();

    assert.equal(body.status, 'ok');
    assert.equal(body.db, 'up');
  }

  assert.equal(calls, 2);

  // Reuse the established connection.
  const recovered = await fetch(url);
  assert.equal(recovered.status, 200);
  await recovered.text();
  assert.equal(calls, 2);

  // Missing JWT configuration.
  delete process.env.JWT_SECRET;

  const response = {
    status(code) {
      this.code = code;
      return this;
    },
    json(body) {
      this.body = body;
    }
  };

  await handler({}, response);
  assert.equal(response.code, 500);

  console.log('Health 503: PASS');
  console.log('Health recovery 200: PASS');
  console.log('Shared connection: PASS');
  console.log('Secret protection: PASS');
});
