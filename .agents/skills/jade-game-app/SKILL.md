---
name: jade-game-app
description: Create a new game for Jade’s World as a standalone pnpm workspace under apps/ and an authenticated Games wall entry sharing one implementation. Use when adding a game, extracting a web-only game into its own app, wiring an existing game workspace into Jade’s World, or updating a 3D game’s renderer, camera, stage or graphics quality settings.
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

## High-resolution 3D games

Apply these rules to new 3D games and graphics upgrades in existing games. Both the standalone preview and the integrated game must use the same rendering policy.

- Compose for 16:9 and 21:9. Use extra width for scenery, lighting and peripheral detail. Preserve the play area, camera proportions, input mapping and safe areas. Keep the HUD and controls sharp independently of 3D render scale. Preserve portrait and tablet layouts.
- Offer **Auto** (default), **Performance**, **High** and **Ultra**. Auto adjusts render scale from sustained frame times to target 60 fps. Performance uses a conservative device budget. High targets native 1440p with detailed materials. Ultra supports native 4K with improved anti-aliasing, lighting and reflections on capable hardware. Keep gameplay and timing identical across modes.
- Size the drawing buffer from the game viewport and device pixel ratio. Preserve aspect ratio when scaling. Avoid a fixed pixel cap shared by every mode. Respect GPU limits and report any fallback. Benchmark 4K before selecting it automatically.
- Check active play at 1920×1080, 2560×1440, 3840×2160 and 3440×1440 ultrawide, plus phone and tablet layouts. Include a high-load scene with effects active. Record the quality mode, viewport, device pixel ratio, actual drawing buffer and internal scene resolution, browser, GPU or emulation, and median and p95 frame times. Include screenshots. Only claim native resolution when the scene actually renders at that resolution. Label upscaling and any untested targets explicitly.

## Prove both paths

Follow the repository check order. Run `pnpm check`, `pnpm typecheck` and `pnpm test`, then verify both browser paths.

- `pnpm --filter @jade/<game> test:e2e` should build and serve its own preview. Exercise real controls, progression, retry and touch. Check that game assets load without the web host.
- `JADE_LOCAL_ONLY=1 pnpm test:e2e <game>.spec.ts` should launch from the Games wall, check the logo, return, restrictions and cleanup. Include desktop, tablet and phone layouts.
- Check that the server belongs to the intended checkout before relying on a reused port. For simultaneous development leave the web port alone and run the standalone app with `pnpm --filter @jade/<game> exec vite --port <free-port> --strictPort`.

Report the workspace, playable URL, integrated launch path, checks and any unverified behavior. Follow the repository's separate production release rules.
