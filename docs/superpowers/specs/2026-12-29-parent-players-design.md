# Parents as players

Approved 2026-12-29. Lets a parent play as themselves, with their own progress, while the parent area stays about the kids.

## Approaches

- **A role on the player record (picked):** `children.role` is `kid` (the default) or `parent`. Saving, stars and every game work unchanged.
- **A separate parent player:** every table and game would need a second kind of player.
- **New labels only:** a parent would still count as a kid for lists, grades and limits.

## Behaviour

- **Players page** (was Kids, still `/parent/kids`): Kids and Parents groups; "Add a player" asks kid or parent; the editor can switch an existing player. Switching keeps all progress, the stored grade and the stored play settings.
- **Parent players:** no grade shown. Games are always open and free, whatever `child_play` holds. Voice, letters, spelling and math settings stay.
- **Back to kid:** the stored play settings apply again. If they aren't free, whatever the player is using becomes theirs, as when a parent turns Free off.
- **Order:** kids, then parents, everywhere players are listed.
- **Lists:** a new list goes to an only kid by default, whether or not parents play. A parent is only given a list by choice. In the editor an only kid starts chosen on a new list. Trouble words made from a parent's progress go to that parent.
- **First kid:** takes lists nobody has, even when a parent player was added first. A parent player never takes them.
- **Family overview:** the count, Your family and the grade order of packs use kids only. Who a list is for shows everyone.
- **Not a permission:** a parent player gets nothing past the PIN.

Out of scope: adult-level spelling or math, and linking a player to the signed-in account.

## Plan

1. API (`packages/core`, `packages/db`, `packages/api`): schema, migration, `playRow`, list defaults, tests in `packages/api/test/players.test.ts`.
2. Web: `isParent` in `lib/api.ts`, Players page, overview, list editor, progress, nav; `apps/web/e2e/players.spec.ts`.
3. AGENTS.md and DESIGN.md, then check, typecheck, test, e2e.
