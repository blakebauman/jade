# Havoc Lab

See [README.md](README.md) for what every game shares.

**Havoc Lab** opens at `/play/$childId/games/havoc`. The route owns GameScreen and imports `@jade/lab` on demand. The shared engine in `apps/lab/src/mount.ts` uses a shadow root for its tools, Three.js for graphics and Rapier 2D for simulation. Local scores use `jade.havoc.best.{childId}` and paused builds use `jade.havoc.build.{childId}`. `apps/lab/README.md` describes the independent preview and tests.
- The workshop opens immediately. A first-build hint disappears on interaction. The score shows the current build’s chaos and combo. The bar underneath tracks daily progress across builds toward the next ticket goal, hidden during Free play or after the final goal.
- It never ends, so it pays tickets at a few chaos-point goals a day (`HAVOC_GOALS` in `core/src/havoc.ts`), once each under `havoc:<day>-<points>`. Points add up across builds in `jade.havoc.today.{childId}` (`lib/havoc.ts`), and goals passed while Free never pay. A restored build's old score isn't counted again.
- Its Menu key opens the shared pause menu and `hold`s the chamber; the lab's own pause (Space) is its build mode.

## Characters and platforms

- Rapier steps at 90 Hz. In `apps/lab/src/combat.ts`, Windigo checks for ground support and advances its walk by distance. The wind-up lasts 0.26 seconds, contact is at 0.36 and recovery ends at 0.68. The next swing can start 1.2 seconds after the first. Contact checks who is still in front and in reach. The hand in `windigo.ts` carries the gear. Six articulated cutouts share the original matte portrait and one rigid body.
- A knockout suspends the actor’s decisions and a bot’s joint motors. The torso owns the bot’s timer, even for a hit or grab on another limb. Five seconds of simulation or a grab wakes them. Windigo can tumble but never gets the timer.
- The local key `jade.havoc.build.{childId}.floor` stores the selected ground independently of blueprints. A Floor is a fixed 3 × 0.5 collider. Its finish follows the piece through Copy, Turn and saves. Version 1 saves carry finishes in floor order and action timers on actors. Missing fields default to the deck and inactive timers.
- Run `pnpm --filter @jade/lab test:e2e` for the standalone suite. `combat.mjs` steps the standalone preview with `?inspect`. `floors.mjs` uses touch and local storage. Set `LAB_FLOOR_SHOTS=1` for five viewport captures per style.

![Windigo approaching Brick, raising the Ice sword, swiping and recovering as dizzy stars appear](havoc/swipe.webp)

![Two wood pieces and an ice piece make a platform. The chamber finishes are Deck, Wood, Grass, Ice and Tile.](havoc/floors.webp)
