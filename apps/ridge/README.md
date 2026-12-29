# Ridgeline

Run `pnpm --filter @jade/ridge dev` from the repository root and open http://localhost:5190. For a second server alongside Jade’s World, run `pnpm --filter @jade/ridge exec vite --port 5192 --strictPort` and visit http://localhost:5192.

Choose Alpine, Snowline, Autumn or Sedona, then **Drop in**. Tap Pedal or W at a roller crest to pump. Steer with A/D, pedal with W, brake with S, jump with Space and spin with X. Press P to pause or R to retry. Touch controls appear on phones and tablets.

Finish a trail and choose **Ride again** to race your fastest time. Use **Recent trails** to revisit other completed seeds. Turn off the ghost from Pause or enable reduced motion to keep just the time gap.

The standalone app runs without a login, Worker or database. It shares the game, controls, logo and assets with Jade’s World through `useRidgeline`. The authenticated web route supplies the child’s play clock, storage key and ticket rewards. The standalone best stays separate. All assets are bundled locally. Builds and gameplay need no provider credentials.

- `pnpm --filter @jade/ridge test` runs simulation tests.
- `pnpm --filter @jade/ridge test:e2e` builds the app and tests its preview on port 4192.
- `pnpm test:e2e ridge.spec.ts` checks the integration in Jade’s World.

See [game notes](../../docs/games/ridge.md) for scoring and implementation details.
