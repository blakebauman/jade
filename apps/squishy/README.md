# Squishy Studio

Open Jade’s World, choose a child, then select Games → Squishy Studio. The game uses the shared play clock and parental settings. Each child’s current batch or finished squishy is saved locally on this device. Make another and Start over begin a fresh batch. Undo can bring the previous one back.

The independent preview runs the same engine without profiles or play limits. From the repository root, run `pnpm --filter @jade/squishy dev` and visit http://localhost:5190. If that port is occupied, use `pnpm --filter @jade/squishy exec vite --port 5194`.

Hold the bottle or action button to pour and activate. Drag across the bowl to mix. Preview a colour, glitter finish and topping, pressing Next to keep each choice. Rub or tap the dough to knead. Press the finished squishy or pull it in any direction and release. Make another starts a new batch. The reset arrow asks before clearing the current batch.

After kneading, open Skin, Clothes, Hats, Glasses, Arms or Legs. Pick an item and press Back to keep dressing. The squishy follows your pointer and turns as you stretch it. Rub back and forth in short strokes or press T in Jade’s World (P in the standalone game) to pet it and raise its Fun meter. A long drag stretches it. Dance starts a looping track and a bouncing routine. Stop dance ends both.

Feed and Wash finish automatically. Choose Sleep to rest, then Wake up. Choose Play and tap the moving ball three times. The four bars change during play and stay put while you’re away.

Use Undo or Ctrl/Cmd+Z for up to 32 changes, including outfit choices and starting over. Jade’s World keeps that history separately for each child on the device.

Space also operates the pouring, stirring and kneading tools. Tab and Enter select options. Sound starts after interaction and can be muted. The game uses WebGL 2 and local assets. No account or network service is required after loading.

## Verification

Run `pnpm --filter @jade/squishy test:e2e` with Playwright Chromium installed. This builds the game, opens a temporary production preview, exercises pointer and touch controls, checks responsive layouts and writes screenshots to the app's artifacts directory. The production output in `apps/squishy/dist` expects hosting at the site root.
