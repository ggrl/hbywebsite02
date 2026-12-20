import express from 'express';
import { Eta } from 'eta';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { publicRoutes, helpers } from './routes/public.js';
import { adminRoutes } from './routes/admin.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const viewsDir = path.join(root, 'src', 'views');

function securityHeaders(production) {
  return (req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    if (production) res.set('Strict-Transport-Security', 'max-age=31536000');
    next();
  };
}

export function createApp({ dataDir, production = process.env.NODE_ENV === 'production' }) {
  const db = openDb(dataDir);
  const uploadsDir = path.join(dataDir, 'uploads');
  mkdirSync(uploadsDir, { recursive: true });

  const app = express();
  app.disable('x-powered-by');
  // Caddy runs on the same host; this makes req.ip and req.secure use its headers.
  app.set('trust proxy', 'loopback');

  const eta = new Eta({ views: viewsDir, cache: production });
  app.engine('eta', (file, data, cb) => {
    try {
      cb(null, eta.render('/' + path.relative(viewsDir, file), data));
    } catch (err) {
      cb(err);
    }
  });
  app.set('view engine', 'eta');
  app.set('views', viewsDir);
  // Cache-busting value for CSS and JS, which are cached by browsers for 7 days.
  Object.assign(app.locals, helpers, { v: Date.now().toString(36) });

  app.use(securityHeaders(production));
  const maxAge = production ? '7d' : 0;
  app.use(express.static(path.join(root, 'public'), { maxAge }));
  app.use('/brand', express.static(path.join(root, 'brand'), { maxAge }));
  app.use(publicRoutes(db, uploadsDir));
  app.use('/admin', adminRoutes(db, uploadsDir, { secure: production }));

  app.use((req, res) => res.status(404).render('public/404'));
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).render('public/500');
  });
  return { app, db };
}
