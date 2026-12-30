# Update Offer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Offer a new version of the app with an "Update now" bar, and never reload during play.

**Architecture:** Workbox still builds `sw.js`, which now waits instead of taking over. `Updates` finds and applies versions, a shared Web Lock marks a tab as busy, and `UpdateBar` shows the offer from the `_authed` layout.

**Tech Stack:** React 19, TanStack Router, vite-plugin-pwa 2 (generateSW), Web Locks, Vitest (jsdom), Playwright.

**Spec:** [2026-12-30-update-offer-design.md](../specs/2026-12-30-update-offer-design.md)

## Global Constraints

- Copy, exactly: "A new version is ready.", "Update now", "Updating…".
- Look on opening, on `visibilitychange` to visible, on `online`, and every hour.
- Checksums, `cacheId: "jade-2"`, runtime caches and offline opening don't change.
- No service worker or no Web Locks: the app works as before. The service worker is registered only when `import.meta.env.PROD`.
- Shell tokens only, no colour-law colours, 44pt target, safe-area padding, `role="status"`.
- Biome style, `.ts`/`.tsx` import extensions, commits as `type(web): summary`. Work in this worktree, never the shared checkout.

## Review Focus

- A game starts in another tab just after "Update now" is pressed: neither tab reloads. (Task 1)
- A new version fails to install, then a good one arrives: the good one is still offered. (Task 1)
- One tab updates while another sits on the old version: the other stays put, still opens a game, and can update itself. (Task 4)
- "Update now" pressed with no connection: the downloaded version starts. (Task 4)
- A parent has typed words but not added them to a list: no bar. (Task 4)

---

### Task 1: Holding and applying updates

**Files:**
- Create: `apps/web/src/lib/updateHold.ts`, `apps/web/src/lib/updates.ts`
- Test: `apps/web/src/lib/updates.test.ts`

**Interfaces, produced:**
- `updateHold.ts`: `holdUpdate(): () => void`; `isUpdateHeld(): Promise<boolean>`; `unlessHeld(run: () => Promise<void>): Promise<boolean>`; `useUpdateHold(active: boolean): void`.
- `updates.ts`: `class Updates { constructor(workers: ServiceWorkerContainer, reload: () => void); start(): Promise<void>; look(): Promise<void>; apply(): Promise<boolean>; readonly isReady: () => boolean; readonly onChange: (cb: () => void) => () => void }`.

- [ ] **Step 1: Write the failing tests**, with fake `Worker`, `Registration` and `Container` classes built on `EventTarget`, and a fake `navigator.locks` (`request` with `shared` and `ifAvailable`, `query` with `held` and `pending`).

| Test | Assertion |
|---|---|
| registers past the browser cache | `register` called with `"/sw.js", { scope: "/", updateViaCache: "none" }` |
| offers nothing on the first visit | no controller, worker installs and takes control: `isReady()` is `false`, no reload |
| offers a version that installs, or was already waiting | `isReady()` is `true` and `onChange` fired |
| offers after another tab updated | `controllerchange` with an earlier controller: `isReady()` is `true`, no reload |
| offers a good version after a failed one | first worker goes `redundant`, second installs: `isReady()` is `true` |
| applies | waiting worker got `{ type: "SKIP_WAITING" }`; `reload` called once, only after `controllerchange` |
| applies when nothing waits | `reload` called once |
| a hold stops it | after `holdUpdate()`: `apply()` is `false`, no message, no reload |
| a hold in another tab stops it | a shared lock held elsewhere: same result |
| a hold that starts during the takeover stops it | `apply()` is `false`, no reload, `isReady()` still `true` |
| a worker that never takes over | reloads after 10 seconds (fake timers) |
| no Web Locks | `holdUpdate()` still holds in this tab; without it `apply()` reloads |
| looking while offline | `registration.update` rejects: `look()` resolves |

- [ ] **Step 2: Run** `pnpm --filter @jade/web test -- updates`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement both files.** The lock is named `jade-busy`. A hold takes it `shared`; `unlessHeld` takes it exclusively with `ifAvailable`. `isUpdateHeld` counts this tab's holds plus shared locks held or pending. `apply` asks `isUpdateHeld()` again after the takeover, before reloading. Follow workers through the registration's own `updatefound` and `statechange`, not `workbox-window`.
- [ ] **Step 4: Run it again.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): find and apply updates without interrupting play`.

### Task 2: The service worker waits, and recovery takes a waiting version

**Files:**
- Modify: `apps/web/vite.config.ts`, `apps/web/src/main.tsx`, `apps/web/tsconfig.json`, `apps/web/index.html`, `apps/web/src/lib/recover.ts`, `apps/web/src/routes/__root.tsx`
- Test: `apps/web/src/lib/recover.test.ts`

**Interfaces, produced:** `window.jadeFresh?: (to?: string) => void`, defined inline in `index.html` and typed in `recover.ts`; `updates: Updates | null`, exported from `lib/updates.ts`.

- [ ] **Step 1: Write the failing test:** `reloadNow()` clears `jade.reloads` and calls `window.jadeFresh` once.
- [ ] **Step 2: Run** `pnpm --filter @jade/web test -- recover`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `VitePWA`: `registerType: "prompt"`, `injectRegister: false`, `workbox.clientsClaim: true` (as today), and no `skipWaiting`.
  - Remove `registerSW` from `main.tsx` and `vite-plugin-pwa/client` from `tsconfig.json`. Call `void updates?.start()` in its place. `updates` is `null` in dev or without `navigator.serviceWorker`.
  - `jadeFresh(to)`: if a version is waiting, post `{ type: "SKIP_WAITING" }` and wait for `controllerchange`, at most 2 seconds; then `location.assign(to)`, or `location.reload()` without `to`. Any error still reloads.
  - Use it in `jadeReload`'s timer, the inline "Try again", `reloadNow` (falling back to `location.reload()`), and the "Back to the start" link of the root error screen (`jadeFresh("/")`).
- [ ] **Step 4: Run** the web tests, `pnpm typecheck`, then `pnpm --filter @jade/web exec vite build --mode preview`. Expected: all pass; `dist/client/sw.js` contains `SKIP_WAITING`, and calls `skipWaiting()` only from that message; `index.html` has no `registerSW.js`.
- [ ] **Step 5: Commit** `feat(web): let a new version wait until it is asked for`.

### Task 3: The bar, and what holds it back

**Files:**
- Create: `apps/web/src/lib/updateScreens.ts`, `apps/web/src/components/UpdateBar.tsx`
- Modify: `apps/web/src/routes/_authed.tsx`, `apps/web/src/routes/_authed/parent.tsx`, `apps/web/src/routes/_authed/parent/lists.$listId.tsx`
- Test: `apps/web/src/lib/updateScreens.test.ts`

**Interfaces:**
- Consumes: `updates`, `isUpdateHeld`, `useUpdateHold`.
- Produces: `showsUpdate(path: string): boolean`; `isPlaying(path: string): boolean`; `UpdateBar()`, with no props.

- [ ] **Step 1: Write the failing test.** Trailing slashes change nothing.

| Path | `showsUpdate` | `isPlaying` |
|---|---|---|
| `/profiles`, `/parent`, `/parent/lists/new`, `/play/k1` | true | false |
| `/play/k1/games/woods`, `/play/k1/games/roxy/place/park` | false | true |
| `/play/k1/round/l1/bee`, `/play/k1/math/mul`, `/play/k1/code/loops` | false | true |
| `/play/k1/math`, `/play/k1/spelling`, `/play/k1/results`, `/play/k1/profile`, `/` | false | false |

- [ ] **Step 2: Run** `pnpm --filter @jade/web test -- updateScreens`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `Authed` calls `useUpdateHold(isPlaying(path))` and renders `<UpdateBar />` after `<Outlet />`.
  - `UpdateBar` owns the hourly, visible and online looks. While a version is ready on a screen that shows it, it asks `isUpdateHeld()` every second and shows only when nothing holds. Its `role="status"` element is always in the page, empty until there's an offer. It sits `sticky bottom-0`, a `.patch` with a `.key` `data-variant="go"`.
  - `ParentLayout`: an `onInput` on its `<main>` marks the current path as edited; `useUpdateHold` holds until the path changes. This is deliberately cautious: it stays held after a save on the same screen.
  - `ListEditor`: `useUpdateHold(dirty || ocrBusy)`, for words that arrive without typing.
- [ ] **Step 4: Run** `pnpm check && pnpm typecheck && pnpm --filter @jade/web test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): offer a new version on home, picker and parent screens`.

### Task 4: Browser tests and docs

**Files:**
- Create: `apps/web/e2e/update.spec.ts`
- Modify: `apps/web/playwright.offline.config.ts`, `AGENTS.md`, `DESIGN.md`

- [ ] **Step 1: Set up the tests.** Add `update` to `testMatch` and set `workers: 1`, since these tests change the build every spec shares. A helper `publish(version: string): Promise<() => Promise<void>>` adds `<meta name="version" content="…">` to `dist/client/index.html`, gives that file a new `revision` in `sw.js`, and returns what puts both back; call that in `finally`. First check that the running preview serves the changed `sw.js`; if it doesn't, have the helper restart the preview.
- [ ] **Step 2: Write the tests**, each with a new family as in `offline.spec.ts`. "Still here" is a marker set on `window`.

| Test | Assertions |
|---|---|
| offers and updates | on `/play/:id` the status reads "A new version is ready."; pressing "Update now" gives the same URL and the new `meta`; the bar is gone |
| never during a game | in Havoc Lab a version is published and found: still here, no bar after 3 seconds; back on the home, the bar shows |
| a game in another tab | home tab shows no bar while the other plays; it shows once that game is left |
| one tab updates | the other tab is still here, opens Jelly Blocks, and shows the bar back on the home |
| nobody presses it | every page closed, a new page opened: it has the new `meta` |
| no connection | version waiting, then offline: "Update now" gives the new `meta` |
| unsaved parent edits | words typed in the paste box of `/parent/lists/new`: no bar; on `/parent/settings`, the bar |
| recovery | version waiting: `window.jadeFresh()` gives the new `meta` |

- [ ] **Step 3: Run** `pnpm test:e2e:offline`. Expected: every offline, recover and update test passes.
- [ ] **Step 4: Look at the bar** on laptop, iPad and iPhone sizes, Day and Night, with a faked notch. It covers no control at the end of the page.
- [ ] **Step 5: Update the docs.** `AGENTS.md`: how updates are offered, `useUpdateHold` for any new screen that can lose work, and that a new game under `games/` is held already. `DESIGN.md`: the bar.
- [ ] **Step 6: Run** `pnpm check`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`. Expected: PASS.
- [ ] **Step 7: Commit** `test(web): cover updates in a production build`.
