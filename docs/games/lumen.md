# Lumen Bay

A city-builder. Play from the wall at `/play/$childId/games/lumen`, or run `pnpm --filter @jade/lumen dev` on port 5197. Both use the same component from `apps/lumen`. Test the standalone game with `pnpm --filter @jade/lumen test:e2e` and the wall with `JADE_LOCAL_ONLY=1 pnpm test:e2e lumen.spec.ts`.

Paint homes, shops and works beside a road, give them power, and people move in. They pay tax. Growth brings smoke, traffic, fires and power cuts, which parks, services, skyways and drones answer. Each of five ranks lights a ring of the Aurora Spire and opens new things to build. A city that spends 45 days out of money is lost, and can go back to its last rank.

## How it's put together (`apps/lumen/src`)

| Part | Holds |
|---|---|
| `sim/` | The city itself: plain data, a seeded random, no DOM and no three.js. `data.ts` has every balance number, `city.ts` the shape of a city and its save, `plan.ts` what a drag would build and cost, `rules.ts` a step of time, `bot.ts` a builder that plays by itself for tests |
| `view/` | Reads a city and draws it. Never changes it |
| `game.ts` | The controller: fixed steps, tools, undo, saves, reports to the host |
| `input.ts` | Mouse, keys and touch |
| `LumenBay.tsx`, `lumen.css` | The screen over the city |
| `sound.ts` | Effects, city sounds and music, each with its own volume |

- Time runs in fixed steps: 8 a day, and a day is a second at normal speed. The result is the same at any frame rate.
- A building needs a road within two tiles that reaches the highway, and power along it. Demand decides whether it fills. Land value, a school and (for tall ones) a healing centre decide how high it grows. `VALUE_FOR` and `rules.ts` have the numbers.
- Undo restores the last 40 builds, money and land included.
- The advice line (`advice.ts`) names one thing to do next, and tapping it picks the tool. It is also how a new player learns: there's no tutorial.

## In Jade's World

- `games/lumen.tsx` gives it `storageKey` `jade.lumen.v1.{childId}`, the shared sound switch and `onReport`. Saves stay on the device: the city, three slots (`.slot.n`), the last rank (`.mark`) and the view (`.view`). Volumes and picture settings (`lumen.settings.v1`) are shared by everyone on the device.
- Each ring pays 5 tickets times its number, once per city (`lumen:<city>-<ring>`), and nothing while Free.
- Records are `lumen.people` (biggest city), `lumen.rings` (most rings in one city), `lumen.fires` and `lumen.time`. Rings give 60 level points each and fires 5.
- `hosted` moves the status and advice below the page's own keys, and leaves out the game's logo and sound key.

## Drawing

Everything is instanced and rebuilt from what the camera can see. Towers near the camera use the full shape and the rest a light one. Generated buildings have a far version too. Glow, windows, map colours and the shading between towers live in one shader (`paint.ts`).

Menu → Picture picks the quality:

| Mode | Pixels, at most | Notes |
|---|---|---|
| Auto | 3.7 million | High, or Performance on a small touch screen |
| Performance | 1.8 million | No bloom, fewer cars, only near things throw shadows |
| High | 5 million | Bloom, 480 cars |
| Ultra | 8.3 million | More full shapes, 700 cars |

Auto lowers the scene's resolution when frames run late, and puts it back if that didn't help (a phone saving its battery holds every page to 30 frames). The controls stay sharp in every mode.

Without a graphics chip (a test runner, or a browser that's given up on its own), Auto draws the lightest city: 0.3 million pixels, no shadows, glow or smoothing, and fewer cars. `softwareGl` in `quality.ts` spots it by the renderer's name. Picking another quality still works, but it will be slow.

The city deliberately draws more triangles than the usual budget: about 2 million on Ultra and 0.7 million on a phone on its side. They're small, instanced, and take under 250 draw calls. If a real phone struggles, `near` and `trees` in `quality.ts` are the first things to lower.

## Checking it

`?qa` on the standalone page adds `window.lumen`: ready-made cities (`state("early" | "dense" | "night" | "crisis" | "lens" | "broke" | …)`), `run(days)` and `frames()`. `node scripts/measure.mjs` times a big city at eight screen sizes. `node scripts/soak.mjs` plays the production preview for ten minutes and lists every browser complaint.

## Where the art and sound came from

- **Models** (`src/assets/models`): Tripo, from concept pictures made with Gemini and kept in `apps/lumen/art`. `scripts/models.sh` makes them and `scripts/models.mjs` shrinks them. The Spire, fusion ring, drone hub, campus, healing centre, maglev station and biofuel plant are models. Everything else is built in code (`buildings.ts`).
- **Sound** (`src/assets/audio`): ElevenLabs, from the prompts in `scripts/audio.tsv`.
- **Logo and tile**: Gemini, from `art/logo.txt` and `art/tile.txt`.
