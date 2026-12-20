import path from 'node:path';
import { createApp } from './app.js';
import { getSetting } from './db.js';

const dataDir = path.resolve(process.env.DATA_DIR || 'data');
const port = Number(process.env.PORT || 3000);
// Behind Caddy the app only needs to listen locally.
const host = process.env.HOST || '127.0.0.1';

const { app, db } = createApp({ dataDir });

if (!getSetting(db, 'password_hash')) {
  console.warn('Hinweis: Es ist noch kein Admin-Passwort gesetzt. Bitte "npm run set-password" ausführen.');
}

const server = app.listen(port, host, () => {
  console.log(`Haarstyle by Yasemin läuft auf http://${host}:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}
