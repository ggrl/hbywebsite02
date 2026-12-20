// Loads or removes the mock content.
//   npm run seed              load (replaces earlier mock content)
//   npm run seed -- --remove  remove mock content, keep everything else
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from '../src/db.js';
import { saveImage, deleteImage } from '../src/images.js';
import * as data from '../seed/data.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const image = (db, uploads, file) =>
  saveImage(db, uploads, readFileSync(path.join(root, 'seed', 'images', file)));

export async function removeSeed(db, uploads) {
  for (const table of ['news', 'team', 'gallery']) {
    const rows = db.prepare(`SELECT id, image FROM ${table} WHERE is_seed = 1`).all();
    for (const row of rows) {
      db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(row.id);
      deleteImage(db, uploads, row.image);
    }
  }
  db.prepare('DELETE FROM prices WHERE is_seed = 1').run();
}

export async function loadSeed(db, uploads) {
  await removeSeed(db, uploads);
  const nextPos = (table) =>
    db.prepare(`SELECT COALESCE(MAX(position), 0) + 1 AS p FROM ${table}`).get().p;

  for (const n of data.news) {
    db.prepare(
      'INSERT INTO news (title, body, date, image, is_seed) VALUES (?, ?, ?, ?, 1)',
    ).run(n.title, n.body, n.date, n.image ? await image(db, uploads, n.image) : null);
  }
  for (const m of data.team) {
    db.prepare(
      'INSERT INTO team (name, role, bio, image, position, is_seed) VALUES (?, ?, ?, ?, ?, 1)',
    ).run(m.name, m.role, m.bio, await image(db, uploads, m.image), nextPos('team'));
  }
  for (const [category, name, price] of data.prices) {
    db.prepare('INSERT INTO prices (category, name, price, is_seed) VALUES (?, ?, ?, 1)').run(
      category,
      name,
      price,
    );
  }
  for (const [file, alt] of data.gallery) {
    db.prepare('INSERT INTO gallery (image, alt, position, is_seed) VALUES (?, ?, ?, 1)').run(
      await image(db, uploads, file),
      alt,
      nextPos('gallery'),
    );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dataDir = path.resolve(process.env.DATA_DIR || 'data');
  const db = openDb(dataDir);
  const uploads = path.join(dataDir, 'uploads');
  mkdirSync(uploads, { recursive: true });
  if (process.argv.includes('--remove')) {
    await removeSeed(db, uploads);
    console.log('Die Beispielinhalte wurden entfernt.');
  } else {
    await loadSeed(db, uploads);
    console.log('Die Beispielinhalte wurden geladen.');
  }
  db.close();
}
