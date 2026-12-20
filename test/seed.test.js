import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { start, client } from './helpers.js';
import { loadSeed, removeSeed } from '../scripts/seed.js';

const { base, db, dataDir } = await start();
const impressum = async () => (await fetch(base + '/impressum')).text();
const uploads = path.join(dataDir, 'uploads');
const count = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;

test('seed loads mock content with processed images', async () => {
  await loadSeed(db, uploads);
  assert.ok(count('news') >= 3 && count('news') <= 4);
  assert.ok(count('team') >= 4 && count('team') <= 5);
  assert.ok(count('gallery') >= 8 && count('gallery') <= 12);
  const categories = db.prepare('SELECT COUNT(DISTINCT category) AS n FROM prices').get().n;
  assert.ok(categories >= 3 && categories <= 4);
  assert.equal(readdirSync(uploads).length, count('images') * 4);
  assert.match(await impressum(), /Bildnachweise/);
});

test('loading twice does not duplicate content', async () => {
  const before = count('gallery');
  await loadSeed(db, uploads);
  assert.equal(count('gallery'), before);
});

test('remove deletes only seed content and its files', async () => {
  db.prepare("INSERT INTO prices (category, name, price) VALUES ('Echt', 'Echter Preis', '1 €')").run();
  await removeSeed(db, uploads);
  for (const t of ['news', 'team', 'gallery', 'images']) assert.equal(count(t), 0, t);
  assert.equal(count('prices'), 1);
  assert.equal(readdirSync(uploads).length, 0);
  assert.doesNotMatch(await impressum(), /Bildnachweise/);
});

test('an edited seed entry counts as real content and survives removal', async () => {
  await loadSeed(db, uploads);
  const member = db.prepare('SELECT id FROM team WHERE is_seed = 1').get();
  const c = client(base);
  await c.login();
  const f = new FormData();
  for (const [k, v] of Object.entries({ name: 'Echte Inhaberin', role: 'Inhaberin', bio: 'Echt.' })) f.set(k, v);
  await c.postForm(`/admin/team/${member.id}`, f, { tokenFrom: `/admin/team/${member.id}` });
  await removeSeed(db, uploads);
  assert.equal(db.prepare('SELECT name FROM team').get()?.name, 'Echte Inhaberin');
});
