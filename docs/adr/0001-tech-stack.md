# ADR 0001: Tech stack and structure

Status: accepted (2026-12-20)

## Context

A small one-page salon website with a minimal CMS for one non-technical admin, hosted on
a small VPS. GDPR: no third-party requests. Lighthouse 90+ is required.

## Decision

- **Runtime:** Node 22 LTS, Express 5, one process.
- **Rendering:** server-side Eta templates, plain CSS, small vanilla JS (menu, lightbox,
  scroll animations). No frontend framework, no build step.
- **Data:** SQLite via `better-sqlite3`, file `data/app.db`.
- **Uploads:** `multer` (memory storage, size limit) parses the form; `sharp` decodes the
  file (proves it is an image), strips metadata and writes WebP variants to
  `data/uploads/`. Files are served by a route, never from a static or executable path.
- **Auth:** one admin, password hash (argon2id, `@node-rs/argon2`) stored in the database
  by `npm run set-password`. `express-session` with a small own SQLite store (the npm
  package `better-sqlite3-session-store` 0.1.0 cannot disable its cleanup timer). Cookie:
  HttpOnly, SameSite=Lax, Secure in production, 8 h.
- **CSRF:** per-session token, checked on every admin POST.
- **Login rate limit:** `express-rate-limit`.
- **Fonts:** self-hosted woff2, Cormorant Garamond (headings, matches the logo) and Jost
  (body), both OFL.
- **Tests:** `node:test`, requests via `fetch` against the app on a random port.
- **Hosting:** Caddy (HTTPS) as reverse proxy, app as systemd service.

## CMS choices

- Order of team and gallery is changed with "nach oben" / "nach unten" buttons, not
  drag-and-drop.
- News text is plain text; blank lines become paragraphs. No rich-text editor.
- Price categories are free text with suggestions from existing ones. A category exists
  while at least one price uses it. Category order follows first creation.
- Contact data, opening hours and legal texts live in `src/site.js`, not in the CMS.

## Consequences

One file database and one uploads folder make backup a copy of `data/`. No horizontal
scaling, which a salon site does not need.
