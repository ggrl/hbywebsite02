import { test } from 'node:test';
import assert from 'node:assert/strict';
import { start, client } from './helpers.js';

const { base, db } = await start();

test('admin pages redirect to login when not logged in', async () => {
  const res = await client(base).request('/admin');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/admin/login');
});

test('wrong password is rejected', async () => {
  const c = client(base);
  const res = await c.login('falsch');
  assert.equal(res.status, 401);
  assert.match(await res.text(), /Passwort ist falsch/);
  assert.equal((await c.request('/admin')).status, 302);
});

test('correct password logs in and logout ends the session', async () => {
  const c = client(base);
  const res = await c.login();
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/admin');
  assert.equal((await c.request('/admin')).status, 200);
  await c.post('/admin/logout', {}, { tokenFrom: '/admin' });
  assert.equal((await c.request('/admin')).status, 302);
});

test('session id changes on login', async () => {
  const c = client(base);
  await c.csrf('/admin/login');
  const before = c.cookie;
  await c.login();
  assert.notEqual(c.cookie, before);
});

test('session cookie is HttpOnly and SameSite=Lax', async () => {
  const res = await fetch(base + '/admin/login');
  const cookie = res.headers.getSetCookie()[0];
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
});

test('POST without valid CSRF token is rejected', async () => {
  const c = client(base);
  await c.login();
  const res = await c.post('/admin/logout', { _csrf: 'falsch' });
  assert.equal(res.status, 403);
  assert.equal((await c.request('/admin')).status, 200);
});

test('login without CSRF token is rejected', async () => {
  const c = client(base);
  const res = await c.post('/admin/login', { password: 'x' });
  assert.equal(res.status, 403);
});

test('password is stored as argon2id hash', () => {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'password_hash'").get();
  assert.match(row.value, /^\$argon2id\$/);
});

test('security headers are set', async () => {
  const res = await fetch(base + '/admin/login');
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
});

// Last test: it uses up the login limit for this address.
test('login is rate limited', async () => {
  const c = client(base);
  let res;
  for (let i = 0; i < 11; i++) res = await c.login('falsch');
  assert.equal(res.status, 429);
});
