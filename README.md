# Haarstyle by Yasemin

One-page website for the salon with a small German CMS for news, team, prices and
gallery. Node.js, Express, SQLite. No build step, no third-party requests, no cookies
for visitors. Decisions: `docs/adr/0001-tech-stack.md`.

## Local setup

Requirements: Node.js 22 or newer.

```sh
npm install
npm run set-password     # asks for the admin password (at least 10 characters)
npm run seed             # optional: load the mock content
npm run dev              # http://localhost:3000, CMS at /admin
```

All data lives in `data/` (database `app.db` and `uploads/`). Delete the folder to start
from scratch.

Checks: `npm run verify` (runs the test suite). Run it before every commit.

## Mock content

```sh
npm run seed               # load mock news, team, prices and gallery
npm run seed -- --remove   # remove the mock content again
```

`--remove` deletes only the mock entries and their images. Content added in the CMS
stays. Photo sources and licenses: `CREDITS.md`. While mock photos are shown, the
Impressum lists their credits automatically.

## Admin password

```sh
npm run set-password
```

The password is stored as an argon2id hash in the database, never in the code.
Running the command again replaces the password and logs out every open session.
For scripts it also reads `ADMIN_PASSWORD` from the environment instead of asking.

On the server, run it as the app user with the data folder:

```sh
sudo -u haarstyle env DATA_DIR=/var/lib/haarstyle npm run set-password
```

## What is not in the CMS

Address, phone, opening hours, social links and the site description are in
`src/site.js`. Impressum and Datenschutzerklärung are placeholder texts in
`src/views/public/legal.eta`. Replace them before going live. Restart the app after
changes.

## Deployment (small VPS, Debian or Ubuntu)

1. Install Node.js 22 LTS and [Caddy](https://caddyserver.com/docs/install).
2. Create a user and folders, then get the code:
   ```sh
   sudo useradd --system --home /opt/haarstyle --shell /usr/sbin/nologin haarstyle
   sudo mkdir -p /opt/haarstyle /var/lib/haarstyle /var/backups/haarstyle
   sudo git clone <repo-url> /opt/haarstyle
   cd /opt/haarstyle && sudo npm ci --omit=dev
   sudo chown -R haarstyle:haarstyle /var/lib/haarstyle /var/backups/haarstyle
   ```
3. Configuration:
   ```sh
   sudo cp deploy/haarstyle.env.example /etc/haarstyle.env   # set BASE_URL
   sudo cp deploy/haarstyle.service /etc/systemd/system/
   sudo systemctl daemon-reload && sudo systemctl enable --now haarstyle
   ```
4. Set the admin password (see above).
5. Caddy: copy `deploy/Caddyfile` to `/etc/caddy/Caddyfile`, replace `example.de` with
   the domain, then `sudo systemctl reload caddy`. Caddy obtains the HTTPS certificate
   and compresses responses. The domain's DNS must point to the server first.
6. Check `https://<domain>/` and log in at `https://<domain>/admin`.

The app listens on 127.0.0.1 only. Caddy is the only public entry point.

Update:

```sh
cd /opt/haarstyle && sudo git pull && sudo npm ci --omit=dev && sudo systemctl restart haarstyle
```

## Backup

Everything that changes is in the data folder: the database and the images.

```sh
npm run backup   # creates backups/hby-backup-YYYYMMDD-HHMMSS.tar.gz
```

The database copy is made with SQLite's online backup, so the site can keep running.
On the server, a daily backup with cron (as the app user):

```
15 3 * * * cd /opt/haarstyle && DATA_DIR=/var/lib/haarstyle BACKUP_DIR=/var/backups/haarstyle /usr/bin/npm run backup --silent
```

Copy the archives to a second place (another machine or storage), and delete old ones
from time to time. A backup on the same server does not help if the server is lost.
Keep backups private: they contain the password hash and the open logins.

Remove the mock content before the owner starts entering real content. Entries that were
edited in the CMS count as real and are kept by `npm run seed -- --remove`, but untouched
mock entries are deleted.

Restore:

```sh
sudo systemctl stop haarstyle
# Old write-ahead files would be replayed onto the restored database.
sudo rm -f /var/lib/haarstyle/app.db-wal /var/lib/haarstyle/app.db-shm
sudo -u haarstyle tar -xzf hby-backup-YYYYMMDD-HHMMSS.tar.gz -C /var/lib/haarstyle
sudo systemctl start haarstyle
```

## Security notes

- Login: argon2id hash, session cookie HttpOnly, SameSite=Lax and Secure in production,
  8 hours. CSRF token on every form. At most 10 failed logins per 15 minutes per address.
- Uploads: JPG, PNG and WebP up to 15 MB. Each file is decoded and re-encoded with sharp
  (metadata such as GPS location is removed) and stored as WebP in `data/uploads`,
  outside any served or executable folder. Images are delivered by a route that only
  accepts generated file names.
- Headers: strict Content-Security-Policy (only own origin), no framing, no sniffing.
