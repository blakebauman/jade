# Paperbloom

[The standalone studio](../../apps/bloom/README.md) and `/play/$childId/games/bloom` render the same `Paperbloom` component. Open it through the Games wall or run `pnpm --filter @jade/bloom dev` on port 18473.

## In Jade’s World

- The route loads the studio through `orReload` and `GameLoading`. The wall picture and lettering live in `apps/web/public/tiles/bloom*.webp`. The standalone entry bundles the same transparent stacked paper logo from `bloom-logo.webp`. See `components/home/tiles-prompts.tsv` for the prompts.
- `GameScreen` reserves a row above the studio for Back to Games, Pause, the play clock and full screen. Pause makes the studio inert and silences it. The shared game mute takes precedence over the studio’s own volume controls. When play time runs out the route unmounts the studio.
- Each kid has a separate storage key, `jade.bloom.{childId}`. The gallery and strokes stay on the device. The profile counts saved pictures (`bloom.saved`) and time in the studio (`bloom.time`). Each finished picture saved earns 15 level points. The four trophies open at 1, 3, 6 and 12 saves. Like Squishy Studio, Paperbloom pays no tickets.
- Pages groups the six original designs in Paper garden and adds Ocean friends with Reef explorer, Jellyfish ballet and Whale song. Both collections open independently. Saved counts track distinct page IDs. A started daily drawing remains available on later days while it has strokes in the draft.
- In Pixel art, drag with Fill or Eraser for whole cells. Each swipe is one undo step. Pick a block height before drawing or use Auto for the original varied grid. Studio settings can restore the fine brush eraser. Turning the finished sheet shows the height changes.
- The flower beside the brush size opens Symmetry. A stroke stores its pattern with the original points, so all copies undo together. Lock Lines clips every copy to the original region. Players can switch the guides off independently of the pattern.
- Remix recolors a finished drawing from its original strokes. The player can compare palettes and save another version. A distinct saved remix counts as a new gallery picture. Renaming or marking a favorite changes only the cover. Neither awards another save.
- After the service worker has installed, Paperbloom can open offline. The Creator keeps photo tracing and demo pages available. Generate stays disabled until the browser reconnects. Reconnecting does not submit the prompt or photo.
- AI Creator traces a selected photo locally. Simple and Detailed limit the number of regions to 20 and 38 respectively. Use outline stores just the generated page. In Jade, only pressing Generate sends the prompt and, if **Include this photo in Generate** is checked, a downsized JPEG to the authenticated, rate-limited Worker route `POST /api/bloom`. Workers AI uses GLM-5.3 (paid access) for text and Qwen 3.8 27B for photos with or without a prompt. Both receive a JSON schema for the paths. Qwen runs without extended reasoning. Each model call has a 25-second deadline. Every path must use the allowed characters and every part must have valid layer and height metadata. The Worker can drop malformed curves if at least 80% of the paths and at least three pieces remain valid. On provider errors or invalid geometry in the first 30 seconds the route tries Llama 4 Scout once. Explicit refusals and filtered completions stop immediately. The route checks path commands, coordinates, heights and layers and writes neither photos nor drawings to D1 or R2. The player previews the result alongside any local tracing before saving a page. The studio drops hidden regions before assigning stroke IDs to new designs and requires three visible pieces. Existing saves retain their original IDs. Tests use stubs to avoid billed inference.

## Checks

Run `pnpm --filter @jade/bloom test:e2e` for the studio. Use `JADE_LOCAL_ONLY=1 pnpm test:e2e bloom.spec.ts` for the wall, game screen, cleanup and play limits. The shared menu and wall navigation have checks in `menus.spec.ts` and `home.spec.ts`.


### Creator privacy and offline artwork

Parent Settings → Paperbloom controls the whole family. **No online generation** disables generation. **Descriptions only** allows prompts and keeps tracing local. **Descriptions and photos** preserves existing access and requires a separate photo choice per generation. Migration 0015 adds this default to existing settings. If settings have not loaded the studio offers local tools only. The Worker checks the current setting on every request before inference and returns 403 for disallowed input. An older tab can still send data to the Worker until settings refresh. The parent PIN is a convenience gate and does not authenticate changes to settings.

Sunny sunflower and Splashing whale are bundled paths from a Claude Sonnet 5.6 comparison using a synthetic description and illustration. Opening either page runs locally. No player requests go to Anthropic or OpenAI. Photo inclusion resets when the photo changes, Creator closes, the browser goes offline or a request starts, including failed attempts. A server fallback can process the same image within that request.

Before enabling external models for children, verify provider terms, retention for the exact route and credentials, age and parental controls, content moderation and reporting. The photo checkbox controls one upload. It does not verify parental permission.
