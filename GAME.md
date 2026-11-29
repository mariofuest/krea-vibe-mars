# Bahn-Bingo, Team Mars

Shared notes for this team and its AI agents. Agents: read this at the start of every session and keep it short and current.

## Team
- Size: 1 (solo)
- Players of the finished app: a 6-person work team (fictional test names only in this public repo)

## Concept
- Offline-first PWA: each person gets a monthly 4×4 bingo board of typical train mishaps. Fields are claimed by photo, short creative text or a 5–10 s one-tap jump-and-run. Colleagues ("Stellwerk") confirm, console and place tips. Goal: interaction and empathy, not competition.
- Full spec: the user's MVP prompt (stack adapted to workshop rules: plain HTML/JS, no build, canvas instead of Phaser, Supabase via `lib/`, tests via `node --test`).

## Decisions
- Free field "Zug fährt" sits on a random one of the 4 inner tiles.
- Board is generated deterministically from person + month (same on every device, no server needed).
- Season = calendar quarter.
- EXIF is removed by re-drawing the photo on a canvas when compressing.
- Public repo: no real colleague names, no secrets (Teams webhook only as Supabase secret).
- Design: "graphic recording" look (user wish): paper with dot grid, black marker sketch borders, handwriting fonts (Patrick Hand body, Caveat titles, SIL OFL), yellow highlighter = submitted, turquoise wash + check = confirmed, red marker circle = bingo. Own doodle logo, no DB/E.ON marks. Colours as CSS variables at top of `style.css`. Light mode only for now.
- Free field has no "gratis" label and no special border (user wish).
- "Zug fährt" must be tapped actively (claim type "free", 0 points, counts for bingo, colleagues can react/confirm).
- No in-app warning about photographing strangers: that note goes into README (user wish).
- Field titles carry soft hyphens; use `fields.plainTitle()` for messages/posts.

## Phases
- [x] 0 Skeleton: design tokens, self-hosted Inter, manifest, service worker
- [x] 1 Board offline (pool, weighted draw, bingo, points, tests). Field states are a local demo toggle until Phase 2.
- [x] 2 Claims offline (photo, creative text, free-field tap, IndexedDB queue). Button "Test: Bestätigung simulieren" is TEST ONLY until Phase 5.
- [x] 3 Jump-and-run (4 levels, canvas): door, suitcase, platform, connection. Bot-checked: all winnable, not-jumping loses.
- [ ] 4 Supabase: schema + RLS, magic link, "Ich steige ein", sync, Funkloch-Bonus
- [ ] 5 Stellwerk: confirm/fake, comfort reactions, tips
- [ ] 6 Leaderboard, Teams posts (edge functions), delete-my-data page
- [ ] 7 README setup guide, .env.example, seed script, offline test guide

## Files
- `index.html`: page shell and script loading order
- `style.css`: design tokens (top) and styling
- `js/main.js`: wiring, online indicator, service worker registration
- `js/rng.js`, `js/fields.js` (pool), `js/board.js` (draw, bingo, score), `js/scoring.js` (comfort, dead-zone bonus): pure logic, usable in Node
- `js/profile.js`: local board seed; `js/ui-board.js`: board screen + field sheet
- `js/queue.js` (sync queue, pure), `js/db.js` (Dexie tables), `js/photo.js` (compress, strips EXIF), `js/claims.js` (own claims), `js/sync.js` (sends queue when online; sender is plugged in in Phase 4)
- `lib/dexie.min.js`: Dexie 4.0.8
- `js/jump/engine.js`: mini-game overlay, loop, pixel sprites, shared physics/scenery (scene 144x108 + 36 px ceiling band)
- `js/jump/levels.js`: the 4 levels; new levels: `BB.jump.register(id, def)` + add id to `MVP_LEVELS` in fields.js
- `tools/make-icons.js`: regenerates PNG icons (`node tools/make-icons.js`)
- `tests/`: run `node --test tests/`
- `sw.js`: offline cache. **Add every new file to `FILES` and bump `VERSION`.**
- `manifest.webmanifest`, `assets/icon.svg`: install as app
- `assets/fonts/`: Patrick Hand + Caveat (SIL OFL, licenses next to the files)
- `game.json`: title and description for the workshop gallery

## Open points
- Supabase account and Teams webhook permission unknown → build Teams posts so they can be switched on later.
- Node installed (v26) at `C:\Program Files\nodejs` (may not be on PATH in already-open terminals).
