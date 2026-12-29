# Ridgeline

Launch from Games and choose **Drop in**. Follow the trail between lime flags, dodge or hop logs and marked rocks, and use wooden ramps for extra airtime. A late spin or a fall costs two seconds and the rider remounts automatically.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Turn | A / D or left / right | Hold either arrow |
| Pedal or brake | W / S or up / down | Hold Pedal or Brake |
| Pump a roller | Tap W at the crest | Tap Pedal at the crest |
| Hop | Space | Jump |
| Spin | X after takeoff | Spin in the air |
| Pause or resume | P or Escape | Pause or Resume |
| Retry | R | Pause, then Retry |

The first course is Eagle Falls, trail 42. **New trail** rolls another seed and cycles through Alpine, Snowline, Autumn and Sedona. Pick a biome directly from the start or results screen. Retry keeps the same mountain. Gates pay 100 points, a ramp landing 75, clearing a log or rock 100 and landing a full rotation 250. The freestyle spin bonus resets at each gate. Spins from ramps or over logs or rocks always count. Each second under 85 adds ten points. A finish pays 5 tickets plus one per full 100 points, capped at 30, unless games are Free. Each finish adds 20 level points. The Games wall and profile use the synced best score. Four trophies reward the first and fifth finishes and scores of 1,500 and 2,500.

For an independent preview, see [the Ridgeline workspace](../../apps/ridge/README.md). Run `pnpm --filter @jade/ridge test:e2e` to test it without Jade’s World.

## Race your best time

Finish a trail and choose **Ride again**. The HUD compares your time at the current distance against your quickest finish on this trail, including two-second fall penalties. A translucent rider shows that run when it is between 1.5 and 34 metres ahead. It fades at close range to keep the landing clear. It has no collision or effect on scoring. Use **Ghost on** in the menu or during a pause to hide it for this visit. Reduced motion hides the rider automatically and keeps the time gap.

**Recent trails** appears when another finished trail is available. This device remembers the quickest finish on up to eight recently completed trails per child. Returning to a saved trail restores the exact seed. The best point score on the Games wall is independent of these times.

## Implementation

- The authenticated `games/ridge.tsx` route uses GameScreen, the shared play clock and ticket queue. A change of seed or a time limit tears down the renderer, listeners and audio. Mute persists across trail changes within a visit.
- Under `apps/ridge/src/`, `ride.ts` simulates assisted downhill riding at 120 Hz. Course distance and lateral offset determine the line. Curvature pushes the rider outward. The fixed step checks each gate and obstacle as the rider crosses it.
- `surface.ts` defines the height and tread shared by physics and rendering. `terrain.ts` builds a continuous hillside around one worn line. The tread is typically 1.56 m wide in the forest, with independent eroded edges and wider rock gardens and landings. The line bends through gates, around hazards and onto ramps. The rider, ghost and tire marks follow the same profile. Roots, stones and grass on the shoulders are visual details. Each lateral simulation unit maps to 0.52 m. Saved ghosts retain their original splits and offsets. With steering released, a gentle correction pulls toward the tread near its edges. It switches off with steering input, on ramp decks and in flight. Riding onto either shoulder adds drag before the outer crash limit. Takeoff uses the grade over five metres to filter small bumps. Airborne height follows gravity in world space until the tires meet the slope.
- `world.ts` batches terrain, trees, rocks and trail furniture in 48 m sections. `hero.ts` poses the rider with joints attached to pedals and grips. `engine.ts` runs the camera, dirt spray and input. `sound.ts` mixes freehub and tire noise with Web Audio cues.
- The skies, logo, decals, signs, texture, helmet, lookout and sound files live under `apps/ridge/src/assets/`. The condensed italic typeface is Barlow Condensed under its bundled license. No provider runs at play time.

Run `pnpm test:e2e ridge.spec.ts` for wall launch, gameplay, new courses, return and restrictions. The simulation tests cover seed repeatability, landings, recovery and single finish events.

## Rider and bike

The shared model lives in `apps/ridge/src/`. The kit uses fitted cross sections and a printed jersey in `kit.ts`. The two-link limb rig in `hero.ts` follows the grips and pedal spindles. Braking shifts the rider back. On landing the fork and swingarm in `bike.ts` move through up to 65 mm of travel. The frame drops by the same distance to hold both tires on the trail. Steering rotates the bars, fork and front wheel together. The rider follows the steering grips and levels the pedals when coasting.


## Course and feedback

The opening forest (canyon in Sedona) leads into the loose rock garden at 192 m, a jump line at 390 m and a sprint at 630 m. Approach cues show the safe passing side and distance for logs and rocks. Trail signs mark hazards and wooden takeoffs. The Jump prompt appears when the current line or lateral drift puts a hazard in reach about half a second ahead. Touch controls highlight the matching action. Tap Pedal around a crest for a one-time boost on the downslope. Holding Pedal continues to drive. Braking while cornering can break traction, especially in snow. Snow shows a continuous wheel print. On other surfaces the rear tire leaves a mark under braking or slip. Enter ramps at the foot. A Spin press in the last 0.2 s on the ramp carries through takeoff. The camera follows the underlying grade with damped lateral movement. Reduced motion disables speed zoom, roll, landing kick, sky pan, spray and the record animation.

The shared hook records the best score per child or under `ridge.standalone.best` in the independent app. Finishes show the ride points and time bonus separately.

### Recorded runs

`pace.ts` samples one pose per metre from the fixed-step simulation. Time uses simulation ticks, including penalties. `ghost.ts` interpolates these poses into a single translucent mesh. The saved coordinates approximate the route and jumps. The ghost has a fixed rider pose. No keyboard or touch input is recorded. The child key is `jade.ridge.best.{childId}.pace.v1` and standalone uses `ridge.standalone.best.pace.v1`. If storage fails, the game keeps the history in memory for this visit. Change the version suffix when seed generation or physics changes make old times incompatible.

## Asset sources

The image generator produced concept sheets, sky plates, a trail texture, a decal shared by the bike and jersey, a trail icon atlas and a wordmark. They ship as WebP. The 3D generator supplied the full-face helmet and the lookout. Both ship as local GLBs. The articulated bike and rider, course geometry, vegetation and spray are procedural. The audio generator supplied the tire loop, four ambience loops, landing and crash samples. Web Audio synthesizes wind, brake and suspension layers and scoring cues. All provider work runs offline from the game build. The game only loads local files.

## Display resolution

The canvas follows the size of the game area in CSS. The renderer sizes its drawing buffer in physical pixels and checks for a change of display density when the window moves between monitors. Desktop uses native detail through 4K and 5120 × 1440. The budget is 4096 × 2304 pixels for fine pointers and 3.2 million pixels for coarse pointers. Larger buffers scale down proportionally, also respecting the graphics device's size limits. Desktop shadows use a 2048-square map and touch screens use 1024. The sky crops to the view using its original aspect ratio.

Run the standalone browser suite to check canvas resolution after widescreen resizes and phone and tablet rotation.

On software WebGL, the game caps the canvas at 360,000 pixels and disables shadow maps and anisotropic filtering so inputs stay responsive. Hardware rendering keeps the desktop and mobile pixel budgets.
