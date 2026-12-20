# Project state - 2026-12-20

## Working on
First full version is done and merged into `main` (one-page site, CMS, seed, backup,
deploy files, README). Next work comes from the user's feedback.

## Verified
- `npm run verify` -> 30 tests, 30 pass (auth, CSRF, rate limit, CMS CRUD, uploads, seed, backup)
- CMS flow in Chrome (extension, 500px window): login, news/team/prices create-edit-delete,
  gallery upload, reorder, non-image rejected, logout. Changes appeared on the public site.
- Headless Chrome via DevTools protocol at 375/768/1440: no horizontal overflow, no console
  errors; mobile menu, anchor jump, lightbox, empty-CMS state checked.
- Lighthouse 13.9.1 (production mode, no compression): mobile home 95/100/100/100,
  desktop 100/100/100/100, Impressum 100 on all.
- Logic review and security review (subagents): both "ship"; findings fixed in 7551025.

## Not verified
- Deployment (Caddy, systemd unit, cron backup) never run on a real server.
- `npm run set-password` interactive prompt (only the `ADMIN_PASSWORD` env path was run).
- Real phone browsers and Safari/Firefox; only Chrome was used.
- Restore from backup on a server (archive contents were tested, not a full restore).

## Unfinished / next step
- User must replace placeholders: `src/site.js` (contact, hours, social links),
  `src/views/public/legal.eta` (Impressum, Datenschutz), `deploy/Caddyfile` domain.
- Branch `build/website` is merged; it can be deleted. Remote `origin` is
  github.com/ggrl/hbywebsite02; local `main` is ahead of `origin/main` and not pushed
  (pushing is the user's decision).

## Known issues & surprises
- Chrome window cannot go below 500px; use the headless DevTools script approach for 375px.
- Native file input text ("Choose file") follows the browser language, not German.
- Gallery/team grids leave orphans in the last row depending on item count (accepted).
- Prices cannot be reordered; categories follow first creation (ADR 0001). Category
  names are case-sensitive ("Damen" vs "damen").
- Login rate limit is per IP only; an admin can upload up to 60 MP images (memory on a
  small VPS). Both judged acceptable by the security review.
- Local dev password lives in gitignored `.env`; local data in gitignored `data/`.
