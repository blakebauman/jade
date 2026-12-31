# Lumen Bay

A city-builder. Play from the wall at `/play/$childId/games/lumen`, or run `pnpm --filter @jade/lumen dev` on port 5197. Both use the same component from `apps/lumen`. Test the standalone game with `pnpm --filter @jade/lumen test:e2e` and the wall with `JADE_LOCAL_ONLY=1 pnpm test:e2e lumen.spec.ts`.

Paint homes, shops and works beside a road, give them power, and people move in. They pay tax. Growth brings smoke, traffic, fires and power cuts, which parks, services, skyways and drones answer. Each of five ranks lights a ring of the Aurora Spire and opens new things to build. A city that spends 45 days out of money is lost, and can go back to its last rank.

## How it's put together (`apps/lumen/src`)

| Part | Holds |
|---|---|
| `sim/` | The city itself: plain data, a seeded random, no DOM and no three.js. `data.ts` has every balance number, `city.ts` the shape of a city and its save, `plan.ts` what a drag would build and cost, `rules.ts` a step of time, `bot.ts` a builder that plays by itself for tests |
| `view/` | Reads a city and draws it. Never changes it |
| `game.ts` | The controller: fixed steps, tools, undo, saves, reports to the host |
| `input.ts`, `pad.ts` | Mouse, keys and touch, and a gamepad |
| `LumenBay.tsx`, `lumen.css` | The screen over the city |
| `MiniMap.tsx` | The little map. It turns with the view, so up is always straight ahead |
| `cues.ts` | Every sound's name, loudness, shortest gap and buzz, and which city event plays it |
| `sound.ts` | Plays them: effects, city sounds and music, each with its own volume |

- Time runs in fixed steps: 8 a day, and a day is a second at normal speed. The result is the same at any frame rate.
- A building needs a road within two tiles that reaches the highway, and power along it. Demand decides whether it fills. Land value, a school and (for tall ones) a healing centre decide how high it grows. `VALUE_FOR` and `rules.ts` have the numbers.
- Undo restores the last 40 builds, money and land included.
- The advice line (`advice.ts`) names one thing to do next, and tapping it picks the tool. It is also how a new player learns: there's no tutorial.

## Controls

| | Mouse and keys | Fingers | Gamepad |
|---|---|---|---|
| Build | Drag | One finger | A, in the middle of the screen |
| Move | Drag with Look, W A S D, or the little map | One finger with Look (a flick glides), or two | Left stick |
| Turn, zoom | Right-drag or Q E, wheel or + − | Twist, pinch | Right stick |
| Come closer | Double click | Double tap | |
| What's this? | Rest the mouse on it, or click with Look | Tap with Look, or hold still on a building with most tools | A with Look |
| Pick a tool | 1 to 7, X clears | The keys | L1, R1 |
| Undo, turn a building | Z, R | The keys | X, Y |
| Fly to what's picked, or the spire | F or Home | The compass | |
| Photo | C | The camera | Back |
| Everything else | L maps, M little map, Space, comma and full stop for speed, ? for this list, Escape | | Start for the menu, B backs out |

A finger held still goes on building on open ground, on a street with Roads in hand, on an empty lot with a zone in hand, and anywhere with Skyway or Clear. Photo puts the controls away, sets any time of day and saves a PNG on the device.

## Sound hooks

- `sound.play(cue, { at })` places a sound in the city. `reach` in `cues.ts` works out its loudness and side from where the camera is.
- `sound.on(hook)` hears about every cue as it plays, muted or not: `{ cue, at, loud, pan }`. A host gets the same through `<LumenBay onSound>`.
- To add one: a line in `CUES`, a prompt in `scripts/audio.tsv`, and a file of the same name in `src/assets/audio`. A test fails if the file is missing.
- The view tells the game about things the city doesn't know (`onSight`): a passing train, a new great building, a firework.
- Phones that can (not iPhones) buzz for what the player builds. Menu → Sound turns it off.

## In Jade's World

- `games/lumen.tsx` gives it `storageKey` `jade.lumen.v1.{childId}`, the shared sound switch and `onReport`. Saves stay on the device: the city, three slots (`.slot.n`), the last rank (`.mark`) and the view (`.view`). Volumes and picture settings (`lumen.settings.v1`) are shared by everyone on the device.
- Each ring pays 5 tickets times its number, once per city (`lumen:<city>-<ring>`), and nothing while Free.
- Records are `lumen.people` (biggest city), `lumen.rings` (most rings in one city), `lumen.fires` and `lumen.time`. Rings give 60 level points each and fires 5.
- `hosted` moves the status and advice below the page's own keys, and leaves out the game's logo and sound key.

## Drawing

Everything is instanced and rebuilt from what the camera can see. Towers near the camera use the full shape and the rest a light one. Generated buildings have a far version too.

Four full, busy plots of one kind can stand as one great building (`blocks.ts`). Which four never changes for a given bay (`packing`), and one stays up while people come and go. It's only how they're drawn: the rules and saves still see four plots, and the panel adds them up.

Trains run along the roads from each maglev station to the nearest one before it, and the first out to the highway (`life.ts`). People walk the pavements when the camera is close. Neither is part of the rules.

Glow, windows, map colours and the shading between towers live in one shader (`paint.ts`). So do flat roofs (sheets, stains, skylights that light up, grilles) and the works' ribbed metal walls, which cost no triangles. A building's flat top becomes a roof by itself (`lid` in `kit.ts`); parapets, fans and open chimneys are real shapes, on the near version only.

Menu → Picture picks the quality:

| Mode | Pixels, at most | Notes |
|---|---|---|
| Auto | 3.7 million | High, or Performance on a small touch screen |
| Performance | 1.8 million | No bloom, fewer cars, only near things throw shadows |
| High | 5 million | Bloom, 480 cars |
| Ultra | 8.3 million | More full shapes, 700 cars |

Auto lowers the scene's resolution when frames run late, and puts it back if that didn't help (a phone saving its battery holds every page to 30 frames). The controls stay sharp in every mode.

Without a graphics chip (a test runner, or a browser that's given up on its own), Auto draws the lightest city: 0.3 million pixels, no shadows, glow or smoothing, and fewer cars. `softwareGl` in `quality.ts` spots it by the renderer's name. Picking another quality still works, but it will be slow.

The city deliberately draws more triangles than the usual budget: about 2.2 million on Ultra and 0.8 million on a phone on its side. They're small, instanced, and take under 280 draw calls. If a real phone struggles, `near` and `trees` in `quality.ts` are the first things to lower.

## Checking it

`?qa` on the standalone page adds `window.lumen`: ready-made cities (`state("early" | "dense" | "night" | "crisis" | "lens" | "bay" | "broke" | …)`), `run(days)` and `frames()`. `node scripts/measure.mjs` times a big city at eight screen sizes. `node scripts/soak.mjs` plays the production preview for ten minutes and lists every browser complaint.

## Where the art and sound came from

- **Models** (`src/assets/models`): Tripo, from concept pictures made with Gemini and kept in `apps/lumen/art`. `scripts/models.sh` makes them and `scripts/models.mjs` shrinks them. The Spire, fusion ring, drone hub, campus, healing centre, maglev station and biofuel plant are models. Everything else is built in code (`buildings.ts`).
- **Sound** (`src/assets/audio`): ElevenLabs, from the prompts in `scripts/audio.tsv`.
- **Logo and tile**: Gemini, from `art/logo.txt` and `art/tile.txt`.
