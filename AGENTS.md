# AGENTS.md

The guide for coding agents working in this repository. `CLAUDE.md` only imports this file, so make every change here.

## Read first

High-signal notes an agent is likely to miss. Full detail is in the sections below.

- **Production deployments** must run through GitHub Actions from the current tip of `main` after merge. Never deploy from a local checkout, feature branch, PR ref or tag, or directly through Cloudflare. If the GitHub deployment workflow is unavailable, stop and report the blocker.
- For new games, follow the [Jade game app skill](.agents/skills/jade-game-app/SKILL.md).
- **3D game graphics** must support high-resolution widescreen and ultrawide play. When creating a 3D game or changing its renderer, camera, stage or graphics settings, follow the [Jade graphics quality rules](.agents/skills/jade-game-app/SKILL.md#high-resolution-3d-games). Verify actual render resolution and frame times during active play.
- **Dev port:** 5190. Port 5173 is taken by another local project, so don't "fix" it back.
- **Workers AI in dev:** it runs against real Cloudflare (`"remote": true`) and is billed. Tests never call it; they stub `AI` via `fakeAi()`.
- **Compatibility date:** pinned to `2026-08-22` in `cloudflare.config.ts` and `wrangler.test.jsonc`, the newest the test pool's workerd supports.
- **D1 limits:** 100 bound parameters per statement, so chunk bulk inserts.
- **Colour laws** (marigold / coral / sky / stone mean right / wrong / missing / extra) are product semantics. Don't reuse those colours decoratively.
- **Typing inputs** must keep `autoCorrect="off" autoCapitalize="none" spellCheck={false}`, or iPad autocorrect spells the word for the child.
- **Rounds:**
  - The words must never appear on screen before a check. Captions pass through `maskWord`, and server definitions mask the word too.
  - The `start` and `finish` session endpoints must stay idempotent, because the offline queue replays them.
- **Verification order:** `pnpm check` → `pnpm typecheck` → `pnpm test` → `pnpm test:e2e`.
- **Commits and PR titles:** conventional commits with a required scope, `type(scope): summary`, e.g. `fix(web): keep the answer row above the keyboard`. The scope is a workspace package without `@jade/` (`web`, `api`, `core`, `lab`, …) or one of `repo`, `ci`, `deps`, `release`, `claude`. Start the summary in lower case and keep the whole line to 100 characters. The commit-msg hook and `commitlint.yml` check it (`commitlint.config.ts`).

## Overview

Jade's World is a kids' games portal with practice built in. Its home (`/play/$childId`) is a wall of every game (Havoc Lab, Squishy Studio, the dress-up studio, the Sky City, Gobble Town, Jelly Blocks, Campfire Woods, Phoenix DJ Party, Ridgeline, Paperbloom, Pulse Foundry, Lumen Bay, Piano Drift), each with its own logo, the one the kid played last first and double size where it fits, then a **Learn** row: **Spelling**, **Math** and **Code**, in a fixed order, with the badges beside them. The order is `jade.shelf.{childId}` (`lib/wall.ts`; a game added since it was saved goes first, until the kid plays something). `wallLayout` lays any number of games out in whole rows for each kind of screen. The old Play home (`games/`) redirects here. `/profiles` ("Who's playing?") sends a family with one kid straight to that kid's home, which then carries the **Parents** key; the parent area's way out says "Back to games" for them. Spelling, Math and Code share sessions, per-answer saving, the offline queue, resume, Leitner review, stars/streaks/badges and the voice. Games pay their own **tickets**; practice stars stay apart unless a parent links them (see Learn and Play).

Jade's World is a spelling bee and math practice app for 8–11 year olds. Spelling leads; the lines below describe it.
- **Who uses it:** a parent loads word lists; a child plays on a laptop or an iPad.
- **The loop:** hear the word, ask for the definition, a sentence or the origin, then spell it tile by tile, with feedback on every letter.
- **Missed words:** they come back through spaced review until they stick.

It runs as one Cloudflare Worker that serves a React SPA and a Hono API.

## Commands

```bash
pnpm dev                 # Apply local D1 migrations, then Vite + Worker on http://localhost:5190
                         # (5190, not 5173: another local project owns 5173 on this machine).
                         # Workers AI (TTS, OCR, sentences) always calls Cloudflare, even in dev, so
                         # `pnpm --filter @jade/web exec cf auth login` is required and usage is billed (fractions of a cent).
                         # JADE_LOCAL_ONLY=1 turns remote bindings off, as CI does: no login, no Workers AI.
pnpm test                # All unit tests: core (vitest), api (@cloudflare/vitest-plugin + miniflare D1/R2), web (jsdom)
pnpm test:e2e            # Playwright: laptop (Chromium), iPad Pro 11 (WebKit), iPhone 15. Starts `pnpm dev` if needed.
                          # E2E_GROUP=games runs only the 3D games' specs (one at a time), E2E_GROUP=other the rest;
                          # CI runs the laptop as those two jobs side by side, and stops a job after 3 failures.
                          # Both on their sides too, for devices.spec.ts and the keyboard spec only.
                          # E2E_PORT=5191 points it at another dev server (a worktree's), since another checkout can hold 5190.
pnpm --filter @jade/bloom test:e2e    # Paperbloom alone on its own preview
pnpm --filter @jade/pulse test:e2e    # Pulse Foundry on its own preview
pnpm --filter @jade/piano test:e2e    # Piano Drift on its own preview
pnpm --filter @jade/lumen test:e2e    # Lumen Bay on its own preview
pnpm --filter @jade/ridge test:e2e    # Ridgeline alone on its own preview
pnpm --filter @jade/lab test:e2e      # Havoc Lab alone, on its own preview. Not run in CI
pnpm --filter @jade/squishy test:e2e  # Squishy Studio alone, the same way. Not run in CI
pnpm test:e2e:offline    # Opening the app offline and updating it, against a production build (vite preview on 4173, Chromium)
pnpm --filter @jade/api test -- -t "tts"   # One API test by name
pnpm typecheck           # tsc across packages
pnpm check               # Biome format + lint (write)
pnpm db:generate         # Drizzle: schema.ts → new SQL migration in packages/db/migrations
pnpm db:migrate:local    # Apply migrations to local D1 (kept in apps/web/.cloudflare/state)
pnpm --filter @jade/web cf-typegen   # Regenerate .cloudflare/types after editing cloudflare.config.ts (typecheck and dev do it too)
```

## Architecture

```
apps/web            Vite 8 + TanStack Router (file routes, SPA) + @cloudflare/vite-plugin + vite-plugin-pwa
  src/worker.ts     Worker entry. The asset layer serves this version's files; /api/*, /health, the app's screens and missing files reach the Worker
  src/routes        _authed/ (session gate) → profiles, parent/*, play/$childId/{index,round.$listId.$mode,results}
  src/lib           speaker.ts (audio), round.ts (zustand game state), offline.ts (Dexie queue), feedback.ts, import.ts
apps/bloom          Paperbloom (@jade/bloom) shares one studio between its preview and Games route
apps/pulse          Pulse Foundry (@jade/pulse) shares its rhythm game and beat studio between the preview and Games route
apps/piano          Piano Drift (@jade/piano) shares its lessons, keyboard and audio between the preview and Games route
apps/lumen          Lumen Bay (@jade/lumen), a city-builder: a pure simulation, its renderer and one HUD for the preview and Games route
apps/ridge          Ridgeline (@jade/ridge) shares one engine between its preview and Games route
apps/lab            Havoc Lab's engine (@jade/lab), with its own preview and browser tests
apps/squishy        Squishy Studio's engine (@jade/squishy), the same arrangement
packages/api        Hono app: auth (Better Auth), children, lists, words, tts, import (OCR), sessions, parent, friends,
                    play, records, roxy, woods
packages/core       Pure logic shared by client and server: gradeAttempt (letter alignment), Leitner SRS,
                    stars, streaks, badges, syllables, parseWordList, zod schemas, grade packs, math, code,
                    and the games' rules (play, quests, level, trophies, havoc, roxy, woods)
packages/db         Drizzle sqlite schema for D1 + migrations (the db:migrate scripts pass this folder to `cf d1 migrations apply`)
packages/gloss      The games' finishes, from matte to wet: `ToyMaterial` and `glossy()` for three.js materials
packages/ui         Tile/Square/Pips/KidTile components + the design tokens (src/styles/index.css)
packages/tsconfig   base / worker / library / spa presets (copied from memoturn)
```

### Bindings (`apps/web/cloudflare.config.ts`)

| Binding | Type | Holds |
|---|---|---|
| `DB` | D1 | All data |
| `AUDIO` | R2 | TTS cache, and every release's built files (`app/assets/`) |
| `ASSETS` | Static assets | This version's built files |
| `AI` | Workers AI | Speech, OCR, sentences, Paperbloom line art |
| `RATE_LIMIT` | Rate limiter | Per-parent limits on the Workers AI calls and friend codes |
| `WOODS` | Durable Object (`WoodsWorld`, SQLite) | One Campfire Woods island per family, named by the parent's user id |

Secrets:
- `BETTER_AUTH_SECRET` is required.
- `MW_KEY` is optional: a Merriam-Webster Elementary key.

### Key flows

**TTS** (`GET /api/tts?text&kind&voice`):
1. The key is `sha256(version|voice|kind|text)` and the object lives at `tts/{voice}/{kind}/{hash}.mp3` in R2.
2. On a miss, the Worker calls `@cf/deepgram/aura-2-en`, which returns MP3.
3. Responses are `immutable`, and the service worker caches them CacheFirst, so a list played once replays offline.
4. The client falls back to `speechSynthesis` on any error. Bump `CACHE_VERSION` in `routes/tts.ts` to invalidate every clip.

**Word info** (`GET /api/words/:word`):
1. Checks the global `word_info` cache.
2. Tries Merriam-Webster (if `MW_KEY` is set), then dictionaryapi.dev (2.5s timeout), then Workers AI `llama-3.3-70b-instruct-fp8-fast` with JSON schema output.
3. The AI sentence must contain the word or it is retried once.
4. Definitions have the word masked.
5. Rows missing a sentence or definition are retried after 24h.

**OCR** (`POST /api/import/ocr`):
- The client downscales to ≤1600px JPEG, which also converts iPad HEIC.
- The Worker runs `@cf/meta/llama-4-scout-17b-16e-instruct` over an `image_url` data URL.
- It returns candidate words only; the photo is never stored, and the parent confirms before saving.

**Math:**
- The engine lives in `packages/core/src/math/` and is pure and seeded:
  - `generate(skill, level, rng)` for the skills mul, div, addsub, mixed, fractions, decimals and problems, each at levels 1–5.
  - `checkAnswer` accepts equivalent fractions and decimals; "simplify" tasks require the simplest form.
  - `adaptLevel` moves up after 5 of 6 first-try and mostly-fluent answers, and down after 2 misses in the last 4.
  - `buildMathRound` builds the round. Word problems are authored templates in `problems.ts`.
- Attempts reuse the `attempts` table. `word` is the problem key (`m:mul:7x8`), and `skill` and `level` are set. Only repeatable facts (`m:mul:`, `m:div:`) get Leitner rows. Math keys are never passed through `normalizeWord`.
- The `skill_levels` table holds the level per child and skill. It's updated on math finish (`lib/math.ts`), and parents can set it with `PUT /api/children/:id/math-level`.
- `GET /api/children/:id/progress` keeps the spelling fields at the top level (excluding `m:` keys) and adds `math` (levels, factsDue, factBoxes, trouble).
- The UI lives in `routes/_authed/play/$childId/math/`: the topic picker, and `$topic` for the round (`mathreview` = due facts).
  - The on-screen `Keypad` is the only input. There is never a text field, so the iPad keyboard never opens.
  - Persisted state lives in `lib/mathRound.ts` (`jade.mathround`).

**Code (practice, not Play):** kids write real Python to steer Tuck the turtle round a garden grid. It's a subject like Math (stars, not tickets), never a game: Play stays pure play. Read [docs/code.md](docs/code.md) before changing it.

**Rounds (saved as they're played):**
- The client owns the round in the `useRound` zustand store, persisted to localStorage (`jade.round`) so an interrupted round can be continued ("Pick up where you left off" on the play home, `?resume=true`).
- `POST /api/sessions` runs on the first tap. `POST /api/sessions/:id/attempts` runs after **every** word and moves Leitner boxes, stars, words spelled, streak and badges immediately. `POST /api/sessions/:id/finish` closes the round, either at the end or when the speller taps ✕ ("Stop here? Your answers are saved"), and scores it from all stored attempts.
- Everything is idempotent. Attempts are keyed by client id, and only newly inserted rows count (`recordAttempts` uses `insert … on conflict do nothing returning`), so replays and a finish that re-sends everything never double-count. Totals are incremented in SQL.
- Writes go through an ordered op queue in IndexedDB (`lib/offline.ts`, Dexie `ops` table). Offline, they wait and flush in order on `online`. A 4xx other than 429 drops the op.
- Learn mode records attempts but never moves Leitner boxes.
- An attempt's `typed` is the first try, right or not (rows before 2026-10-21 hold the right spelling when a second try got it). The parent's progress page shows each trouble word's last three distinct wrong first tries (`misspelt` on `trouble`), letters underlined by the colour laws.
- Offline, including opening the installed app with no connection:
  - `lib/device.ts` remembers the last confirmed user in localStorage (`jade.user`). `_authed` and `/` use it when the session check can't reach the server; a 401/403 always wins.
  - The service worker's `jade-data` cache (NetworkFirst) holds children, lists, list words, progress, `/api/parent` and word info. The spelling home prefetches every list's words.
  - Round loaders use `roundProgress` (fresh, else cached).
  - Sign-out forgets the device (user, `jade-data`, query cache) only after the server confirms it; offline it says it couldn't.
  - **A file that didn't arrive** (`lib/recover.ts`): for a minute or so after a deploy, some of Cloudflare's servers still run the version before and don't have the new files. Each release's files are kept in R2 before it's deployed (`.github/scripts/keep-files.mjs`), and `site` (`packages/api/src/site.ts`) serves a missing `/assets/` file from there, or a 404, never the app's page; so pages left open since an older release work too. Nothing is deleted from `app/assets/`. Should a file still not arrive: `jadeReload` (inline in `index.html`) loads the page again after 1, 4, then 10 seconds and then stops, counted in sessionStorage (`jade.reloads`). Wrap any `import()` a screen needs before play starts in `orReload`, so it isn't mistaken for a device without 3D.
  - The service worker checks each script, stylesheet, font and model against its checksum (`checksums` in `vite.config.ts`), so a page is never kept as a script. If one is wrong the install fails and the old version carries on until the next visit.
  - **A new version is offered, never forced** (`lib/updates.ts`, `components/UpdateBar.tsx`): the service worker waits (`registerType: "prompt"`) until someone presses "Update now" on a player's home, the picker or the parent area, or every tab is closed. The app looks on opening, on coming back, on `online` and every hour. No tab is offered it or reloads while any tab is busy (a shared Web Lock, `lib/updateHold.ts`): every screen under `games/` and every round is held already (`isPlaying` in `lib/updateScreens.ts`), and a parent screen is once something is typed or chosen on it. Call `useUpdateHold` on any other screen a reload would lose work on. `jadeFresh` (inline in `index.html`) is the recovery reload: it changes to a waiting version first, so a release that can't start is still put right by the next; one that throws before it draws anything looks for that version itself.
  - `pnpm test:e2e:offline` checks all this against a production build on port 4173. It builds with `--mode preview`, so the preview trusts `BETTER_AUTH_URL` from `.dev.vars` (5190), not the production origin.

**Parent PIN** (optional, `parent_settings.pin_hash`):
- It's a speed bump for kids, not a security boundary. Only `POST /api/parent/verify-pin` checks it; the parent APIs don't.
- The unlock lives in sessionStorage (`jade.parent-unlocked`, `lib/parentLock.ts`) with the user id and the time of the last tap or key press.
- It locks again when the parent area unmounts (going to Who’s playing?), on sign-out (`forgetDevice`), in a new tab, and after `pinRelockMinutes` idle. The parent picks 1, 5, 15 or 30 minutes (default 5) in Settings.
- The gate fails closed: nothing shows until `/api/parent` answers, and if it can't be read the gate asks for the PIN.
- It can never strand a family: "Forgot the PIN?" takes the account password (`POST /api/parent/verify-password`) and lands on Settings (`?newPin=true`) to choose a new one, and the gate has its own Sign out. Setting a PIN asks for it twice.

**This week (parent lists):**
- `word_lists.archived_at` marks a past list; `list_children` says which kids a list is for, and only those kids see it (no rows: nobody yet). A new list with no `childIds` goes to the only kid in a one-kid family, else to nobody until the parent picks (the editor won't save without a pick); a family's first kid takes lists made before any kid existed; later kids start with none. Migration 0011 gave every old "everyone" list to the kids the family had then. `PATCH /api/lists/:id` takes `archived` and `childIds`; only the parent's own kids are ever attached.
- `GET /api/lists` returns `archived`, `childIds` and `perChild` (each kid's last play and mastered count). The kids' Spelling screen filters with `listIsFor` (`lib/api.ts`), treating summaries cached before lists had `childIds` at all as current and for everyone.
- Archiving never touches Review: review is per child from `word_progress`, not per list.

**Players (`children.role`):**
- A player is a `kid` (the default) or a `parent` playing as themselves. Both are rows in `children`, so rounds, stars and games work the same. The Players page (`/parent/kids`) groups them, and `GET /api/children` lists kids first. In the web app, ask `isParent` (`lib/api.ts`).
- A parent's games are always open and free: `playRow` answers that whatever `child_play` holds, so the kid settings come back if they're switched back (`keepWhatsUsed` runs then).
- Defaults never pick a parent: an only kid still gets new lists, and the first kid takes waiting lists. Counts and grades on the overview are the kids'.
- It isn't a permission. A parent player gets nothing past the PIN.

**Learn and Play (`core/src/play.ts`, `routes/play.ts`, `lib/play.ts`):**
- Games pay **tickets**: 10 per Sky City find (first time only), and a game's go through `POST …/play/earn {key, tickets}` (once per key, e.g. `gobble:<seed>`, at most 30; nothing while Free). Wallets live on `child_stats`: `tickets_earned`/`tickets_spent`; `total_stars` is lifetime (badges read it, never goes down) and `stars_spent` is what games took.
- Per kid, `child_play` (no row = defaults: tickets, not linked, open): `free`; `stars` (stars can pay too); `practice_first` + `goal` (`round` = a finished round with ≥5 answers, `stars5`, `stars10`, `stars20`, on the family `day`, tallied in `daily_practice` by `recordAttempts` and finish); `time_costs` (5 stars buy 10 minutes, `minutes_bought`/`seconds_used`). Parents set it in Players → Learn and Play (`PUT …/play`), and can turn off both limits together. A parent can also grant 10 minutes through `POST …/play/time/gift` while metered; the server compares the previous lifetime minute total, so a retried tap never pays twice.
- Turning Free off runs `keepWhatsUsed`: anything worn, in a saved look or placed at home becomes an unlock (cost 0).
- `GET …/play?day=` returns settings, wallet, today, time and `shut`/`outOfTime`/`open` (in `jade-data` with `ignoreSearch`). `games/route.tsx` sends a closed kid from any game back to the home (through `games/`, which redirects) (a speed bump, like the PIN) and runs `usePlayClock`: seconds count only while a game screen is visible, kept in `jade.playtime.{childId}`, sent every 30s/on hide to `POST …/play/time/used` (only ever moves forward, capped at what was bought). GameScreen shows minutes left (never seconds); at zero `TimeUp` covers the screen, unless a game passes `goInProgress` (it finishes the go first).
- Existing kids were migrated linked (`stars` on), so nothing they owned or saved for changed; new kids start unlinked.
- **Daily quests** (`core/src/quests.ts`, `lib/quests.ts`, `components/play/QuestBoard.tsx`): three a day, in the home's Quests sheet, one from each of three games, seeded by kid and day (`questsFor`). They're play only: nothing about spelling or math. Games report `questEvent` (Havoc Lab as chaos is scored, Gobble and Jelly at the end of a go, a town place on arrival, the studio on each try-on, Campfire Woods as each thing is done, Phoenix DJ Party at the end of a set); progress lives on the device in `jade.quests.{childId}` and starts over each day. Collecting pays through `earnTickets` with key `quest:<day>-<id>`, so the server pays it once. A quest finished while Free is marked `unpaid` (just Done) and never pays, even after Free is turned off, as a go played on Free never does (#27).

**Games:** each has its own notes. Before changing one, read [docs/games/README.md](docs/games/README.md) (game screens, menus, records, levels, finishes) and the game's own file, and keep them up to date.

| Game | Route under `/play/$childId/games/` | Notes |
|---|---|---|
| Paperbloom | `bloom` | [bloom.md](docs/games/bloom.md) |
| Ridgeline | `ridge` | [ridge.md](docs/games/ridge.md) |
| Pulse Foundry | `pulse` | [pulse.md](docs/games/pulse.md) |
| Piano Drift | `piano` | [piano.md](docs/games/piano.md) |
| Lumen Bay | `lumen` | [lumen.md](docs/games/lumen.md) |
| Havoc Lab | `havoc` | [havoc.md](docs/games/havoc.md) |
| Squishy Studio | `squishy` | [squishy.md](docs/games/squishy.md) |
| Dress-up studio and Sky City (`roxy` in code) | `roxy`, `roxy/home`, `roxy/town`, `roxy/place/$placeId` | [roxy.md](docs/games/roxy.md) |
| Gobble Town | `gobble` | [gobble.md](docs/games/gobble.md) |
| Jelly Blocks | `jelly` | [jelly.md](docs/games/jelly.md) |
| Campfire Woods, with linked friends | `woods` | [woods.md](docs/games/woods.md) |
| Phoenix DJ Party | `phoenix` | [phoenix.md](docs/games/phoenix.md) |

**Admin (Better Auth admin plugin):**
- Endpoints live under `/api/auth/admin/*` (list, ban, set role, impersonate); the client has `adminClient()` on `authClient.admin`.
- Promote a parent in D1: `update user set role = 'admin' where email = '…'`. The session cookie cache holds the old role for up to 5 minutes, so sign in again.
- A banned parent can't sign in and their sessions are revoked. Impersonation sessions last 1 hour (`session.impersonated_by`).
- The UI is `parent/admin.tsx` (an Admin key in the parent nav, only for `role = "admin"`): find a family, ban or lift a ban, "Sign in as". `_authed` puts `impersonating` in the route context; while it's true a bar offers "Back to my account" (not on play screens) and the PIN gate stays open.
- Switching accounts (`lib/admin.ts`) refuses while practice is still queued, then forgets the device and reloads, so one family's data never shows under the other.

**Day and Night (`lib/theme.ts`):**
- `parent_settings.appearance` is `auto`, `day` or `night` (Settings → Day and Night). Auto follows the device's `prefers-color-scheme`, live.
- It's applied as `data-theme` on `<html>`. `index.css` holds Night as the default tokens and Day under `:root[data-theme="day"]`; shadows and recesses are `--tone-*` tokens so both themes own them.
- The choice is copied to localStorage (`jade.appearance`) so an inline script in `index.html` lights the page before first paint and offline. `_authed` reads `/api/parent` on every signed-in screen and applies the account's choice.
- `<meta name="theme-color">` follows the theme; the PWA manifest colours stay at Night's page.
- Games aren't themed: their scenes are always daylit (`useNight()` is false, `--scene-*` is the day sky), and only the UI round them follows Day and Night. Campfire Woods has its own clock's night, which isn't the theme. While its sky is dark, `sceneDark` gives the words printed on the scene Night's ink.

**SRS and streaks:**
- SRS is driven by first-try correctness. A new word spelled right starts in box 2, due tomorrow; a miss goes to box 1, due now.
- Learn mode never moves boxes.
- Streaks use the family's local day, sent by the client as `day` (`YYYY-MM-DD`).

## Code style

- Biome: tabs, 140 columns, double quotes. Imports carry `.ts`/`.tsx` extensions (`allowImportingTsExtensions`).
- Shared versions live in the `pnpm-workspace.yaml` catalog; packages use `"catalog:"`.
- Web imports use `#/…` (package `imports` field) for `apps/web/src`.
- A child's settings PATCH changes only the settings sent (`childSettingsPatchSchema`): zod's `.partial()` alone still fills in defaults, which would reset the rest.
- D1 limits a statement to 100 bound parameters, so chunk multi-row inserts. See `insertWordsStatements` (5 cols × 15 rows) and the attempt insert (10 cols × 9 rows).
- Never name endpoints with a trailing "z" (`/health`, not `/healthz`).

## Design

Read `PRODUCT.md` (product truth) and `DESIGN.md` (the visual system) before any UI work. The world is a **wall of games** on a plain shell (Night charcoal, Day pale grey, the `page-*` tokens): `.wall`, `.learn` and `.game-tile` in `packages/ui/src/styles/index.css`, `components/home/` in the web app. A tile is a glossy toy-style picture (`public/tiles/{id}.webp` at 1024 and `{id}-512.webp`) with the game's 3D lettering over it (`{id}-logo.webp`, transparent). Roxy's two tiles set the name as live text (`LiveLogo`), since kids rename her, and the first draws their own character. A new game needs all three files, its prompts in `components/home/tiles-prompts.tsv`, and an id in `GAME_IDS`. The Pixel Drop wordmark uses `public/jades-world.webp` in `Brand`. Regenerate the robot J app icon and launch screens with `scripts/icons.sh` and `scripts/splash.mjs`. Brand red (`--color-brand`) owns counts and progress; one select blue (`--color-select`) owns the ring on whatever is under the pointer or the keyboard. Never name an outside site or console the home was modelled on. Earned things (badges, foil chips, `.slot`) keep their sticker materials.
- **Maple tiles only in rounds:** wood is for letters and digits a kid handles in a round (answer rows, tile bank, keypad, bee-question rack, results). Everywhere else is the shell and vinyl: kids (`KidTile`, a round `.kid-sticker`), words in lists (`WordRack`, a `.word-sticker` label) and small discs (`.vinyl-disc`).

**Colour laws** hold everywhere and never mean anything else:
- marigold = right
- coral = wrong letter
- sky = missing letter
- stone = extra letter

**Rules:**
- Feedback colour goes on tile edges and corner marks. Letter ink stays dark.
- No emoji as icons; use lucide.
- Kids are identified by their initial on a round vinyl sticker plus a chosen number on a foil chip (`KidTile`).
- **Coed:** copy never assumes the kid's gender. Say "your kid", "they" or the kid's name, never "she" or "he" for the player, in the UI, docs and code comments alike. The dress-up character is Jade until the kid renames them (`roxy` in code); say the name or "your character".

**iPad and iPhone:**
- The round screen sizes itself to `--vvh` (`useVisualViewport`) so the answer row stays above the on-screen keyboard. `compact` (keyboard up, or under 480px tall: a phone on its side) tightens both rounds.
- Audio is unlocked on the first tap (`speaker.unlock()`) through one shared `<audio>` element.
- The typing input disables autocorrect and spellcheck, which would otherwise give answers away.
- **Safe areas:** the installed app draws under the notch and home bar (`viewport-fit=cover`, `black-translucent`). Pages pad with `p-safe-*`, `px-safe-*`, `py-safe-*`, `pt-safe-*`, `pb-safe-*` (`packages/ui/src/styles/index.css`): the larger of that spacing step and the inset, so `py-safe-6` replaces `py-6`, and `md:px-safe-10` replaces `md:px-10` (an iPhone on its side is wider than `md`). Insets are read through `--safe-*`, never `env()` directly, so e2e can fake a notch.
- `short:` is a phone on its side (landscape, ≤32rem tall, under `lg`): `GameScreen`'s panel moves beside the scene.
- Hand-written `:hover` rules sit in `@media (hover: hover)` (a tap leaves `:hover` stuck on iOS); keys, tiles and stickers have `touch-action: manipulation` (no double-tap zoom) and no long-press callout. Inputs stay ≥16px or iOS zooms in.
- `useWakeLock` keeps the screen on during a round and on game screens. `useCoarsePointer` (`lib/hooks.ts`) is the live touch-screen check.
- iOS never offers to install: parents on iPhone or iPad Safari get `InstallHint` in the parent area (`lib/install.ts`; dismissed for good in `jade.install-dismissed`). Launch screens are `public/splash/` from `scripts/splash.mjs`, linked in `index.html` and kept out of the precache.

## Testing notes

- **API tests:**
  - They call `api.request(path, init, { ...env, AI: fakeAi(...) }, ctx)` directly, which lets each test stub Workers AI.
  - `vi.spyOn(globalThis, "fetch")` stubs the dictionary API.
  - Migrations come from `packages/db/migrations` via `readD1Migrations`.
- **Compatibility date:** pinned to 2026-08-22, the newest the @cloudflare/vitest-plugin workerd supports. Keep `cloudflare.config.ts` and `wrangler.test.jsonc` (the API tests still use a Wrangler config) in step.
- **e2e:**
  - Stubs `/api/tts` with silent WAV and records only `<audio>` loads.
  - Prefetches of the next word are `fetch` requests and must not count as "spoken".
  - WebKit reports `<audio>` loads as resource type `other`, not `media`.

## Deploy

Production: **https://jadesworld.app** (Worker `jade`, custom domain). It was first deployed 2026-09-28 as `jade-learning` at jade.bauman.workers.dev and renamed to `jade` the same day, with D1 `jade-learning`, R2 `jade-learning-audio` and the `BETTER_AUTH_SECRET` secret set. On 2026-10-01 the app became **Jade's World** on jadesworld.app; workers.dev is off and `www.jadesworld.app` 301s to the apex through a zone Redirect Rule (the asset layer answers before the Worker, so the redirect can't live in code).

**Deploy to production only through GitHub Actions from the current tip of `main`.** Merge the PR first. Confirm that the workflow runs on `refs/heads/main` and that the release commit matches GitHub’s current `main` SHA. Build and publish that commit in the workflow, including any required production migrations.

The workflow is `.github/workflows/deploy.yml`, started by hand: Actions → Deploy → Run workflow, or `gh workflow run deploy.yml --ref main`. It stops unless the run is for the tip of `main` and CI passed on that commit (`.github/scripts/releasable.sh`), then builds, keeps the build's files in R2, applies D1 migrations, deploys, and checks that every built file is live (`check-live.mjs`). Migrations run before the new code, so each has to work with the code that's already live. Its Cloudflare token and account id are secrets on the `production` environment.

Never deploy from a local checkout (including local `main`), a feature branch, a PR ref or a tag. Do not bypass GitHub with a direct Cloudflare CLI, API or dashboard deployment. If the workflow is missing, unavailable or fails, stop and report the blocker. Local builds and previews are fine.

- `BETTER_AUTH_URL` is the production origin only in a production build (`mode === "production"` in `cloudflare.config.ts`). Dev and preview take it from `BETTER_AUTH_URL=http://localhost:5190` in `apps/web/.dev.vars`, so keep that line or local sign-in breaks.
- Only secrets declared with `bindings.secret()` in `cloudflare.config.ts` are read from `.dev.vars`, so declare a new one there. One declared for production must be set on the Worker or the deploy fails.
- `BETTER_AUTH_URL` must match `domains` in `cloudflare.config.ts`, because Better Auth checks the request origin against it. Change both together.

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
