require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../src/models/user');
const base = process.env.API_URL;
if (!base || !/^https:\/\//.test(base)) throw new Error('Set API_URL to the deployed HTTPS origin');
const email = `lab5-${randomUUID()}@example.test`;
const password = randomUUID() + 'Aa1!';
let userId, noteId, token;
async function call(path, method = 'GET', data) {
  const response = await fetch(base.replace(/\/$/, '') + path, {
    method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(data ? { 'content-type': 'application/json' } : {}) },
    body: data ? JSON.stringify(data) : undefined
  });
  return { status: response.status, body: response.status === 204 ? null : await response.json() };
}
async function main() {
  // Cleanup needs direct DB access; validate before creating a disposable account.
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI required for scoped test-user cleanup');
  assert.equal((await call('/')).status, 200);
  assert.equal((await call('/notes')).status, 401);
  const registered = await call('/auth/register', 'POST', { email, password });
  assert.equal(registered.status, 201); userId = registered.body.id;
  const login = await call('/auth/login', 'POST', { email, password });
  assert.equal(login.status, 200); token = login.body.token;
  console.log('PASS register 201; login 200; no token 401');
  const note = await call('/notes', 'POST', { title: 'Lab 5 deployment test' });
  assert.equal(note.status, 201); noteId = note.body._id;
  const list = await call('/notes');
  assert.equal(list.status, 200); assert.ok(list.body.some(n => n._id === noteId));
  assert.equal((await call(`/notes/${noteId}`)).status, 200);
  const changed = await call(`/notes/${noteId}`, 'PUT', { title: 'Lab 5 updated' });
  assert.equal(changed.status, 200); assert.equal(changed.body.title, 'Lab 5 updated');
  assert.equal((await call('/notes', 'POST', {})).status, 400);
  const content = 'Lab 5 deployment upload evidence';
  const form = new FormData();
  form.append('file', new Blob([content], { type: 'text/plain' }), 'lab05-evidence.txt');
  const uploaded = await fetch(`${base.replace(/\/$/, '')}/notes/${noteId}/attachment`, {
    method: 'POST', headers: { authorization: `Bearer ${token}` }, body: form
  });
  assert.equal(uploaded.status, 200);
  const { attachmentUrl } = await uploaded.json();
  const file = await fetch(attachmentUrl);
  assert.equal(file.status, 200); assert.equal(await file.text(), content);
  console.log('PASS POST 201; GET list/item 200; PUT 200; bad body 400');
  console.log('PASS upload 200; attachment URL 200; bytes verified');
  console.log('Public evidence file:', attachmentUrl);
  assert.equal((await call(`/notes/${noteId}`, 'DELETE')).status, 204);
  assert.equal((await call(`/notes/${noteId}`)).status, 404); noteId = undefined;
  console.log('PASS DELETE 204; deleted note 404');
}
main().catch(() => { console.error('FAIL deployment verification (no credential output)'); process.exitCode = 1; })
  .finally(async () => {
    try {
      if (noteId && token) assert.equal((await call(`/notes/${noteId}`, 'DELETE')).status, 204);
      if (userId) {
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
        await User.deleteOne({ _id: userId, email });
      }
    } catch { console.error('FAIL scoped cleanup'); process.exitCode = 1; }
    finally { await mongoose.disconnect(); }
  });
