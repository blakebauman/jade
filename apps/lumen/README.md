# Lumen Bay

A city-builder in three.js. Run `pnpm --filter @jade/lumen dev` from the repo and visit http://localhost:5197. No sign-in or service is needed, and its saves are separate from Jade profiles.

- **Mouse:** drag to build, right-drag to turn, wheel or double click to zoom, rest on something to see what it is.
- **Keys:** W A S D or arrows move, Q and E turn, + and − zoom, 1 to 7 pick tools, X clears, Z undoes, R turns a building, L opens the city maps, M the little map, F flies to the spire, C takes a photo, ? lists the keys, Space pauses, comma and full stop change speed, Escape backs out.
- **Touch:** one finger builds, or moves the view with Look picked. Two fingers move, pinch and twist. Flick to glide, double tap to come closer, hold still on a building to look into it.
- **Gamepad:** sticks move and turn, A builds in the middle of the screen, L1 and R1 pick tools, Start opens the menu.

```bash
pnpm --filter @jade/lumen test        # the rules: economy, growth, disasters, saves
pnpm --filter @jade/lumen test:e2e    # builds, serves its own preview, plays it with mouse and touch
pnpm --filter @jade/lumen build
pnpm --filter @jade/lumen preview     # http://localhost:4197
node scripts/soak.mjs                 # here, with the preview running: ten minutes of play, listing browser complaints
```

How it works, and where its art and sound came from: [docs/games/lumen.md](../../docs/games/lumen.md).
