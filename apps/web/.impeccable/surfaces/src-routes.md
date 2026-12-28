---
version: 1
slug: "src-routes"
primary_target: "src/routes"
related_targets: []
---

# Surface: Jade's World app (play, Roxy, parent)

Scope: the whole SPA in apps/web. The kid surfaces (sign-in page, kid picker, the home) carry the wall of games most strongly. Rounds and game screens keep working as they are and inherit the shell quietly. The parent area uses the same shell at lower intensity.

Visitor mode: Operate (the sign-in page is Persuade).
- Kids (8–11) pick a game from the wall, or Spelling, Math or Code from the Learn row, collect, and style Roxy.
- Parents load lists and check progress; accounts stay (no guest play).

Constraints:
- Laptop or iPad first, iPhone too; WCAG AA; no timers.
- Kids must not find it babyish.
- Rounds stay quiet; maple tiles and the four law colours stay in rounds.
- Appearance: Auto follows the device's prefers-color-scheme. Parents can force Day or Night in Settings.
- Never name any outside site or console this was modelled on, in UI, code or docs.

## Direction contract

Scope: a games-first redesign of the home (/play/$childId), its tile art, the sign-in page's demo, and the way in for a family with one kid. Rounds, game screens, the kid picker's look and the parent area's look stay.

THESIS: You arrive and every game is already in front of you, each with its own logo, like a wall of toy boxes. It refuses the console menu's one lit tile and sideways shelf, and the grid of screenshots with captions.

OWN-WORLD: The plain shell stays (Day: pale cool grey; Night: charcoal), so the logos carry all the colour. Each tile is a glossy 3D toy scene on a saturated ground with the game's own moulded 3D lettering across its foot. Brand red owns the wordmark, counts and progress. Fredoka for names and counts, Lexend for lines. Roxy's two tiles take live pink lettering in the same family, because kids rename her, and the first shows the kid's own character.

STORY: The game played last is first and twice the size. One press plays it. Below, Learn: Spelling, Math and Code, each saying what's waiting, with the badges beside them.

FIRST VIEWPORT (/play/$childId): Top bar: the kid's sticker and name left, wordmark centred, tickets and Quests right. Then the wall: on a laptop five columns, one double tile and six singles in two whole rows. "Learn" and the tops of its tiles show at the foot.

FORM: A wall, code-led. The user chose the glossy toy art, the 3D lettering and each picture from drafts shown in place. Signature interaction: the wall re-packs around whatever was played last, always in whole rows (`wallLayout`).

LIMITS: Games shut by a parent grey out with a lock; what opens them goes on top, and Learn moves above the wall.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance (`src/components/home/tiles-prompts.tsv`; WebP holds no embedded prompt)
