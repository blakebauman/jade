# Havoc Lab

Play Dr. Havoc from a remote science console. Grab the hanging robot to release it over a launch pad. Chain impacts and explosions within three simulation seconds to build a multiplier up to 12×. Jade’s World keeps a local best for each child.

## Continue a build

Each child has one autosave in this browser. Leaving the lab or hiding the page saves an edited chamber, including connected parts, motion, bomb timers, gravity, speed and score. Open the lab again to continue building while paused. Press play to resume the simulation. Reset clears the build and keeps the personal best. Clearing site data removes both. The standalone preview has its own save.

## Replay an experiment

Open the folder in the simulation toolbar and choose **Save blueprint**. Try a blast, then open the folder again and choose **Rebuild from blueprint**. The preview shows the saved layout. Rebuilding starts paused with zero points and keeps the personal best. Each child has one blueprint per browser. Reset leaves it intact. Replacing it requires confirmation.

## Run

Open Jade’s World with `pnpm dev`, choose a profile, then choose Games → Havoc Lab. The lab uses the shared play timer and access settings. The game engine and art load when the lab opens.

For standalone development, run `pnpm --filter @jade/lab dev` when Jade’s World is stopped. To run both, use `pnpm --filter @jade/lab build` and `pnpm --filter @jade/lab preview` for a standalone production preview on port 4190. Host the contents of `apps/lab/dist` at a site root with WebGL 2 support. No backend or credentials are needed.

Only the standalone preview runs outside profiles and parental rules. Chaos points are a local score. The sandbox has no ticket payouts or daily quest events.

## Experiments

Open the folder and choose **Try an experiment**. Each setup replaces the current chamber and starts paused. Save a blueprint first to keep your current design.

- **Crash rover** sends a motorized beam and rider into a tower. Try changing the wheel spacing.
- **Bot launch** drops three bots onto staggered launch pads. Move a pad while paused to change the landing.
- **Chain reaction** sets one timed bomb beside five barrels. Remove barrels to see how far a blast can travel.

## Build your own

- **Make a rover.** Pause with Space or the pause control. Place a beam above two wheels. Select Link, tap the beam and then a wheel. Repeat for the second wheel. Resume to drive. The wheels turn clockwise.
- **Break a stack.** Place crates on barrels, drop a bot on top, then press D or Detonate. Without explosives the button emits a floor shockwave.
- **Test gravity.** Use the orbit icon for zero gravity. Set the speed to quarter time, then drag and release a robot. Escape selects Grab. Erasing one limb removes the whole bot. Reset restores the original setup.

## Dependencies

`@dimforge/rapier2d-compat` stays on 0.19. From 0.20 its inlined WebAssembly takes the lab's bundle over the 2 MiB the service worker will precache, and Jade's World's production build fails.

## Verification

Run `LAB_URL=http://localhost:4190 pnpm --filter @jade/lab test:browser` against the preview. Playwright Chromium exercises the tools on desktop, touch portrait and landscape, then rotates a running chamber and measures frame times. Captures and metrics go under `apps/lab/artifacts/run`. A repeatable canvas inspector can use `?inspect` for active-play and stress setup. The query enables test hooks on this page only.
