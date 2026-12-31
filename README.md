# Jade's World

A kids' games portal with spelling, math and coding practice built in, for 8–11 year olds on a laptop, an iPad or a phone. Live at https://jadesworld.app

A kid lands on a wall of games, with a **Learn** row below it: **Spelling**, **Math** and **Code**.

**Spelling** works like a real bee. A parent loads this week's school words: paste them, drop a CSV, snap a photo of the sheet, or start from a grade pack.

The speller then practices:
1. **Hear the word.** A natural voice speaks it (Deepgram Aura through Cloudflare Workers AI, cached).
2. **Ask about it,** the way you can at a real bee: definition, use it in a sentence, origin.
3. **Place the letters** tile by tile.
4. **See feedback on every letter:** right, wrong, missing, or extra.

Missed words come back in spaced review until they stick. Every round ends with a score, stars, and the words to practice.

**Modes:**
- **Bee:** hear it, spell it.
- **Tiles:** build it from letter tiles plus decoys.
- **Learn:** study syllables and meaning, then cover and spell.
- **Review:** due and missed words.

**Math** reads each problem aloud and takes answers on an on-screen keypad: times tables, mental math, fractions and decimals, and word problems. Levels (1–5 per skill) adjust on their own, every miss shows how to get the answer, and missed facts come back in the same spaced review.

**Code** has kids write real Python to steer Tuck the turtle round a garden, building programs from a toolbox or typing them.

**Play** is pure play, nothing about spelling, math or code:
- **[Paperbloom](docs/games/bloom.md)** turns coloring pages into pop-up pictures. Save them to a gallery on this device.
- **[Pulse Foundry](docs/games/pulse.md)** lets kids light a stage by keeping time, learn beats and record their own drum loops.
- **[Piano Drift](docs/games/piano.md)** lets kids play sixteen lessons and nine songs at their own pace or improvise in Free play.
- **[Lumen Bay](docs/games/lumen.md)** lets kids grow a city by the sea, keep it running and light up its great tower.
- **[Ridgeline](docs/games/ridge.md)** brings downhill bike racing to generated mountain trails. Ride through gates and land spins for points.
- **Havoc Lab:** a physics sandbox. Build machines, fling a robot and set off chain reactions.
- **Squishy Studio:** mix, knead, dress and look after a squishy.
- **Dress-up studio:** clothes, pets and holiday collections.
- **Sky City:** a dollhouse in the clouds with six places, where anything can be picked up, handed over, worn, eaten or mixed.
- **Gobble Town:** a hole in a toy town that swallows whatever fits and grows, against computer players.
- **Jelly Blocks:** falling blocks in a jar, made of wobbling jelly.
- **Campfire Woods:** a first-person block island per family. Dig, build and keep the campfire going through the night, live with family and linked friends.
- **Phoenix DJ Party:** a rooftop rhythm game. Hit notes on the beat, fill the dance floor and make the Phoenix rise.
- **Daily quests:** three a day, from three different games.

Games pay their own **tickets**, so stars stay a record of practice. A parent decides per kid how the two meet: games free, stars that pay in games too, games that open after today's practice, or play time that costs stars.

## Stack

- **App:** a React 19 SPA with TanStack Router and Query, Tailwind v4, and PWA (offline) support.
- **Server:** a Hono API on one Cloudflare Worker.
- **Cloudflare:** D1 (Drizzle), R2 (audio cache), Workers AI (speech, photo OCR, kid-friendly example sentences and Paperbloom Creator), and a Durable Object per family for Campfire Woods.
- **Games:** three.js, loaded only on game screens and the Code board. Most use React Three Fiber; Havoc Lab (with Rapier 2D physics) and Squishy Studio are plain three.js in their own workspaces, [apps/lab](apps/lab/README.md) and [apps/squishy](apps/squishy/README.md). [Paperbloom](apps/bloom/README.md) uses plain three.js for GPU painting and layered paper. [Piano Drift](apps/piano/README.md) uses three.js for the instrument and Web Audio for each note. Jelly Blocks runs on WebGPU, falling back to WebGL 2.
- **Auth:** Better Auth. Parents sign in; kids choose their tile.
- **Repo:** a pnpm + Turborepo monorepo modelled on memoturn.

## Getting started

```bash
pnpm install
cp apps/web/.dev.vars.example apps/web/.dev.vars   # set BETTER_AUTH_SECRET
pnpm --filter @jade/web exec cf auth login         # Workers AI runs remotely even in dev
pnpm dev                                           # http://localhost:5190
```

Workers AI calls share the authenticated `jadesworld` AI Gateway in dev and production. Pass [AI_OPTIONS](packages/api/src/lib/gateway.ts) as the third argument to every `AI.run`, including fallbacks. Gateway logging and caching are disabled. The app still caches speech in R2 and word information in D1. The gateway has a shared sliding limit of 600 requests per minute in addition to the app's per-parent limits. Tests use `fakeAi()`.

To run without a Cloudflare login, use `JADE_LOCAL_ONLY=1 pnpm dev`. Workers AI is then unreachable, so new words are read by the browser's own voice, and photo OCR and AI sentences don't work.

- `pnpm test` runs the unit and API tests.
- `pnpm test:e2e` runs the full flow on laptop, iPad and phone.
- `pnpm --filter @jade/lab test:e2e` and `pnpm --filter @jade/squishy test:e2e` test those two games on their own. CI doesn't run them.
- `pnpm --filter @jade/bloom test:e2e` tests Paperbloom on its own preview.
- `pnpm --filter @jade/piano test:e2e` tests Piano Drift on its own preview.
- See [AGENTS.md](AGENTS.md) for architecture and deploy steps, [docs/games](docs/games/README.md) for how each game works, [PRODUCT.md](PRODUCT.md) for the product, and [DESIGN.md](DESIGN.md) for the visual system.

## Word data credits

- Grade packs K–3 are the Dolch sight-word lists (public domain).
- Definitions come from [Free Dictionary API](https://dictionaryapi.dev/) and, if configured, the [Merriam-Webster Elementary Dictionary](https://dictionaryapi.com/). Merriam-Webster is free for non-commercial use.
