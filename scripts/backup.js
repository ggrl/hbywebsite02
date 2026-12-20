// Creates backups/hby-backup-YYYYMMDD-HHMMSS.tar.gz with the database and all images.
//   npm run backup
// BACKUP_DIR changes the target folder.
import Database from 'better-sqlite3';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function createBackup(dataDir, outDir) {
  mkdirSync(outDir, { recursive: true });
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const file = path.join(outDir, `hby-backup-${stamp}.tar.gz`);
  const work = mkdtempSync(path.join(outDir, '.tmp-'));
  try {
    // SQLite's online backup gives a consistent copy while the site keeps running.
    const db = new Database(path.join(dataDir, 'app.db'), { readonly: true });
    await db.backup(path.join(work, 'app.db'));
    db.close();
    cpSync(path.join(dataDir, 'uploads'), path.join(work, 'uploads'), { recursive: true });
    execFileSync('tar', ['-czf', file, '-C', work, 'app.db', 'uploads']);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  return file;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dataDir = path.resolve(process.env.DATA_DIR || 'data');
  const outDir = path.resolve(process.env.BACKUP_DIR || 'backups');
  const file = await createBackup(dataDir, outDir);
  console.log(`Sicherung erstellt: ${file}`);
}
