import express from 'express';
import {
  sessionMiddleware,
  checkPassword,
  csrfToken,
  checkCsrf,
  requireAdmin,
  loginLimiter,
} from '../auth.js';
import { saveImage, deleteImage, uploadSingle, ImageError } from '../images.js';
import { sections, PRICE_ORDER } from '../sections.js';

export function adminRoutes(db, uploadsDir, { secure }) {
  const router = express.Router();
  router.use(sessionMiddleware(db, { secure }));
  router.use(express.urlencoded({ extended: false, limit: '100kb' }));
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.locals.csrf = csrfToken(req);
    res.locals.loggedIn = Boolean(req.session.admin);
    res.locals.flash = req.session.flash;
    delete req.session.flash;
    next();
  });

  router.get('/login', (req, res) => {
    if (req.session.admin) return res.redirect('/admin');
    res.render('admin/login', { error: null });
  });

  router.post('/login', loginLimiter, checkCsrf, async (req, res, next) => {
    if (!(await checkPassword(db, req.body.password))) {
      return res.status(401).render('admin/login', { error: 'Das Passwort ist falsch.' });
    }
    // A new session id on login prevents session fixation.
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.admin = true;
      csrfToken(req);
      res.redirect('/admin');
    });
  });

  router.use(requireAdmin);

  router.post('/logout', checkCsrf, (req, res, next) => {
    req.session.destroy((err) => {
      if (err) return next(err);
      res.clearCookie('hby.sid');
      res.redirect('/admin/login');
    });
  });

  router.get('/', (req, res) => res.render('admin/dashboard', { sections }));

  for (const [key, spec] of Object.entries(sections)) {
    crud(router, db, uploadsDir, key, spec);
  }
  return router;
}

function crud(router, db, uploadsDir, key, spec) {
  const base = `/${key}`;
  const find = (id) => db.prepare(`SELECT * FROM ${spec.table} WHERE id = ?`).get(id);
  const view = (extra) => ({ key, spec, ...extra });

  function categories() {
    if (key !== 'prices') return [];
    return db
      .prepare(`SELECT category FROM prices GROUP BY category ORDER BY MIN(id)`)
      .all()
      .map((r) => r.category);
  }

  function renderForm(res, status, item, error) {
    res.status(status).render('admin/form', view({ item, error, categories: categories() }));
  }

  // Reads and checks the text fields. Returns [values, first error]. All values are kept
  // so the form can be shown again with everything the user typed.
  function readFields(body) {
    const values = {};
    let error = null;
    for (const f of spec.fields) {
      // Browsers send line breaks as CRLF but count them as one character for maxlength.
      const v = typeof body[f.name] === 'string' ? body[f.name].replace(/\r\n/g, '\n').trim() : '';
      values[f.name] = v;
      if (error) continue;
      if (f.required && !v) error = `Bitte füllen Sie das Feld „${f.label}“ aus.`;
      else if (v.length > f.max) error = `„${f.label}“ ist zu lang (höchstens ${f.max} Zeichen).`;
      else if (f.type === 'date' && v && !isDate(v)) error = 'Bitte geben Sie ein gültiges Datum ein.';
    }
    return [values, error];
  }

  router.get(base, (req, res) => {
    const order = key === 'prices' ? PRICE_ORDER : spec.order;
    const items = db.prepare(`SELECT * FROM ${spec.table} ORDER BY ${order}`).all();
    res.render('admin/list', view({ items }));
  });

  router.get(`${base}/neu`, (req, res) => {
    const item = {};
    for (const f of spec.fields) if (f.type === 'date') item[f.name] = today();
    renderForm(res, 200, item, null);
  });

  router.post(base, uploadSingle('image'), checkCsrf, async (req, res, next) => {
    const [values, error] = readFields(req.body);
    if (error || req.uploadError) return renderForm(res, 422, values, error || req.uploadError);
    if (spec.image?.required && !req.file) {
      return renderForm(res, 422, values, 'Bitte wählen Sie ein Bild aus.');
    }
    try {
      if (req.file && spec.image) values.image = await saveImage(db, uploadsDir, req.file.buffer);
    } catch (err) {
      if (err instanceof ImageError) return renderForm(res, 422, values, err.message);
      return next(err);
    }
    if (spec.ordered) {
      values.position = db.prepare(`SELECT COALESCE(MAX(position), 0) + 1 AS p FROM ${spec.table}`).get().p;
    }
    const cols = Object.keys(values);
    db.prepare(
      `INSERT INTO ${spec.table} (${cols.join(', ')}) VALUES (${cols.map((c) => '@' + c).join(', ')})`,
    ).run(values);
    req.session.flash = `${spec.singular} wurde gespeichert.`;
    res.redirect('/admin' + base);
  });

  router.get(`${base}/:id`, (req, res, next) => {
    const item = find(req.params.id);
    if (!item) return next();
    renderForm(res, 200, item, null);
  });

  router.post(`${base}/:id`, uploadSingle('image'), checkCsrf, async (req, res, next) => {
    const item = find(req.params.id);
    if (!item) return next();
    const [values, error] = readFields(req.body);
    const shown = { ...item, ...values };
    if (error || req.uploadError) return renderForm(res, 422, shown, error || req.uploadError);
    const oldImage = item.image;
    try {
      if (req.file && spec.image) values.image = await saveImage(db, uploadsDir, req.file.buffer);
      else if (spec.image && !spec.image.required && req.body.remove_image === '1') values.image = null;
    } catch (err) {
      if (err instanceof ImageError) return renderForm(res, 422, shown, err.message);
      return next(err);
    }
    const cols = Object.keys(values);
    db.prepare(
      // An edited entry is real content, so removing the mock data must not delete it.
      `UPDATE ${spec.table} SET ${cols.map((c) => `${c} = @${c}`).join(', ')}, is_seed = 0 WHERE id = @id`,
    ).run({ ...values, id: item.id });
    if ('image' in values && oldImage) deleteImage(db, uploadsDir, oldImage);
    req.session.flash = `Änderungen wurden gespeichert.`;
    res.redirect('/admin' + base);
  });

  router.get(`${base}/:id/loeschen`, (req, res, next) => {
    const item = find(req.params.id);
    if (!item) return next();
    res.render('admin/delete', view({ item }));
  });

  router.post(`${base}/:id/loeschen`, checkCsrf, (req, res, next) => {
    const item = find(req.params.id);
    if (!item) return next();
    db.prepare(`DELETE FROM ${spec.table} WHERE id = ?`).run(item.id);
    deleteImage(db, uploadsDir, item.image);
    req.session.flash = `${spec.singular} wurde gelöscht.`;
    res.redirect('/admin' + base);
  });

  if (spec.ordered) {
    router.post(`${base}/:id/verschieben`, checkCsrf, (req, res, next) => {
      const item = find(req.params.id);
      if (!item) return next();
      const up = req.body.richtung === 'hoch';
      const neighbour = db
        .prepare(
          up
            ? `SELECT id, position FROM ${spec.table} WHERE position < ? ORDER BY position DESC LIMIT 1`
            : `SELECT id, position FROM ${spec.table} WHERE position > ? ORDER BY position ASC LIMIT 1`,
        )
        .get(item.position);
      if (neighbour) {
        const set = db.prepare(`UPDATE ${spec.table} SET position = ? WHERE id = ?`);
        db.transaction(() => {
          set.run(neighbour.position, item.id);
          set.run(item.position, neighbour.id);
        })();
      }
      res.redirect(`/admin${base}#eintrag-${item.id}`);
    });
  }
}

function isDate(v) {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + 'T00:00:00Z'))
    && new Date(v + 'T00:00:00Z').toISOString().startsWith(v);
}

function today() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
}
