import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after } from 'node:test';
import { createApp } from '../src/app.js';
import { setPassword } from '../src/auth.js';

export const PASSWORD = 'test-passwort-123';

// Starts the app on a random port with its own data directory.
export async function start() {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'hby-test-'));
  const { app, db } = createApp({ dataDir });
  await setPassword(db, PASSWORD);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  after(() => {
    server.close();
    db.close();
    rmSync(dataDir, { recursive: true, force: true });
  });
  return { base, db, dataDir };
}

// A minimal browser: keeps the session cookie and reads CSRF tokens from forms.
export function client(base) {
  let cookie = '';
  async function request(url, opts = {}) {
    const res = await fetch(base + url, {
      redirect: 'manual',
      ...opts,
      headers: { ...(opts.headers || {}), ...(cookie ? { cookie } : {}) },
    });
    const set = res.headers.getSetCookie();
    if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
    return res;
  }
  async function csrf(url) {
    const html = await (await request(url)).text();
    const m = html.match(/name="_csrf" value="([^"]+)"/);
    if (!m) throw new Error(`no CSRF token on ${url}`);
    return m[1];
  }
  async function post(url, fields, { tokenFrom } = {}) {
    const body = new URLSearchParams(fields);
    if (tokenFrom && !('_csrf' in fields)) body.set('_csrf', await csrf(tokenFrom));
    return request(url, { method: 'POST', body });
  }
  async function postForm(url, form, { tokenFrom }) {
    form.set('_csrf', await csrf(tokenFrom));
    return request(url, { method: 'POST', body: form });
  }
  async function login(password = PASSWORD) {
    return post('/admin/login', { password }, { tokenFrom: '/admin/login' });
  }
  return { request, csrf, post, postForm, login, get cookie() { return cookie; } };
}
