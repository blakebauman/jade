# Pulse Foundry

Run `pnpm --filter @jade/pulse dev` from the repo and visit http://127.0.0.1:5196. The standalone save is separate from Jade profiles. No sign-in or remote audio service is needed.

Tap the pads or press D F J K as notes reach the white rail. Hold through long tails and strike paired notes together. Calibrate sound and picture and remap keys under Settings. One star advances the career. Tracks two and four open packs.

Free Play loops both decks over one bar. Change tempo or switch kits while the loop plays. If audio is interrupted, Resume continues from the saved position and Reset playhead returns to the beginning. Recording disarms on interruption. Record adds live taps, optionally snapped to sixteenths. Step sequencer lets you toggle twelve rows across a 16-step bar. Each page shows four, eight or sixteen steps to fit the screen. Quantized taps light up editable steps. Undo restores up to 32 edits per deck until you leave Free Play. The moving strip shows all sixteen steps. Clear affects the selected deck. Patterns, recorded hits, tempo and one custom kit persist locally.

Run `pnpm --filter @jade/pulse test:e2e` for production browser checks. For measurements, build and start the preview on 4196, then run `node scripts/measure.mjs` here. Standalone QA hooks use `?qa`.

Use `node scripts/measure.mjs --throttle` to run the final linked-note section with a 4× Chromium CPU slowdown. The timing reports and silent motion clip are written to artifacts/. This checks main-thread load on the host GPU. It cannot measure real phone audio latency.

With the production preview running, `node scripts/audit-decks.mjs` compares the sample positions scheduled by decks A and B through live tempo changes in Chromium and WebKit. It also verifies that the last bars match the final tempo and that the analyser detected sound. The reports in artifacts/loop-*.json measure mixer commands, excluding speaker and touchscreen latency.

To perform a beat, open Free Play, add some steps, then save it in My beats. Open My song, add bars and choose Play on pads. Saved songs have the same control. Scores from these challenges stay separate from career and profile rewards.
