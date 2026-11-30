# Bahn-Bingo, Team Mars

Shared notes for this team and its AI agents. Agents: read this at the start of every session and keep it short and current.

## Team
- Size: 1 (solo)
- Players of the finished app: a 6-person work team (fictional test names only in this public repo)

## Concept
- Offline-first PWA: each person gets a monthly 4×4 bingo board of typical train mishaps. Fields are claimed by photo, short creative text or a 5–10 s one-tap jump-and-run. Colleagues ("Stellwerk") confirm, console and place tips. Goal: interaction and empathy, not competition.
- Full spec: the user's MVP prompt (stack adapted to workshop rules: plain HTML/JS, no build, canvas instead of Phaser, Supabase via `lib/`, tests via `node --test`).

## Decisions
- Board (user decision): the SAME fixed board for everyone, always in the same order (`fields.BOARD_ORDER`), because some people only ride 2-4 times a year. "Zug fährt" = wide start tile on top (5 pts, not part of a row), then 7 rows of 4. Bingo = full row only. Each row mixes easy/hard fields; last row = legend row. Board runs for a calendar year (`board.periodKey()`); claims store period + month and are matched by fieldId.
- Removed fields (user wish): Bauarbeiten, Oberleitungsstörung, Verzögerung im Betriebsablauf.
- Season = calendar quarter.
- EXIF is removed by re-drawing the photo on a canvas when compressing.
- Public repo: no real colleague names, no secrets (Teams webhook only as Supabase secret).
- Design: "graphic recording" look (user wish): paper with dot grid, black marker sketch borders, handwriting fonts (Patrick Hand body, Caveat titles, SIL OFL), yellow highlighter = submitted, turquoise wash + check = confirmed, red marker circle = bingo. Own doodle logo, no DB/E.ON marks. Colours as CSS variables at top of `style.css`. Light mode only for now.
- Free field has no "gratis" label and no special border (user wish).
- "Zug fährt" must be tapped actively (claim type "free", 5 points, counts for bingo, colleagues can react/confirm).
- Points: common 10, medium 20, rare 50, legendary 75 (lowered from 100, user wish). New legendary field "Zug zu früh".
- Mini-games are drawn in the same sketch style (stick figures, marker lines on paper), each with its own mechanic (user wish: more complex, more varied).
- No in-app warning about photographing strangers: that note goes into README (user wish).
- Field titles carry soft hyphens; use `fields.plainTitle()` for messages/posts.
- First start: enter name + pick one of 6 sketch characters (user wish). Portrait sticker shows on claimed tiles; runner in mini-games wears the same look. Tap your portrait (top right) to change.
- No rarity labels on tiles or in the sheet, only points (user wish). Rarity still drives draw weight and points.
- New field "Ganz neuer Grund" (creative: invent a new delay reason). "Stellwerksstörung" uses mini-game "Weichen stellen".

## Phases
- [x] 0 Skeleton: design tokens, self-hosted Inter, manifest, service worker
- [x] 1 Board offline (pool, weighted draw, bingo, points, tests). Field states are a local demo toggle until Phase 2.
- [x] 2 Claims offline (photo, creative text, free-field tap, IndexedDB queue). Button "Test: Bestätigung simulieren" is TEST ONLY until Phase 5.
- [x] 3 Mini-games (7 levels, canvas, sketch style). Difficulty tuned with "human" bots (reaction delay, aim noise, mistakes):
  - door ("Türstörung"): 4 doors normal/fake/stutter/double; only real doors beep+flash (tell); avg human ~87 %
  - suitcase ("Kurzfristiger Gleiswechsel"): cases (jump), towers (double jump), signs (stay down)
  - platform ("Wagenreihung umgekehrt"): find your car, tap at its door; overshoot = turn around
  - connection ("Anschluss verpasst"): platformer with stairs/gaps/people, train departs on a timer
  - clean ("Toilette defekt"): wipe dirt, shoo flies, stink meter; avg human ~100 %, lazy ~3 %
  - switch ("Stellwerksstörung"): coloured train + black symbol -> matching track; 7 trains, 3 mistakes allowed, one re-assignment
  - staff ("Personal fehlt"), v2: tap a person, then a train (= 1 order). 3 trains leave at 10/15/20 s, each needs Lok+Zub. 8 staff: punctuality 90/70/50/30 % (pie) + walking distance (footprints). Dice on dispatch: on time or 4 s late. Preview per train while a person is selected: sicher / x % / zu spät. One person goes off shift. Fast-forward when all secured. Score = orders (6 = 3 stars). Bots: thinker 96 %, random 13 %.
  - Test "every mini-game can be reached through at least one field" guards the field mapping. ~3 games per monthly board on average.
- [ ] 4 Supabase: schema + RLS, magic link, "Ich steige ein", sync, Funkloch-Bonus
- [ ] 5 Stellwerk: confirm/fake, comfort reactions, tips
- [ ] 6 Leaderboard, Teams posts (edge functions), delete-my-data page
- [ ] 7 README setup guide, .env.example, seed script, offline test guide

## Files
- `index.html`: page shell and script loading order
- `style.css`: design tokens (top) and styling
- `js/main.js`: wiring, online indicator, service worker registration
- `js/rng.js`, `js/fields.js` (pool), `js/board.js` (draw, bingo, score), `js/scoring.js` (comfort, dead-zone bonus): pure logic, usable in Node
- `js/profile.js`: name, character, board seed (localStorage); `js/avatars.js`: the 6 characters + portrait rendering; `js/ui-profile.js`: welcome/profile dialog
- `js/ui-board.js`: board screen + field sheet + bingo celebration
- `js/practice.js`: "Übungsplatz" below the board (all mini-games, local best times in localStorage `bb-best`)
- `js/queue.js` (sync queue, pure), `js/db.js` (Dexie tables), `js/photo.js` (compress, strips EXIF), `js/claims.js` (own claims), `js/sync.js` (sends queue when online; sender is plugged in in Phase 4)
- `lib/dexie.min.js`: Dexie 4.0.8
- `js/jump/sketch.js`: hand-drawn drawing helpers (wobbly lines, rects, circles, hatching, stick figure, suitcase, train car)
- `js/jump/engine.js`: mini-game overlay, loop, input (tap with position), runner physics incl. double jump; scene 360x360
- `js/jump/level-*.js`: one file per level; new level: `BB.jump.register(id, def)` + add id to `MVP_LEVELS` in fields.js + script tag + sw.js
- `tools/icon.html`: draws the app icon in sketch style (open with Live Server, save the images into `assets/`)
- `tests/`: run `node --test tests/`
- `sw.js`: offline cache. **Add every new file to `FILES` and bump `VERSION`.**
- `manifest.webmanifest`, `assets/icon-*.png`: install as app
- `assets/fonts/`: Patrick Hand + Caveat (SIL OFL, licenses next to the files)
- `game.json`: title and description for the workshop gallery

## Open points
- "Personal fehlt": the staff game does not work for the user. Plan: replace it with a Bahn quiz (4 random standalone questions per round, estimate + multiple choice, one explanation sentence after each answer). 40-question draft is being reviewed with the user; facts checked against de.wikipedia (Nov 2026).
- Supabase account and Teams webhook permission unknown → build Teams posts so they can be switched on later.
- Node installed (v26) at `C:\Program Files\nodejs` (may not be on PATH in already-open terminals).
