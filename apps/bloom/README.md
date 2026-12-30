# Paperbloom

Run `pnpm --filter @jade/bloom dev` at the repo root and open [the standalone studio](http://localhost:18473). In Jade's World, choose Paperbloom on the Games wall. [Host integration](../../docs/games/bloom.md) covers the authenticated route and play limits.

Pick a swatch and tap a shape. Switch to a brush to draw. Lock Lines keeps each stroke inside its first region. Finish with about 85% coverage or choose **Pop it**. Pinch or scroll to zoom around the pointer. Drag with the hand or use two fingers to pan. Use Ctrl or Command with Z to undo, Shift and Z to redo. Escape closes an open sheet. In Reveal, drag to orbit and move the sun slider to relight. Use Share for a PNG or a recorded timelapse. Browsers with native file sharing also offer Share PNG. Saving to the gallery opens the next page. Use Pages for the daily pick, pixel art, blank paper and AI Creator. Use Studio settings to reset a sheet or adjust motion and sound.

## Replay a picture

Tap **Reveal** to watch the paper layers unfold over 900 ms. Dragging, saving or sharing settles the scene immediately. Reduced motion skips the animation. In **Reveal → Scenery**, choose Meadow, Starry night, Lagoon or Plain paper. The layered scenery appears behind the artwork in the gallery and PNG export. Older saves open on plain paper. Pixel art and blank canvases keep their own backgrounds.

In **Reveal → Share**, choose 0.5×, 1× or 2× for playback and video export. **Watch timelapse** lets you pause and resume. Stop or press Escape to return to the original view. Recording runs continuously and Stop cancels the download. If the browser cannot record, the Share sheet still offers a PNG.

## Choose a collection

**Pages** has 29 illustrated sheets across seven collections. Choose a book from **All collections** to filter the library or tap **Today** to open the daily page directly. Woodland wonders, Sky explorers, Sweet treats, Enchanted valley and Blooming patterns each have four pages. Paper garden starts with Butterfly gardens. Ocean friends starts with Reef explorer, then opens Jellyfish ballet and Whale song. Each collection tracks its own saved pictures. Saving a new color version of the same sheet counts once toward that collection.

The daily pick rotates through all 29 illustrations using the local calendar. Begin coloring a daily page to keep it available after the date changes. The original page IDs and saves are unchanged. Pixel art, Blank canvas and AI Creator have separate shortcuts.

## Build with blocks

Open **Pages → Pixel art**, select **Fill** and drag across the grid. Each swipe paints the cells it crosses, even if you move quickly. One undo rolls back the whole swipe. Choose **Height** to set Low, Medium or High for the next blocks. Auto uses the original varying height of each cell. Repaint a square with the same color and a new height to raise or lower it. Choose **Reveal** and turn the paper to see the result without the empty grid.

Drag the eraser to remove blocks. For fine corrections, turn off **Erase whole blocks** in Studio settings while Pixel art is open. The brush eraser then supports size, symmetry and Lock Lines. Heights and eraser preference are stored locally.

## Draw with symmetry

Choose **Pages → Blank canvas** and tap the flower beside the brush size slider. Pick a horizontal or vertical mirror, a 4-, 6- or 8-petal rotation, or 12-way Kaleidoscope. Try a curved stroke a little to one side of the center line. Change colors and draw a shorter curve inside it. Each brush or eraser gesture is one undo step. The flower menu can hide the guides or switch symmetry off.

Symmetry is saved separately per sheet. On pages with outlines, Lock Lines limits every copy to the region where the stroke started. Switch Lock Lines off to repeat marks across different parts of a design. Fills stay single. Guides follow zoom and pan but never appear in the saved picture.

## Remix a picture

Open a finished page or a picture in Gallery and tap **Remix**. Tap the palette name to choose from the six studio palettes or a mix you saved. The arrows step through palettes. The shuffle button rotates colors within the current palette. Tap **Show original** to compare. **Cancel** restores the original colors and keeps the undo and redo history. **Save copy** puts the new colors in the gallery and leaves the source and draft alone. Repeating a saved mix updates its view without duplicating it.

Use the pencil below a gallery picture to name it. Tap its heart to include it under **Favorites**. Names and hearts stay with the saved version when you reopen the game.

## How it works

- The standalone entry renders a loading screen in HTML while the game downloads. The `src/wordmark.webp` symlink points to the Games wall logo in `apps/web/public/tiles`. Vite bundles that one asset and the header reuses its URL. The standalone tab uses `src/blossom.svg`. The Jade host keeps its existing loading screen and app icon.

- `pages.ts` defines original SVG outlines and layer heights. Rasterizing each path on load gives one ID per texel, per-region totals and gradient bounds. Validation rejects invalid or invisible parts. The same outlines drive extruded meshes.
- `paint.ts` paints pressure-sensitive segments into a 1024² WebGL render target. The shader checks a nearest-filtered ID texture. Brush release checks alpha coverage across the starting region’s bounding box when locked and the entire page when unlocked. A manually raised region stays up until all its paint has been erased. Undo uses the command log with up to three in-memory GPU snapshots taken every 12 strokes. Reload replays version 1 logs. In-progress points are saved separately each animation frame. Drafts stay in localStorage. Storage is local to this browser and subject to its quota.
- `gallery.ts` stores thumbnails and commands in separate IndexedDB tables using Dexie. Only thumbnails load at startup. Opening a gallery item restores the saved light and angle without replacing the active draft. Earlier localStorage galleries migrate in a transaction. Re-saving the same commands updates the view without awarding another completion.
- `blocks.ts` samples between the grid lines crossed by each pointer segment, resolving the visited cells against the page ID map. The stroke records each visited cell once in order. The same cell list drives GPU paint, erasing, replay and undo. Earlier single-cell fills still use the page heights.
- `engine.ts` draws on input and while the paper springs up. The shader works in display RGB, with paper grain and no tone mapping. `sound.ts` mixes local assets after a gesture. `export.ts` uses the same paint commands for playback and MediaRecorder.
- In **Pages → AI Creator**, choose a photo and compare **Simple** (up to 20 pieces) with **Detailed** (up to 38). **Use outline** saves the paths on this device. Choose a clear subject with a contrasting background. Busy photographs can lose fine details or merge objects. The local tracer in `trace.ts` groups neighboring pixels at 112 pixels on the longest side, follows the outer edges, then simplifies them into layered polygons. The page is validated before use. The photo stays in memory while Creator is open.
- `creator.ts` exposes a local demo provider that picks from the built-in pages and a Worker provider. Only the Jade host supplies the endpoint. Opening Creator refreshes the family setting when online. **Generate** checks access again without sending the draft. If allowed, it sends the prompt and, only if **Include this photo in Generate** is checked, a resized JPEG. Preview the generated drawing next to any local tracing. Pick one to start coloring or use **Back to my idea** to edit the prompt without saving. Selecting a photo and tracing it locally never triggers the endpoint. **Cancel generation** stops the browser request and keeps the draft. Closing Creator clears the selected image and cancels the pending browser request. A request already received by the Worker can still incur charges. Generation needs a signed-in session and a working Workers AI binding. Inference can incur charges. Use the demo for local trials.
- The studio requires WebGL 2. No account is needed for the standalone app. Saves do not sync between hosts or devices.

## Verification

Use `pnpm --filter @jade/bloom test:e2e` to build and run Chromium desktop and mobile tests on a dedicated preview at port 18474. The included inspector reads the scaffold's diagnostics and test hooks. For instance, from this directory with the preview running, use `pnpm inspect:canvas --url http://localhost:18474 --state mid-pop --mobile --seed 42`. Other capture states are `active-play` and `complete`. The tests also exercise real input without staging the picture. Local reports go into `artifacts/`.


### Creator privacy and offline artwork

Sunny sunflower and Splashing whale are bundled paths from a Claude Sonnet 5.6 comparison using a synthetic description and illustration. Opening either page runs locally. No player requests go to Anthropic or OpenAI. Photo inclusion resets when the photo changes, Creator closes, the browser goes offline or a request starts, including failed attempts. A server fallback can process the same image within that request.

Before enabling external models for children, verify provider terms, retention for the exact route and credentials, age and parental controls, content moderation and reporting. The photo checkbox controls one upload. It does not verify parental permission.

### Review a new illustration

The 20 sheets in [collections.json](src/collections.json) were drawn from fixed [studio briefs](artwork/briefs.mjs) with Claude Sonnet 5.6 through Jade’s AI Gateway. The preview colors were selected individually for each drawing. The game bundles only the sheet data. This workflow never reads a profile, prompt history, player photo or gallery.

Run these commands from the repository root.

1. Add a new permanent ID, title and original description to `apps/bloom/artwork/briefs.mjs`. Keep the same IDs and geometry for published pages so saved strokes continue to line up.
2. For paid generation, sign in to Cloudflare using `pnpm --filter @jade/web exec cf auth login`. Run `pnpm --filter @jade/web exec node scripts/bloom-art.mjs --generate NEW_ID` with the new ID. This starts an isolated loopback Worker on port 5218, uses the remote AI binding, then closes. The command accepts brief IDs only. Existing draft files and published IDs are skipped. CI and local-only mode cannot generate. For manual artwork, put a JSON object with an array of `parts` in `apps/bloom/artifacts/drafts/NEW_ID.json` instead.
3. Run `pnpm --filter @jade/bloom exec node artwork/review.mjs`. The reviewer uses Chromium and local port 18478. Inspect `artifacts/drafts/proof.png` and `report.json` inside the bloom package. Check silhouettes, overlaps, visual clarity and age suitability. Edit the draft’s `preview` array to choose one Flower market swatch index per piece. Rerun review after changes.
4. Run `pnpm --filter @jade/bloom exec node artwork/review.mjs approve DIGEST` with the digest for the reviewed proof. The validator rejects malformed paths, hidden pieces and regions that cannot fit a 28 × 28 square on the 1024 × 1024 ID map. This measurement is in map pixels. Use the browser tests to check actual reachability.
5. Run `pnpm --filter @jade/bloom exec node artwork/review.mjs check` to validate the checked-in catalog without reading drafts or contacting AI. Run `pnpm --filter @jade/bloom test:e2e` to play through every sheet. Commit the catalog and briefs together.
