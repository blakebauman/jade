# Games

How the games work, for anyone changing one. Paths are short: `components/`, `lib/` and `e2e/` are under `apps/web/` (`src/` for the first two), and `core/` is `packages/core/`. Tickets, play time and daily quests are under Learn and Play in [AGENTS.md](../../AGENTS.md).

When the timer runs out, the game’s artwork and a single Back to Play link replace the controls. The shelf’s More play time sheet shows minutes left and spendable stars. It offers 10 minutes for 5 stars or a shortcut to an interrupted round, Spelling when work is ready, or Math. Unused minutes carry over.

| Game | Route under `/play/$childId/games/` | Notes |
|---|---|---|
| Paperbloom | `bloom` | [bloom.md](bloom.md) |
| Ridgeline | `ridge` | [ridge.md](ridge.md) |
| Pulse Foundry | `pulse` | [pulse.md](pulse.md) |
| Piano Drift | `piano` | [piano.md](piano.md) |
| Lumen Bay | `lumen` | [lumen.md](lumen.md) |
| Havoc Lab | `havoc` | [havoc.md](havoc.md) |
| Squishy Studio | `squishy` | [squishy.md](squishy.md) |
| Dress-up studio and Sky City (`roxy` in code) | `roxy`, `roxy/home`, `roxy/town`, `roxy/place/$placeId` | [roxy.md](roxy.md) |
| Gobble Town | `gobble` | [gobble.md](gobble.md) |
| Jelly Blocks | `jelly` | [jelly.md](jelly.md) |
| Campfire Woods, with linked friends | `woods` | [woods.md](woods.md) |
| Phoenix DJ Party | `phoenix` | [phoenix.md](phoenix.md) |

## Game screens

Use `components/play/GameIntro.tsx` for an opening prompt with a Start key. Jelly Blocks and Phoenix DJ Party share its `GamePace` selector. The shared styles and the game-specific meters live in `components/play/game-hud.css`. Keep the scene mounted behind the prompt and let each game own its start, retry and pause logic.

- **Games are built with three.js** (`three` + `@react-three/fiber`; Havoc Lab, Squishy Studio, Paperbloom, Piano Drift and Lumen Bay use `three` alone), loaded only on game screens (`lazy()`) and the Code round's board, never on Spelling, Math, the Code picker or parent screens.
- Game screens use `GameScreen.tsx`. The scene is the screen and the chrome floats small in its corners on `.glass` (DESIGN.md "Game screens"):
  - Top-left: a back `.orb` and the masthead: the game's logo (`logo={<GameLogo id="gobble" />}`, or `<GameLogo text="…" />` for live lettering in Roxy's world). `title` and `eyebrow` are strings a reader hears. `splash` makes the logo big until a go starts.
  - Top-right: `orbs`, then Full screen (Fullscreen API where it exists; iPhone Safari has none) and Show/Hide panel.
  - Bottom: keyboard `hints` (fine pointer, only when there's room), `prompt` and `actions` in the centre, and `status` on the right (under the title on a phone). `touch` controls get their own row on touch screens.
  - The panel is a floating glass sheet whose open state is remembered per screen (`panelKey`, `jade.roxy.panel.*`). Places start it closed (`panelOpen={false}`); `reveal` opens it when a hotspot is used.
  - The backdrop is `--scene-top`/`--scene-ground`: the day's sky in both themes. Games are always lit by day; Day and Night theme only the UI round them (the glass chrome). Words printed straight on the scene sit in `.scene-day`, which takes Day's tokens so they read at Night.

## Menus (`components/play/`)

- **Pause:** Pass the tile id as `game` to `PauseMenu` for the original logo. The menu is passed to `GameScreen` as `menu`: Carry on, Start again (asks first; the dropped go pays nothing), Sound, How to play, All games. The rest of the screen is `inert` under it; P or Escape carries on. Campfire Woods has no Start again, since its island is kept. Phoenix DJ Party pauses between songs too.
- **Results:** `GameResults` and `ResultsActions` for games with rounds: score, best, tickets, quests, and another game to try with its own tile and logo (`nextUp` in `lib/games.ts`: one with a quest still to do, else the one played longest ago). `GAMES` there has every game's name and route.
- **Loading:** one curtain over all the play routes (`Curtain` in `play/$childId.tsx`, state in `lib/curtain.ts`), with the game's tile art and logo. A pressed tile calls `raise(id, boxesOf(el))` and it grows from there; `GameLoading game=…` (a Suspense fallback) keeps it up, or raises it for a game opened by its address. It lifts once `GameScreen` has called `useArrive` and nothing is loading, after 0.7s at least and 20s at most. The logo sits below the picture in portrait and alongside it on wide screens. Three lime pixels bounce while waiting, without implying measured progress. From 48rem wide the picture stops at 3/4 of its file's own pixels (`artWidth` in `TileArt.tsx`; keep it true when a picture changes size) and melts into a blurred wash of itself, since filling the screen would stretch it soft. Reduced motion only fades. `e2e/loading.spec.ts`.
- **Records and trophies** (`core/src/trophies.ts`, `lib/records.ts`, `routes/records.ts`): what a kid has done in the games, as numbers that only go up (`RECORDS`: `sum` adds across devices, `best` takes the highest). Games call `played(childId, event, free)`, which counts quests and records together and returns what it finished; Campfire Woods records its island's own stats. Trophies are worked out from the numbers, never stored, so never raise a trophy's `need` (a kid would lose it). They count while games are Free and never pay tickets. Practice never feeds them.
  - The device keeps `jade.records.{childId}` (its own totals, everyone else's, and which trophies were seen) and sends its totals under a random `jade.device` id to `POST /api/children/:id/records`; `play_records` keeps the higher number per device, so a resend never counts twice. The server adds `town.finds` and `roxy.items` from its own tables. The account's bests are written back to each game's `jade.*.best.{childId}`.
  - The kid's page is `play/$childId/profile`, opened from their name on the home, with a red count for trophies not looked at yet. The favorite is the game with the most time on screen (`useGameTime`), after 2 minutes.
- **Level** (`core/src/level.ts`, `components/play/Level.tsx`): one level fed by every game. Its points (`levelPoints`) are worked out from the play records plus 100 a trophy, never stored, so it only goes up: only ever raise what something is worth. Time spent and practice give none. `record` and `played` return `level` (`was`, `now`, `points`), which `GameResults` fills and `newsOf` announces. New games add their numbers to `WORTH`.
  - `FRAMES` (a ring round the kid's sticker, `KidTile frame`) and `TITLES` open at set levels. The pick is `children.frame`/`title`, saved with `PATCH /api/children/:id`. The server takes any known id and doesn't check the level: nothing hangs on it. Frames show on the home, the kid's page and Who's playing?, never in a round.
- **Sound:** one setting for all games, `jade.games.muted` (`lib/gameSound.ts`). Each game's `sound.ts` follows it with `onMute`; `SoundOrb` is the corner key.
- `e2e/menus.spec.ts` runs the same checks on every game: add a new game to it.

## Finishes (`packages/gloss`, `@jade/gloss`)

Things shine only where the real thing would. Plastic, metal, glazed pots, glass, water, jelly, shoes and jewellery do; wood has a soft sheen; leaves, stone, soil, cloth and fur don't.

- A studio (a softbox up to the left, a strip light down the right) is drawn in the fragment shader and each surface reflects it by its normal: no picture to load, no extra pass, no extra draw call. It dims with the light falling on the surface, so nothing shines in the dark.
- Use `ToyMat` (`components/three/toy.tsx`; `ToyMaterial` outside JSX) wherever a game wants a lit material, never `meshToonMaterial`. `gloss` takes a `FINISH` (`wet`, `vinyl` the default, `skin`, `satin`, `matte`); `band` is hair's ring of shine. Natural paints (wood, leaves, stone, glass) bring their own finish (`paintGloss`, same file), and `<Gloss value={FINISH.matte}>` sets it for everything inside, such as a rug or a sofa. Change its shader with `.patch(key, fn)`, never by setting `onBeforeCompile`. Roxy and her pets are the exception: they use the surfaces in `roxy/three/surface.ts` (see [roxy.md](roxy.md)).
- `glossy(material, gloss)` adds it to a Lambert, Phong or Standard material (Havoc Lab, Squishy Studio, and only the water and glass in Campfire Woods). Call it after setting `onBeforeCompile` and `customProgramCacheKey`: it keeps both.
- Baked meshes keep each part's finish in a `finish` vertex attribute (`bakedMaterial()` in `roxy/world/batch.tsx`).
- Jelly Blocks draws with node materials, so it has its own: a clear coat, and a window's reflection in each cube's `emissiveNode`.
- Ground, walls and pictures are `matte`: a big flat glossy surface turns into one pale sheet.
