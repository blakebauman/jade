# Game menus Implementation Plan

**Goal:** every game pauses, mutes and ends the same way, and Havoc Lab joins in with quests and tickets.

**Architecture:** one mute store every game's `sound.ts` listens to; one `PauseMenu` that `GameScreen` lays over an inert screen; one `GameResults` for games with rounds. Havoc Lab has no end of a go, so it pays at daily point goals, once each.

**Spec:** `docs/superpowers/specs/2026-12-28-game-center-design.md` (goal 1)

## Review Focus
- Muting in one game, then opening another without a reload: it's muted too.
- Start again from a pause: a fresh go, with nothing paid for the old one and no old song still playing.
- Play time running out with the pause menu open: the time-up sheet covers it.
- Points scored in Havoc Lab while games are Free never pay later.
- A daily Havoc goal reached on two devices pays once.

### Task 1: one sound setting
- `apps/web/src/lib/gameSound.ts`: `isMuted()`, `setMuted(m)`, `onMute(cb): () => void`, `useMuted(): [boolean, () => void]`; key `jade.games.muted`.
- Each `components/{gobble,jelly,phoenix,roxy,woods}/sound.ts` follows it; `components/play/SoundOrb.tsx` is the one mute button.
- Test: `lib/gameSound.test.ts`, muting from one game's module mutes the others.

### Task 2: Havoc Lab's rules (core)
- `packages/core/src/havoc.ts`: `HAVOC_GOALS`, `havocGoalsMet(before, after)`, `havocGoalKey(day, goal)`.
- `quests.ts`: event `{ game: "havoc"; points; combo }` and its quests.
- Tests: goals crossed once, keys the earn route takes, quests count.

### Task 3: PauseMenu and GameResults
- `components/play/PauseMenu.tsx`: Carry on, Start again (asks first), Sound, How to play, Games; P or Escape carries on.
- `components/play/GameResults.tsx`: headline, score, best, tickets, quests, another game to try (`nextUp` in `lib/games.ts`, tested).
- `GameScreen` takes `menu`, over everything else, which goes inert.

### Task 4: every game uses them
- Gobble Town, Jelly Blocks, Phoenix DJ Party (also between songs), Campfire Woods (no Start again: the island is kept), Havoc Lab (a Menu key; its own pause stays its build mode).
- e2e in each game's spec: open the menu, Start again, results suggest another game; Havoc Lab pays its first goal.

### Task 5: docs, all checks, screenshots on laptop, iPad and iPhone both ways, PR
