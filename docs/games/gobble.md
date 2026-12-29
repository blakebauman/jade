# Gobble Town

A hole in a toy town swallows whatever fits and grows, against computer players (no online play).

It opens at `/play/$childId/games/gobble`. See [README.md](README.md) for what every game shares.

- The start panel shows the round length, steering controls and personal best. During play the timer highlights the final ten seconds. On short screens the leaderboard keeps the top two and the player visible.
- The player is a hole in a toy town. Anything that fits (`fits`: narrower than 0.92 of the hole) and is mostly over it falls in, and the hole grows (`r = R0 + GROW·√size`). Too-big things lean toward the hole. A hole 1.2× bigger gobbles a smaller one (`EATS`), which comes back small 3s later, keeping its score, and is safe for 3s. A round is a 3s countdown and 2 minutes; the leaderboard is by score.
- **Rules** are pure and seeded in `components/gobble/`:
  - `town.ts`: an 84×84 board, 4×4 blocks of 16, roads 4 wide. Every placement checks for room, and the player's start is kept clear.
  - `kinds.ts`: 20 kinds, each with a footprint `r`, height, value, tint colours and milestones.
  - `sim.ts`: `newGame`, `step(g, dt, steer)`, bots in `think`/`decide`, and `autopilot` for tests.
  - `sim.test.ts` plays whole rounds. It checks that a good player reaches houses and wins most seeds, that the bots grow, and that more than 10% of the town still stands at 80s. Re-run it after tuning `R0`, `GROW`, the speed or the bot `skill`.
- **Drawing** (`GobbleScene.tsx`):
  - **Holes:** a stencil disc (renderOrder -10) marks each hole. The ground, board and blob shadows draw only where the stencil isn't 1, and the dark shaft (a BackSide cylinder) only where it is, so things visibly drop in.
  - **Shapes and instancing:** `props.ts` builds each kind in code as one vertex-coloured geometry, with a `tint` attribute for parts that take each copy's paint and a `glow` geometry lit at Night. They're drawn as one `InstancedMesh` per kind per quarter of the town, so off-screen quarters are culled. Eaten copies are swapped out and `count` lowered (`drop`), so late game draws little.
  - **No generated models:** dozens of trees and houses at 3–7.5k triangles each blew the phone budget.
  - **Budget:** active play is at most about 66 calls and 320k triangles.
  - **Stepping:** the scene steps the rules at 60Hz in `useFrame`, while `running`.
- **Screen** (`games/gobble.tsx`):
  - **Input:** WASD or the arrows (`useDrive`), or a floating drag stick anywhere on the scene. In-play messages sit in the scene overlay with `pointer-events-none`, so a thumb's drag isn't caught.
  - **Pause and sound:** P, Escape or hiding the tab pauses. Sound is recorded (ElevenLabs, `audio/*.mp3`, prompts in `audio/prompts.tsv`): gulps in four sizes by value (`gulpSize`), the milestone, a gobble either way, win/lose jingles and a 24s (12 bars at 120 BPM, cut on the bar lines from a Music API track, stereo) music loop under play (`setMusic`, faded while paused or over). Until a recording loads, or offline before it was ever heard, `sound.ts` synthesises it as before; the countdown pips are always synthesised. Muting is remembered (`jade.games.muted`).
  - **Best score and tickets:** the best score is kept on the device (`jade.gobble.best.{childId}`). Tickets are paid at the end (`earnTickets`, key `gobble:<seed>`).
  - **Test hooks:** dev builds expose `window.__THREE_GAME_TEST_HOOKS__` (`setSeed`, `setState` with `ready`, `active-play`, `late-game`, `gobbled`, `results`, `at-school`, `at-petshop`, and `setPausedForScreenshot`). `e2e/gobble.spec.ts` uses them to jump to the results.
