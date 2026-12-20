import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { start, client } from './helpers.js';

const { base, db, dataDir } = await start();
const uploads = path.join(dataDir, 'uploads');
const c = client(base);
await c.login();

async function jpeg({ width = 2400, height = 1600, exif = false } = {}) {
  let img = sharp({ create: { width, height, channels: 3, background: '#a05060' } }).jpeg();
  if (exif) img = img.withExifMerge({ IFD0: { Artist: 'Geheim', Copyright: 'Geheim' } });
  return img.toBuffer();
}

function form(fields, file) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  if (file) f.set('image', new Blob([file.data], { type: file.type }), file.name);
  return f;
}

const home = async () => (await fetch(base + '/')).text();

test('news: create with image, show on site, edit, delete', async () => {
  let res = await c.postForm(
    '/admin/news',
    form(
      { title: 'Neue Öffnungszeiten', date: '2026-11-02', body: 'Erster Absatz.\n\nZweiter Absatz.' },
      { data: await jpeg({ exif: true }), type: 'image/jpeg', name: 'foto.jpg' },
    ),
    { tokenFrom: '/admin/news/neu' },
  );
  assert.equal(res.status, 302);
  const row = db.prepare('SELECT * FROM news').get();
  assert.equal(row.title, 'Neue Öffnungszeiten');
  assert.ok(row.image);

  const html = await home();
  assert.match(html, /Neue Öffnungszeiten/);
  assert.match(html, /<p>Erster Absatz\.<\/p>\s*<p>Zweiter Absatz\.<\/p>/);
  assert.match(html, /2\. November 2026/);

  res = await c.postForm(
    `/admin/news/${row.id}`,
    form({ title: 'Geänderter Titel', date: '2026-11-03', body: 'Neu.', remove_image: '1' }),
    { tokenFrom: `/admin/news/${row.id}` },
  );
  assert.equal(res.status, 302);
  assert.match(await home(), /Geänderter Titel/);
  assert.equal(readdirSync(uploads).length, 0, 'removed image files are deleted');

  res = await c.post(`/admin/news/${row.id}/loeschen`, {}, { tokenFrom: `/admin/news/${row.id}/loeschen` });
  assert.equal(res.status, 302);
  assert.doesNotMatch(await home(), /Geänderter Titel/);
});

test('news is shown newest first', async () => {
  for (const [title, date] of [['Alt', '2026-01-01'], ['Neu', '2026-06-01']]) {
    await c.postForm('/admin/news', form({ title, date, body: 'x' }), { tokenFrom: '/admin/news/neu' });
  }
  const html = await home();
  assert.ok(html.indexOf('>Neu<') < html.indexOf('>Alt<'));
  db.exec('DELETE FROM news');
});

test('uploaded images are resized WebP without metadata', async () => {
  await c.postForm(
    '/admin/gallery',
    form({ alt: 'Balayage' }, { data: await jpeg({ exif: true }), type: 'image/jpeg', name: 'a.jpg' }),
    { tokenFrom: '/admin/gallery/neu' },
  );
  const { image } = db.prepare('SELECT image FROM gallery').get();
  for (const w of [480, 720, 1080, 1600]) {
    const file = path.join(uploads, `${image}-${w}.webp`);
    const meta = await sharp(file).metadata();
    assert.equal(meta.format, 'webp');
    assert.equal(meta.width, w);
    assert.equal(meta.exif, undefined);
  }
  const res = await fetch(`${base}/media/${image}-1080.webp`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/webp');
  assert.match(res.headers.get('cache-control'), /immutable/);
});

test('a non-image file is rejected and nothing is stored', async () => {
  const before = readdirSync(uploads).length;
  const res = await c.postForm(
    '/admin/gallery',
    form({ alt: '' }, { data: Buffer.from('<?php echo 1; ?>'), type: 'image/jpeg', name: 'x.jpg' }),
    { tokenFrom: '/admin/gallery/neu' },
  );
  assert.equal(res.status, 422);
  assert.match(await res.text(), /kein gültiges Bild/);
  assert.equal(readdirSync(uploads).length, before);
});

test('an image over 15 MB is rejected with a message', async () => {
  const big = Buffer.concat([await jpeg({ width: 100, height: 100 }), Buffer.alloc(16 * 1024 * 1024)]);
  const res = await c.postForm(
    '/admin/gallery',
    form({ alt: '' }, { data: big, type: 'image/jpeg', name: 'big.jpg' }),
    { tokenFrom: '/admin/gallery/neu' },
  );
  assert.equal(res.status, 422);
  assert.match(await res.text(), /zu groß/);
});

test('gallery requires an image', async () => {
  const res = await c.postForm('/admin/gallery', form({ alt: 'ohne' }), { tokenFrom: '/admin/gallery/neu' });
  assert.equal(res.status, 422);
});

test('media route only serves upload file names', async () => {
  assert.equal((await fetch(`${base}/media/..%2Fapp.db`)).status, 404);
  assert.equal((await fetch(`${base}/media/app.db`)).status, 404);
});

test('team: order can be changed and is used on the site', async () => {
  for (const name of ['Anna', 'Berit', 'Carla']) {
    await c.postForm('/admin/team', form({ name, role: 'Friseurin', bio: 'Text' }), { tokenFrom: '/admin/team/neu' });
  }
  const carla = db.prepare("SELECT id FROM team WHERE name = 'Carla'").get();
  await c.post(`/admin/team/${carla.id}/verschieben`, { richtung: 'hoch' }, { tokenFrom: '/admin/team' });
  await c.post(`/admin/team/${carla.id}/verschieben`, { richtung: 'hoch' }, { tokenFrom: '/admin/team' });
  const names = db.prepare('SELECT name FROM team ORDER BY position').all().map((r) => r.name);
  assert.deepEqual(names, ['Carla', 'Anna', 'Berit']);
  const html = await home();
  assert.ok(html.indexOf('Carla') < html.indexOf('Anna') && html.indexOf('Anna') < html.indexOf('Berit'));
});

test('team: missing required field shows a message and keeps the input', async () => {
  const res = await c.postForm('/admin/team', form({ name: 'Dora', role: '', bio: 'x' }), { tokenFrom: '/admin/team/neu' });
  assert.equal(res.status, 422);
  const html = await res.text();
  assert.match(html, /Aufgabe/);
  assert.match(html, /value="Dora"/);
});

test('prices: new category is created by typing it, grouped on the site', async () => {
  const add = (category, name, price) =>
    c.postForm('/admin/prices', form({ category, name, price }), { tokenFrom: '/admin/prices/neu' });
  await add('Damen', 'Schnitt', '45 €');
  await add('Herren', 'Maschinenschnitt', '18 €');
  await add('Damen', 'Föhnen', 'ab 25 €');
  const full = await home();
  const html = full.slice(full.indexOf('id="preise"'), full.indexOf('id="kontakt"'));
  const damen = html.indexOf('Damen');
  const herren = html.indexOf('Herren');
  assert.ok(damen > 0 && herren > damen);
  assert.ok(html.indexOf('Föhnen') < herren, 'Föhnen is listed under Damen');
  assert.match(await (await c.request('/admin/prices/neu')).text(), /<option value="Herren">/);
});

test('content is HTML-escaped on the public site', async () => {
  await c.postForm(
    '/admin/news',
    form({ title: '<script>alert(1)</script>', date: '2026-02-02', body: 'x' }),
    { tokenFrom: '/admin/news/neu' },
  );
  const html = await home();
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;/);
});

test('deleting a gallery photo removes its files', async () => {
  const { id, image } = db.prepare('SELECT id, image FROM gallery').get();
  await c.post(`/admin/gallery/${id}/loeschen`, {}, { tokenFrom: `/admin/gallery/${id}/loeschen` });
  assert.equal(existsSync(path.join(uploads, `${image}-480.webp`)), false);
});

test('line breaks count once, as the browser counts them for maxlength', async () => {
  const bio = Array(8).fill('x'.repeat(49)).join('\r\n'); // 399 characters with LF, 406 with CRLF
  const res = await c.postForm('/admin/team', form({ name: 'Zoe', role: 'Friseurin', bio }), { tokenFrom: '/admin/team/neu' });
  assert.equal(res.status, 302);
  assert.equal(db.prepare("SELECT bio FROM team WHERE name = 'Zoe'").get().bio.length, 399);
});

test('a validation error keeps every typed field', async () => {
  const res = await c.postForm(
    '/admin/news',
    form({ title: '   ', date: '2026-12-01', body: 'Mein langer Text' }),
    { tokenFrom: '/admin/news/neu' },
  );
  assert.equal(res.status, 422);
  const html = await res.text();
  assert.match(html, /Mein langer Text/);
  assert.match(html, /value="2026-12-01"/);
});

test('an image over the pixel limit gets its own message', async () => {
  const huge = await sharp({ create: { width: 7800, height: 7800, channels: 3, background: '#fff' } }).png().toBuffer();
  const res = await c.postForm(
    '/admin/gallery',
    form({ alt: '' }, { data: huge, type: 'image/png', name: 'huge.png' }),
    { tokenFrom: '/admin/gallery/neu' },
  );
  assert.equal(res.status, 422);
  assert.match(await res.text(), /Megapixel/);
});
