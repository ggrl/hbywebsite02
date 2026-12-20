import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { start } from './helpers.js';
import { createBackup } from '../scripts/backup.js';

const { db, dataDir } = await start();

test('backup archive contains a readable database copy and the uploads', async () => {
  db.prepare("INSERT INTO prices (category, name, price) VALUES ('Damen', 'Schnitt', '40 €')").run();
  const outDir = mkdtempSync(path.join(tmpdir(), 'hby-backup-'));
  const file = await createBackup(dataDir, outDir);
  assert.match(path.basename(file), /^hby-backup-\d{8}-\d{4}\.tar\.gz$/);

  const listing = execFileSync('tar', ['-tzf', file], { encoding: 'utf8' });
  assert.match(listing, /^app\.db$/m);
  assert.match(listing, /^uploads\/?$/m);

  const restore = mkdtempSync(path.join(tmpdir(), 'hby-restore-'));
  execFileSync('tar', ['-xzf', file, '-C', restore]);
  const copy = new Database(path.join(restore, 'app.db'), { readonly: true });
  assert.equal(copy.prepare('SELECT name FROM prices').get().name, 'Schnitt');
  copy.close();
  assert.deepEqual(readdirSync(outDir), [path.basename(file)], 'no temporary files are left');
});
