# Squishy Studio

Mix, knead, dress and look after a squishy. The engine is `apps/squishy/src/mount.ts` (three.js in a shadow root), imported on demand by the route, which owns GameScreen, the pause menu and sound. The batch, its needs and undo history stay on the device (`jade.squishy.recipe.{childId}`). It reports `made`, `wears` and `care` as they happen (`Did`), which the route counts toward trophies; it has no daily quests and pays no tickets. In the app P pauses and T tickles; on its own (`pnpm --filter @jade/squishy dev`) P tickles.

The current recipe step is marked in the illustrated list. Pouring, stirring and kneading show progress under the instruction, including partial progress restored from the saved batch.

It opens at `/play/$childId/games/squishy`. See [README.md](README.md) for what every game shares.
