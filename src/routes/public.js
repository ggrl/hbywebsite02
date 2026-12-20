import express from 'express';
import path from 'node:path';
import { FILE_PATTERN, WIDTHS } from '../images.js';
import { PRICE_ORDER } from '../sections.js';
import { site } from '../site.js';
import { structuredData } from '../seo.js';
import { photoCredits } from '../../seed/credits.js';

const dateFormat = new Intl.DateTimeFormat('de-DE', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const helpers = {
  site,
  // For values inside HTML strings built in templates and output raw with <%~.
  e: (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]),
  formatDate: (iso) => dateFormat.format(new Date(iso + 'T00:00:00Z')),
  paragraphs: (text) => text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
  srcset: (id) => WIDTHS.map((w) => `/media/${id}-${w}.webp ${w}w`).join(', '),
  src: (id, width = 1080) => `/media/${id}-${width}.webp`,
};

export function publicRoutes(db, uploadsDir) {
  const router = express.Router();
  const images = db.prepare('SELECT * FROM images WHERE id = ?');
  const withImage = (row) => ({ ...row, img: row.image ? images.get(row.image) : null });

  // Only sections with content appear in the menu, matching what the page shows.
  router.use((req, res, next) => {
    const has = (table) => db.prepare(`SELECT 1 FROM ${table} LIMIT 1`).get();
    res.locals.navItems = [
      ['aktuelles', 'Aktuelles', has('news')],
      ['team', 'Team', has('team')],
      ['preise', 'Preise', has('prices')],
      ['galerie', 'Galerie', has('gallery')],
      ['kontakt', 'Kontakt', true],
    ].filter((n) => n[2]);
    next();
  });

  router.get('/', (req, res) => {
    const news = db.prepare('SELECT * FROM news ORDER BY date DESC, id DESC').all().map(withImage);
    const team = db.prepare('SELECT * FROM team ORDER BY position').all().map(withImage);
    const gallery = db.prepare('SELECT * FROM gallery ORDER BY position').all().map(withImage);
    const priceGroups = [];
    for (const p of db.prepare(`SELECT * FROM prices ORDER BY ${PRICE_ORDER}`).all()) {
      let group = priceGroups.at(-1);
      if (!group || group.name !== p.category) priceGroups.push((group = { name: p.category, items: [] }));
      group.items.push(p);
    }
    res.render('public/index', {
      news,
      team,
      gallery,
      priceGroups,
      jsonLd: structuredData(site),
      ogImage: gallery[0]?.img ? site.url + helpers.src(gallery[0].image, 1600) : null,
    });
  });

  router.get('/impressum', (req, res) => {
    const hasSeedPhotos = db
      .prepare('SELECT 1 FROM gallery WHERE is_seed = 1 UNION SELECT 1 FROM news WHERE is_seed = 1 AND image IS NOT NULL')
      .get();
    res.render('public/legal', {
      page: 'impressum',
      title: 'Impressum',
      path: '/impressum',
      photoCredits: hasSeedPhotos ? photoCredits : [],
    });
  });
  router.get('/datenschutz', (req, res) =>
    res.render('public/legal', { page: 'datenschutz', title: 'Datenschutzerklärung', path: '/datenschutz' }),
  );

  router.get('/media/:file', (req, res, next) => {
    if (!FILE_PATTERN.test(req.params.file)) return next();
    res.sendFile(path.join(uploadsDir, req.params.file), {
      maxAge: '365d',
      immutable: true,
      headers: { 'Content-Type': 'image/webp' },
    }, (err) => {
      if (err && !res.headersSent) next();
    });
  });

  router.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nSitemap: ${site.url}/sitemap.xml\n`);
  });

  router.get('/sitemap.xml', (req, res) => {
    const urls = ['/', '/impressum', '/datenschutz']
      .map((u) => `<url><loc>${site.url}${u}</loc></url>`)
      .join('');
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
    );
  });

  return router;
}
