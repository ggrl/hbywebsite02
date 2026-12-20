# ADR 0002: Mock content sources and removal

Status: accepted (2026-12-20)

## Context

AGENTS.md asks for realistic mock content with freely licensed photos, loadable and
removable with one command, leaving an empty CMS.

## Decision

- **Photo source:** Wikimedia Commons (CC0, CC BY, CC BY-SA), fetched through its API.
  Unsplash and StockSnap block scripted downloads (bot check, Cloudflare). Faking a
  browser User-Agent to get past them was declined by the user. Openverse throttled
  the client.
- **No photos of children, no photos of named real people.**
- **Team photos are generated placeholders** from the salon emblem, not photos of
  strangers, so no real face is shown next to a fictional name and role.
- **Attribution:** CC BY and CC BY-SA need visible credit. The Impressum lists the
  photo credits (`seed/credits.js`) automatically while seed photos are on the site.
  Full list in `CREDITS.md`.
- **Removal:** mock rows carry `is_seed = 1`. `npm run seed -- --remove` deletes only
  those rows and their image files. Editing a row in the CMS sets `is_seed = 0`, so
  content the owner has edited counts as real and is kept.

## Alternatives considered

- Fully generated placeholder images: allowed by AGENTS.md as a fallback, but they do
  not show how real photos look in the design.
- Deleting everything on removal: simpler, but loses content the owner already entered.

## Consequences

The credit block in the Impressum disappears after removal. If other photos with
attribution duties are added later, their credits must be added to the legal pages by
hand.
