# Offering a new version

Approved 2026-12-30.

**Why:** the app reloads itself the moment a new version has downloaded, even in the middle of a game, and an app left open
doesn't look for one regularly. Updates should reach every device without ever interrupting play.

## Approaches

- **Ask, on the build's existing service worker (picked):** Workbox still makes the worker, with its checksums and caches; it
  now waits, and a small watcher of ours finds, offers and applies versions.
- **The PWA library's own prompt helper:** less code, but it can stop listening after an update that failed to install, and it
  reloads every open tab, one with a game in it too.
- **A hand-written service worker:** full control, but it would replace checksums and offline caching that already work.

## Behaviour

- **The bar:** "A new version is ready." and **Update now**, for everyone, on a player's home, "Who's playing?" and the
  parent area. Pressing it shows "Updating…", then the same screen comes back in the new version.
- **Never during play:** no bar and no reload while any tab on the device has a game or a practice round open, or a parent
  edit that may be unsaved. One tab updating never reloads another; that tab is offered the update itself.
- **Looking:** on opening, on coming back to the app, on reconnecting, and every hour.
- **Nobody presses it:** the new version starts the next time the app is fully closed and opened.
- **A release that can't start:** the page's recovery reload (`jadeReload`, "Try again") takes a waiting version first, so a
  fix still gets through without the bar.

## Constraints

- Offline opening, checksums and the caches stay as they are. Without service workers or Web Locks the app works as before.
- The bar follows DESIGN.md: shell tokens, no colour-law colours, 44pt target, safe areas, spoken as a status.

## Known limit

The version already on a device doesn't have the bar, so the release that adds it may need one full close and reopen.

Out of scope: release notes, version numbers, forcing an update.
