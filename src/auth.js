import { randomBytes, timingSafeEqual } from 'node:crypto';
import session from 'express-session';
import { rateLimit } from 'express-rate-limit';
import { hash, verify } from '@node-rs/argon2';
import { getSetting, setSetting } from './db.js';

const SESSION_HOURS = 8;

class SqliteStore extends session.Store {
  constructor(db) {
    super();
    this.db = db;
  }
  get(sid, cb) {
    const row = this.db
      .prepare('SELECT sess FROM sessions WHERE sid = ? AND expires > ?')
      .get(sid, Date.now());
    cb(null, row ? JSON.parse(row.sess) : null);
  }
  set(sid, sess, cb) {
    const expires = new Date(sess.cookie.expires).getTime();
    this.db
      .prepare('INSERT OR REPLACE INTO sessions (sid, sess, expires) VALUES (?, ?, ?)')
      .run(sid, JSON.stringify(sess), expires);
    // Cleaning up on write keeps the table small without a timer.
    this.db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
    cb(null);
  }
  destroy(sid, cb) {
    this.db.prepare('DELETE FROM sessions WHERE sid = ?').run(sid);
    cb(null);
  }
}

export function sessionMiddleware(db, { secure }) {
  let secret = getSetting(db, 'session_secret');
  if (!secret) {
    secret = randomBytes(32).toString('hex');
    setSetting(db, 'session_secret', secret);
  }
  return session({
    name: 'hby.sid',
    secret,
    store: new SqliteStore(db),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure, maxAge: SESSION_HOURS * 3600 * 1000 },
  });
}

export async function setPassword(db, password) {
  setSetting(db, 'password_hash', await hash(password));
}

export async function checkPassword(db, password) {
  const stored = getSetting(db, 'password_hash');
  if (!stored || typeof password !== 'string') return false;
  return verify(stored, password);
}

export function csrfToken(req) {
  if (!req.session.csrf) req.session.csrf = randomBytes(24).toString('hex');
  return req.session.csrf;
}

// Runs after the body is parsed (urlencoded or multipart).
export function checkCsrf(req, res, next) {
  const expected = Buffer.from(req.session.csrf || '');
  const given = Buffer.from(typeof req.body?._csrf === 'string' ? req.body._csrf : '');
  if (expected.length > 0 && given.length === expected.length && timingSafeEqual(given, expected)) {
    return next();
  }
  res.status(403).render('admin/error', {
    message: 'Die Sitzung ist abgelaufen. Bitte laden Sie die Seite neu und versuchen Sie es noch einmal.',
  });
}

export function requireAdmin(req, res, next) {
  if (req.session.admin) return next();
  res.redirect('/admin/login');
}

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).render('admin/login', {
      error: 'Zu viele Versuche. Bitte warten Sie 15 Minuten.',
      csrf: csrfToken(req),
    });
  },
});
