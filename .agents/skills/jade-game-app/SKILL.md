---
name: jade-game-app
description: Create a new game for Jade’s World as a standalone pnpm workspace under apps/ and an authenticated Games wall entry sharing one implementation. Use when adding a game, extracting a web-only game into its own app, or wiring an existing game workspace into Jade’s World.
---

# Jade game app

Start from the repository root. Read [AGENTS.md](../../../AGENTS.md), [the shared game notes](../../../docs/games/README.md), and any existing notes for the game. Read [PRODUCT.md](../../../PRODUCT.md) and [DESIGN.md](../../../DESIGN.md) for UI work. Keep existing games in place during unrelated fixes.

## One game, two entry points

Use a stable short ID for the directory, package, shelf tile and route. The display name can differ. For example, Ridgeline uses `ridge`.

1. Create `apps/<game>` as a private `@jade/<game>` pnpm package. Include a standalone Vite entry, TypeScript configuration, a short README and scripts for dev, build, preview, typecheck and isolated browser tests. Use the workspace catalog for shared versions. Add the package to `apps/web/package.json` with `workspace:*` and update the lockfile with pnpm.
2. Put gameplay, rendering, audio, controls, custom logo and assets in the game package. Export a small API both hosts consume. For shared React UI see [Ridgeline](../../../apps/ridge/src/useRidgeline.tsx) and its [standalone entry](../../../apps/ridge/src/main.tsx). Move existing code when extracting. Avoid imports from `apps/web` and its `#/` aliases. Use package-relative asset imports so both builds resolve them.
3. Boot into a playable game in the standalone app without Jade login, a child profile, a Worker or production credentials. Keep standalone saves separate. Let the web host inject child-specific persistence, rewards and play limits. Share the engine and branding across both hosts.
4. Register the game in `lib/wall.ts` and `lib/games.ts`. Add the tile artwork, GameLogo, lazy authenticated route and shared GameScreen and GameLoading integration. Include play time, records and four trophies in the shared profile. Check keyboard navigation when the wall layout changes. See [the Ridgeline route](../../../apps/web/src/routes/_authed/play/$childId/games/ridge.tsx). Support Back to Games, safe areas, time expiry and accessible logo text. Stop animation, audio and input on teardown. Keep the engine out of non-game routes. Regenerate the route tree through the web build.
5. Register the spec in the game grouping in `apps/web/playwright.config.ts`. Update the game index, game notes and relevant workspace and command lists.

## Prove both paths

Follow the repository check order. Run `pnpm check`, `pnpm typecheck` and `pnpm test`, then verify both browser paths.

- `pnpm --filter @jade/<game> test:e2e` should build and serve its own preview. Exercise real controls, progression, retry and touch. Check that game assets load without the web host.
- `JADE_LOCAL_ONLY=1 pnpm test:e2e <game>.spec.ts` should launch from the Games wall, check the logo, return, restrictions and cleanup. Include desktop, tablet and phone layouts.
- Check that the server belongs to the intended checkout before relying on a reused port. For simultaneous development leave the web port alone and run the standalone app with `pnpm --filter @jade/<game> exec vite --port <free-port> --strictPort`.

Report the workspace, playable URL, integrated launch path, checks and any unverified behavior. Follow the repository's separate production release rules.
