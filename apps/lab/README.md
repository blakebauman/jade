# Havoc Lab

Play Dr. Havoc from a remote science console. Grab the hanging robot to release it over a launch pad. Chain impacts and explosions within three simulation seconds to build a multiplier up to 12×. Jade’s World keeps a local best for each child.

## Windigo and upper floors

Open **Tools → Floors** to pick Deck, Wood, Grass, Ice or checker Tile. The choice changes only the look of the ground. Each child keeps their own choice on this device.

Choose **Floor** under Parts & characters to place a fixed platform. With Snap to grid on, tap six grid spaces apart to join two pieces. Copy keeps a piece’s finish and angle. Turn tilts it 45° at a time. Erase removes it. Changing the ground leaves every platform as built.

Windigo walks after Brick, bots, Slime, Bunny, Cat and balls. Watch for the raised arm. A swipe sends nearby loose toys flying, swords cut links and a mallet adds an extra shove. Windigo leaps over obstacles and away from bombs. In zero gravity it drifts.

A swipe, nearby blast or hard collision can make a character go limp. The stars last five simulation seconds. Grab the character (any limb on a bot) to wake them early. Windigo ignores dizzy characters and always gets back up itself. Autosaves, blueprints and Undo detonation keep the platforms, attack phase and time left on the stars.

## Living sandbox v3

Open the folder, choose **Try an experiment**, then press Play. Pause to change one thing and test again.

- **Monster chase** starts with Brick cutting a link. Windigo and Slime chase targets and jump away from bombs. Open Tools, choose Ice, Sun or Mallet, then tap Brick, Windigo or any bot limb. Swords cut nearby links. Mallets send loose objects flying. Use Clear to take gear off.
- **Mutation station** gives Bunny a green crest and higher jumps. Cat gets purple wings and falls slowly. Move them away from the source and watch the change wear off after six simulation seconds.
- **Fetch and snooze** gives two pets a ball. They wander, chase the ball, flee monsters and nap after seven seconds. Grab a pet or add a boombox to wake it.

Blueprints and undo remember gear, sleep cycles and remaining mutation time. Older builds open with empty hands and awake creatures.

## Sandbox v2

Pick **Fan** to place a fixed updraft. The arrows show the air column. Lift fades over six chamber units, so a loose object settles into a hover. Switch to Grab and move the fan sideways while the simulation runs to drop its cargo. **Ball** places a rubber ball that rebounds off the chamber and other parts. Flick one into a stack or catch it in a fan.

## Tools & toys

Open **Tools** beside Detonate. The simulation waits while the drawer is open. Pick a toy and tap the chamber to place it as many times as you like. Tap Grab when you’re finished.

- **Build a room.** Walls stay fixed. Tap a wall twice with Turn to make a shelf. Stack a chair on a table or bounce a ball off the sofa. Hammer knocks a loose part away. Snip disconnects a part without erasing it.
- **Test a sword.** Link two crates, then drop an ice or sun sword onto one from above. A moving sword cuts the links on impact. Try linking a sword to Brick, the block builder.
- **Meet the creatures.** Windigo walks and leaps, Slime bounces, Bunny hops and Cat pounces. Place a boombox nearby to make them jump with its bass pulses. The sound control mutes the beat while the physics keep running.
- **Try the radioactive toys.** Uranium pushes and radium pulls in short bursts. These are make-believe game effects.
- **Change the scene.** Lab, Forest and Orbit are remembered per profile on this device, independently of blueprints. Photo accepts a local JPG, PNG or WebP up to 12 MB. A photo is never uploaded or saved. Leaving the lab or switching scenes discards it.

## Build a room

Open the folder, choose **Try an experiment**, then choose **Empty room** for a blank floor. Save a blueprint first if you want to keep your current build.

1. Open Tools and turn on **Snap to grid**. This pauses the chamber. The dots mark where the centers of parts snap when you place or drag them. Play hides the grid and Pause brings it back.
2. Place a Floor for a shelf, or turn a Wall twice.
3. Choose **Copy** and tap the shelf. Tap more places to repeat it at the same angle. Choose Grab to finish. Copy takes one part without its links or motion. Any bot limb gives you a whole upright bot.
4. Add furniture or a ball and press Play.

## Continue a build

Each child has one autosave in this browser. Leaving the lab or hiding the page saves an edited chamber, including connected parts, motion, bomb timers, gravity, speed and score. Open the lab again to continue building while paused. Press play to resume the simulation. Reset clears the build and keeps the personal best. Clearing site data removes both. The standalone preview has its own save.

## Undo a blast

After pressing Detonate or D, tap the curved undo arrow beside the folder or press R. The lab pauses just before that detonation, with the same parts, links, motion, fuses and score. The personal best and play clock keep running independently. You can undo one manual detonation in the current chamber. Reset, switching setups or leaving the lab clears undo. Use a blueprint for a setup you want to keep.

## Blueprint library

Open the folder, pick an empty slot, give it an optional name and choose **Save blueprint**. Each child has four slots in this browser. A blueprint saved before the library update appears in slot 1. The current chamber still autosaves separately.

Select a preview and choose **Rebuild from blueprint** to replace the chamber. Rebuilding starts paused with zero points and keeps the personal best. **Rename** changes only the label. Replacing or deleting a blueprint requires confirmation. Reset keeps all four slots. Clearing site data removes them.

## Run

Open Jade’s World with `pnpm dev`, choose a profile, then choose Games → Havoc Lab. The lab uses the shared play timer and access settings. The game engine and art load when the lab opens.

For standalone development, run `pnpm --filter @jade/lab dev` when Jade’s World is stopped. To run both, use `pnpm --filter @jade/lab build` and `pnpm --filter @jade/lab preview` for a standalone production preview on port 4190. Host the contents of `apps/lab/dist` at a site root with WebGL 2 support. No backend or credentials are needed.

Only the standalone preview runs outside profiles and parental rules. Chaos points are a local score. The standalone preview has no ticket payouts or daily quest events.

## Experiments

Open the folder and choose **Try an experiment**. Each setup replaces the current chamber and starts paused. Save a blueprint first to keep your current design.

- **Crash rover** sends a motorized beam and rider into a tower. Try changing the wheel spacing.
- **Bot launch** drops three bots onto staggered launch pads. Move a pad while paused to change the landing.
- **Chain reaction** sets one timed bomb beside five barrels. Remove barrels to see how far a blast can travel.
- **Air lift** floats a bot between two balls. Slide the middle fan away and try catching the bot before it lands.
- **Ricochet alley** sends a ball off a pad toward a crate tower. Change the tower height or move the pad to change the rebound.
- **Flying platform** balances two linked beams on a pair of fans. Slide one fan out to tip the rider onto a barrel.
- **Monster party** gathers animals and monsters around a boombox. Try moving the speaker to the sofa.
- **Atomic tug** sends balls between two radioactive toys. Drag the toys closer to see how the pulses interact.
- **Bouncy loft** drops a pair of balls between two upper floors. Move the sofa to catch them or copy a shelf to bridge the gap.
- **Empty room** clears the parts and keeps your wallpaper.

## Build your own

- **Make a rover.** Pause with Space or the pause control. Place a beam above two wheels. Select Link, tap the beam and then a wheel. Repeat for the second wheel. Resume to drive. The wheels turn clockwise.
- **Break a stack.** Place crates on barrels, drop a bot on top, then press D or Detonate. Without explosives the button emits a floor shockwave.
- **Test gravity.** Use the orbit icon for zero gravity. Set the speed to quarter time, then drag and release a robot. Escape selects Grab. Erasing one limb removes the whole bot. Reset restores the original setup.

## Dependencies

`@dimforge/rapier2d-compat` stays on 0.19. In the web app, version 0.20’s inlined WebAssembly takes the lab's bundle over the 2 MiB the service worker will precache, and Jade's World's production build fails.

## Verification

Run `pnpm --filter @jade/lab test:e2e` to build the lab, serve a temporary preview and run every browser check. To test a preview that is already running, use `LAB_URL=http://localhost:4190 pnpm --filter @jade/lab test:browser`. Playwright Chromium exercises the tools on desktop, touch portrait and landscape, then rotates a running chamber and measures frame times. Captures and metrics go under `apps/lab/artifacts/run`. A repeatable canvas inspector can use `?inspect` for active-play and stress setup. The query enables test hooks on this page only.
