# Havoc Lab

See [README.md](README.md) for what every game shares.

**Havoc Lab** opens at `/play/$childId/games/havoc`. The route owns GameScreen and imports `@jade/lab` on demand. The shared engine in `apps/lab/src/mount.ts` uses a shadow root for its tools, Three.js for graphics and Rapier 2D for simulation. Local scores use `jade.havoc.best.{childId}` and paused builds use `jade.havoc.build.{childId}`. `apps/lab/README.md` describes the independent preview and tests.
- It never ends, so it pays tickets at a few chaos-point goals a day (`HAVOC_GOALS` in `core/src/havoc.ts`), once each under `havoc:<day>-<points>`. Points add up across builds in `jade.havoc.today.{childId}` (`lib/havoc.ts`), and goals passed while Free never pay. A restored build's old score isn't counted again.
- Its Menu key opens the shared pause menu and `hold`s the chamber; the lab's own pause (Space) is its build mode.
