import sharp from 'sharp';
import multer from 'multer';
import { randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import path from 'node:path';

export const WIDTHS = [480, 720, 1080, 1600];
export const MAX_BYTES = 15 * 1024 * 1024;
const FORMATS = new Set(['jpeg', 'png', 'webp']);
// Lower than sharp's default so one huge image cannot exhaust a small VPS's memory.
const SHARP_OPTS = { limitInputPixels: 60_000_000 };
export const FILE_PATTERN = /^[a-f0-9]{32}-(480|720|1080|1600)\.webp$/;

export class ImageError extends Error {}

// Memory storage: the upload never touches the disk until sharp has re-encoded it.
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1, fields: 20 },
});

// Wraps multer so size errors become a form message instead of a 500.
export function uploadSingle(field) {
  const handler = upload.single(field);
  return (req, res, next) =>
    handler(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        req.uploadError =
          err.code === 'LIMIT_FILE_SIZE'
            ? 'Das Bild ist zu groß. Erlaubt sind höchstens 15 MB.'
            : 'Das Hochladen hat nicht geklappt. Bitte versuchen Sie es noch einmal.';
        return next();
      }
      next(err);
    });
}

// Decodes the upload (the real type check), strips metadata and writes WebP variants.
export async function saveImage(db, uploadsDir, buffer) {
  let meta;
  try {
    meta = await sharp(buffer, SHARP_OPTS).metadata();
  } catch (err) {
    if (/pixel limit/i.test(err.message)) {
      throw new ImageError(
        'Das Bild hat zu viele Pixel (höchstens 60 Megapixel). Bitte verkleinern Sie es oder wählen Sie ein Foto in normaler Auflösung.',
      );
    }
    throw new ImageError('Die Datei ist kein gültiges Bild. Erlaubt sind JPG, PNG und WebP.');
  }
  if (!FORMATS.has(meta.format)) {
    throw new ImageError('Dieses Bildformat wird nicht unterstützt. Erlaubt sind JPG, PNG und WebP.');
  }
  const id = randomBytes(16).toString('hex');
  const base = sharp(buffer, SHARP_OPTS).rotate();
  let largest;
  for (const width of WIDTHS) {
    const info = await base
      .clone()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(path.join(uploadsDir, `${id}-${width}.webp`));
    largest = info;
  }
  db.prepare('INSERT INTO images (id, width, height) VALUES (?, ?, ?)').run(
    id,
    largest.width,
    largest.height,
  );
  return id;
}

export function deleteImage(db, uploadsDir, id) {
  if (!id) return;
  db.prepare('DELETE FROM images WHERE id = ?').run(id);
  for (const width of WIDTHS) rmSync(path.join(uploadsDir, `${id}-${width}.webp`), { force: true });
}
