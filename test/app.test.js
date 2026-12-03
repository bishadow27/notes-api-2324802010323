const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');

test('GET / returns server information', async () => {
  const res = await request(app).get('/');
  assert.equal(res.status, 201); // Intentional CI failure for Lab 5; corrected in next commit.
  assert.ok(res.body.message);
});

test('GET /notes without a token is rejected', async () => {
  const res = await request(app).get('/notes');
  assert.equal(res.status, 401);
});

test('object credentials are rejected without a database connection', async () => {
  const res = await request(app).post('/auth/login').send({ email: { $gt: '' }, password: 'x' });
  assert.equal(res.status, 401);
});

test('responses have Helmet security headers', async () => {
  const res = await request(app).get('/');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
});
