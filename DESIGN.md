---
name: Jade's World
description: A kids' games portal laid out as a wall of toy boxes, a plain shell where every game is in sight at once under its own 3D logo, with Spelling, Math and Code in a Learn row below, and every letter a kid handles in a round is a maple tile checked piece by piece.
colors:
  page: "#212224"
  page-deep: "#18191b"
  page-raised: "#2c2d2f"
  page-line: "#3c3d3f"
  page-ink: "#f1f2f4"
  page-muted: "#acaeb2"
  page-pit: "#121315"
  page-day: "#eceef2"
  page-deep-day: "#dde1e7"
  page-raised-day: "#ffffff"
  page-line-day: "#cdd2db"
  page-ink-day: "#1b2130"
  page-muted-day: "#555e70"
  page-pit-day: "#d5d9e1"
  brand: "#d62c27"
  select: "#1d9bf0"
  select-day: "color-mix(in oklab, #1d9bf0 78%, black)"
  action-white: "#ffffff"
  action-ink: "#1b2130"
  vinyl: "#dfe8e3"
  vinyl-day: "#fbfdfb"
  vinyl-ink: "#12332c"
  foil-ink: "#1d2430"
  spell: "#17795e"
  math: "#5b4bc4"
  roxy: "#b8326f"
  ticket-night: "color-mix(in oklab, #b8326f 62%, white)"
  sticker-ink: "#f4fbf7"
  maple: "#f1c98a"
  maple-hi: "#f9e0b3"
  maple-lo: "#c9965a"
  maple-deep: "#a87842"
  ink: "#23180f"
  ink-soft: "#5a4630"
  marigold: "#f2b632"
  marigold-deep: "#b9820f"
  coral: "#e5553b"
  sky: "#5aa9e6"
  stone: "#9a9186"
  scene-top: "#cfe9f4"
  scene-ground: "#f4ead8"
typography:
  display:
    fontFamily: "Fredoka Variable, Fredoka, ui-rounded, system-ui, sans-serif"
    fontSize: "3rem to 3.75rem"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Fredoka Variable, Fredoka, ui-rounded, system-ui, sans-serif"
    fontSize: "2.25rem to 3rem"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Fredoka Variable, Fredoka, ui-rounded, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.3
  numeral:
    fontFamily: "Fredoka Variable, Fredoka, ui-rounded, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1
    fontFeature: "tnum"
  body:
    fontFamily: "Lexend Variable, Lexend, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  learn-line:
    fontFamily: "Lexend Variable, Lexend, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
  tile-fact:
    fontFamily: "Lexend Variable, Lexend, system-ui, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 600
    lineHeight: 1.1
    fontFeature: "tnum"
  tile-lettering:
    fontFamily: "Fredoka Variable, Fredoka, ui-rounded, system-ui, sans-serif"
    fontSize: "up to 28% of the tile on one line, 22% on two"
    fontWeight: 700
  label:
    fontFamily: "Fredoka Variable, Fredoka, ui-rounded, system-ui, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 600
    lineHeight: 1.25
  tile:
    fontFamily: "var(--tile-face, Fredoka Variable), ui-rounded, system-ui, sans-serif"
    fontSize: "0.56em of tile edge"
    fontWeight: 600
    lineHeight: 1
rounded:
  tile: "18%"
  kbd: "0.3rem"
  plaque: "0.7rem"
  field: "0.8rem"
  key: "0.85rem"
  rack: "0.9rem"
  slot: "1.1rem"
  patch: "1.25rem"
  badge-case: "1.4rem"
  game-tile: "clamp(1.1rem, 1.7vw, 1.6rem)"
  sticker: "1.5rem"
  sheet: "1.75rem"
  pill: "9999px"
spacing:
  wall-gap: "clamp(0.7rem, 1.2vw, 1.15rem)"
  home-gap: "clamp(1rem, 2vw, 1.6rem)"
  home-inline: "max(1rem, safe inset); max(2.5rem, safe inset) from md"
  home-width: "92rem"
  ring-width: "0.28rem"
  ring-offset: "0.2rem"
  corner-mark: "clamp(1.5rem, 13% of the tile, 2.4rem)"
  corner-inset: "0.6rem"
  key-min-height: "3rem"
  key-inline: "1.1rem"
  tile-gap: "10% of tile edge (min 3px)"
  rack: "0.5rem 0.75rem 0.9rem"
components:
  game-tile:
    backgroundColor: "{colors.page-raised}"
    rounded: "{rounded.game-tile}"
  tile-count:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.action-white}"
    rounded: "{rounded.pill}"
    height: "{spacing.corner-mark}"
    padding: "0 0.45rem"
  tile-quest:
    backgroundColor: "{colors.action-white}"
    textColor: "{colors.action-ink}"
    rounded: "{rounded.pill}"
    size: "{spacing.corner-mark}"
  tile-fact:
    backgroundColor: "rgb(20 23 30 / 0.85)"
    textColor: "{colors.action-white}"
    typography: "{typography.tile-fact}"
    rounded: "{rounded.pill}"
    padding: "0.4rem 0.75rem"
  tile-progress:
    backgroundColor: "{colors.brand}"
    rounded: "{rounded.pill}"
    height: "0.45rem"
  badge-case:
    backgroundColor: "{colors.page-raised}"
    textColor: "{colors.page-ink}"
    rounded: "{rounded.badge-case}"
    padding: "1.25rem"
  key-count:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.action-white}"
    rounded: "{rounded.pill}"
    height: "1.4rem"
    padding: "0 0.3rem"
  key:
    backgroundColor: "{colors.page-raised}"
    textColor: "{colors.page-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.key}"
    padding: "0 1.1rem"
    height: "3rem"
  key-go:
    backgroundColor: "{colors.page-ink}"
    textColor: "{colors.page-deep}"
    typography: "{typography.label}"
    rounded: "{rounded.key}"
    padding: "0 1.1rem"
    height: "3rem"
  key-pressed:
    backgroundColor: "{colors.page-deep}"
    textColor: "{colors.page-ink}"
    rounded: "{rounded.key}"
  key-tile:
    backgroundColor: "{colors.maple}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.key}"
    padding: "0 1.1rem"
    height: "3rem"
  key-check:
    backgroundColor: "{colors.marigold}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.key}"
    height: "3.5rem"
  key-check-disabled:
    backgroundColor: "{colors.page-pit}"
    textColor: "{colors.page-muted}"
    rounded: "{rounded.key}"
  tile:
    backgroundColor: "{colors.maple}"
    textColor: "{colors.ink}"
    typography: "{typography.tile}"
    rounded: "{rounded.tile}"
    size: "14px to 88px"
  square:
    backgroundColor: "{colors.page-pit}"
    rounded: "{rounded.tile}"
  plaque:
    backgroundColor: "{colors.maple}"
    textColor: "{colors.ink}"
    rounded: "{rounded.plaque}"
  rack:
    backgroundColor: "{colors.maple-deep}"
    rounded: "{rounded.rack}"
    padding: "{spacing.rack}"
  patch:
    backgroundColor: "{colors.page-raised}"
    textColor: "{colors.page-ink}"
    rounded: "{rounded.patch}"
    padding: "1.5rem to 2rem"
  field:
    backgroundColor: "{colors.page-pit}"
    textColor: "{colors.page-ink}"
    rounded: "{rounded.field}"
    padding: "0.7rem 0.95rem"
    height: "3rem"
  sheet:
    backgroundColor: "{colors.page-raised}"
    textColor: "{colors.page-ink}"
    rounded: "{rounded.sheet}"
    padding: "1.5rem; 2rem from md"
    width: "min(40rem, 100vw - 2rem)"
  kid-sticker:
    backgroundColor: "{colors.action-white}"
    textColor: "{colors.vinyl-ink}"
    rounded: "{rounded.pill}"
    size: "40px to 136px"
  sticker-subject:
    backgroundColor: "{colors.math}"
    textColor: "{colors.sticker-ink}"
    rounded: "{rounded.sticker}"
  foil:
    textColor: "{colors.foil-ink}"
    rounded: "{rounded.pill}"
  ticket:
    backgroundColor: "{colors.roxy}"
    textColor: "{colors.sticker-ink}"
    padding: "0.375rem 0.95rem 0.375rem 0.85rem"
  word-sticker:
    backgroundColor: "{colors.action-white}"
    textColor: "{colors.vinyl-ink}"
    rounded: "{rounded.pill}"
    padding: "0.28em 0.7em 0.32em"
  slot:
    textColor: "{colors.page-muted}"
    rounded: "{rounded.slot}"
  glass:
    backgroundColor: "{colors.page-raised}"
    textColor: "{colors.page-ink}"
    rounded: "{rounded.pill}"
    height: "3rem"
---

# Design System: Jade's World

## Overview

**Creative North Star: "The Wall of Toy Boxes"**

Jade's World is a games portal laid out as a wall of toy boxes. The kid arrives and every game is already in sight (Havoc Lab, the dress-up studio, the Sky City, Gobble Town, Jelly Blocks, Campfire Woods, Phoenix DJ Party, Squishy Studio), each a glossy 3D toy scene with the game's own moulded lettering across its foot. The one played last is first and twice the size. Below the wall, a Learn row holds Spelling, Math and Code in a fixed order, each with what's waiting written under it, and the badges beside them. Nothing is lit until the kid points at it or reaches it with the keyboard: then it wears a select-blue ring. One brand red owns the counts and the progress bars. Nothing else is on the shell. There is no texture, no paper and no decoration.

The shell has two lights and one set of token names. **Night** (the CSS default) is neutral charcoal, lit a touch from above. **Day** is a pale cool grey, a touch brighter at the top. The parent picks Auto, Day or Night in Settings, and Auto follows the device live. The tiles carry the colour: one big toy-like subject from the game on a saturated ground, edge to edge, the same in both lights. Rounds are where the quiet craft lives: maple letter tiles judged by four law colours, unchanged from before the portal. In games, the scene fills the window. Shared controls sit on glass in the corners, and each game has its own materials for scores and progress. What a kid earns keeps its material: badges are stickers, stars and streak are silver foil, tickets are berry stubs.

Scale is big and everything is in reach. On a laptop the whole wall fits above the fold, with the top of the Learn row showing under it. Motion is short: a tile springs a touch under the pointer, tiles drop and flip in rounds, and nothing loops.

**Key Characteristics:**
- A plain shell in two lights: Night charcoal, Day pale cool grey. No texture, no paper.
- A wall of square tiles in whole rows, every game at once, the one played last first and double size. Each is filled edge to edge with a glossy toy picture and carries its own 3D logo, so no caption is needed.
- A Learn row under it: Spelling, Math and Code, always in that order, each with one line of what's waiting, and a badge case beside them.
- A select-blue ring (0.28rem, 0.2rem off the corners) and a 1.025 spring only on what is under the pointer or the keyboard. At rest no tile is marked.
- One brand red for the counts and the progress bars.
- A short top bar: who's playing, the wordmark, tickets and Quests.
- "Who's playing?": each kid a big round vinyl sticker that takes the same select ring.
- Maple tiles and the four law colours inside rounds. Outside them, maple appears only in the pictures on the Spelling and Math tiles and the sign-in demo row.
- Earned materials kept: badge stickers in a subject hue or foil, silver foil for stars and streak, berry tickets.
- Fredoka for names, counts and keys; Lexend for lines; moulded 3D lettering only on tiles.

## Colors

A neutral shell in two lights, one brand red, one select blue, three subject hues, fixed white for corner marks and identity, warm maple for what is handled in a round, and four law colours that each carry one meaning.

### Primary (the shell)
Night values are the unsuffixed keys and the CSS default. The Day values (`-day` keys) replace them under `:root[data-theme="day"]` with the same variable names.
- **Charcoal Shell** (page / page-day): the shell. It is the middle of the page light and the browser `theme-color`, which is switched per light before first paint. The PWA manifest and the launch screens stay on Night's value.
- **Shell Shadow** (page-deep / page-deep-day): the html background, the foot of the page light, pressed keys, the `go` key's text, unfinished quest cards and unearned badge discs.
- **Raised Shell** (page-raised / page-raised-day): resting keys, the sheet, the badge case, the patch (at 70%), and a tile's face before its art loads. By Day it is pure white.
- **Shell Seam** (page-line / page-line-day): field borders, dividers, the scrollbar thumb, and the empty track of a goal strip.
- **Shell Pit** (page-pit / page-pit-day): where a tile goes. Empty squares, fields and the disabled Check recess.

### Secondary (brand and select)
- **Brand Red** (brand): the round count on a tile's corner (with a white 0.16rem ring), the count of quests to collect on the Quests key, the progress bar along a waiting round's tile, and the filling strip of a star goal while games are shut. White on it is 4.9:1. The same in both lights.
- **Select Blue** (select / select-day): the ring on whatever is under the pointer or the keyboard: a tile, the badge case, a quest card, a kid on "Who's playing?", a wardrobe tile. Read it as `--tone-ring`, never the raw blue: Night uses select itself (5.31:1 on the shell) and Day darkens it to select-day (4.69:1), because the raw blue is only 2.6:1 on the pale shell.
- **Action White** (action-white, shaded to #e9ecf1) with **Action Ink** (action-ink): the round corner discs on a tile (a quest, a lock) and their glyphs, and the numerals on red counts. They are fixed in both lights, because they sit on art.

### Tertiary (subject hues, maple and the four laws)
- **Spelling Green** (spell): Spelling badges and stickers.
- **Math Grape** (math): math topic stickers, the due-facts sticker and math badges.
- **Code Teal** (code, #0e6b78; Sticker Ink on it is 5.9:1): Code unit stickers and the due-puzzles sticker. Kept clear of select blue.
- **Play Berry** (roxy / ticket-night): tickets, finished quest stickers, Roxy-flavoured badges, the joystick knob and the loading drop. The ticket mark in the home's top bar reads `--tone-ticket`: the berry itself by Day (4.85:1 on the shell), lightened to ticket-night at Night (5.96:1).
- The Spelling, Math and Code tiles are pictures on a green, grape and teal ground of the same family as these hues, not fills of the tokens.
- **Sticker Ink** (sticker-ink): all text and marks printed on a subject hue. A `.sticker[data-place]` re-points `page-ink`, `page-muted`, `page-deep` and `page-raised` to it, so its contents need no special casing.
- **Maple** (maple, with maple-hi, maple-lo and the walnut maple-deep): every tile, key-tile, plaque and rack, always under a grain texture and a 172deg highlight gradient. It is never a flat fill.
- **Marigold** (marigold, bevel marigold-deep): *right*. The lower edge of a correct tile, a revealed spelling, and the Check key.
- **Coral** (coral): *wrong letter*. The tile edge plus a corner mark with an X.
- **Sky** (sky): *missing letter*. An empty square's underline plus a corner mark with a plus.
- **Stone** (stone): *extra letter*. The tile edge plus a corner mark with a minus.

### Neutral
- **Shell Ink** (page-ink / page-ink-day): all text on the shell, the focus ring, the caret, filled pips, and the `go` key's face.
- **Shell Muted** (page-muted / page-muted-day): secondary text, the lines under the Learn tiles, and empty pip rings (7.2:1 at Night, 5.6:1 by Day).
- **Vinyl** (vinyl / vinyl-day) and **Vinyl Ink** (vinyl-ink): the white rim of stickers and foil chips, and the ink on kid stickers, word labels and discs.
- **Foil Ink** (foil-ink): text on foil.
- **Walnut Ink** (ink) and **Soft Ink** (ink-soft): letters on maple, and point numbers.
- **Scene Sky and Sand** (scene-top, scene-ground): the backdrop behind every game scene, in both themes.

### Named Rules
**The One Light Rule.** Select blue marks only the thing under the pointer or the keyboard, always as a ring read from `--tone-ring`. At rest no tile is lit, and nothing on the wall is marked as chosen. Blue is never decoration, a link colour or a fill.

**The One Red Rule.** Brand red shows waiting counts and progress. It never marks an error and never appears in a round or on a tile's letters, so it can't be read beside coral as "wrong".

**The One Law Rule.** Each law colour means one thing everywhere: marigold is right, coral is a wrong letter, sky is a missing letter, stone is an extra letter. Test: if you can't finish "this colour here means ___" with its law, the colour is wrong.

**Code under the laws.** In Code the laws judge lines of a program, with the same meanings: marigold a line that worked, coral a line that went wrong, sky something missing, stone something extra. The garden itself (grass, hedges, pond, lantern light) never uses a law colour or brand red.

**The Edge-Only Rule.** Feedback colour lives on tile edges (the `--tile-edge` bevel), underlines and corner marks. It never goes on the letter or the tile face. Letter ink stays dark on every tile.

**The Mark Beside Colour Rule.** Every non-right law also carries a corner mark (X, plus or minus) and an aria-label such as "b, wrong letter". Colour is never the only signal.

**The Earned Material Rule.** Stars, streak and milestone badges are holographic silver foil, never gold or marigold, because marigold means right. Other badges are stickers in a subject hue. What games pay is a berry ticket, never foil. Free games show no wallet at all.

**The Two Lights Rule.** Night and Day share every token name. New surfaces use `page-*` colours and `--tone-*` shadows, never a hard-coded shell hex or a fixed shadow rgb. Only materials are fixed: maple, brand red, action white, vinyl and foil, and the white and dark scrims printed on tile art.

## Typography

**Display Font:** Fredoka Variable (with ui-rounded, system-ui)
**Body Font:** Lexend Variable (with system-ui)
**Tile Font:** the per-child `--tile-face`: Fredoka (default), Andika, Lexend or Atkinson Hyperlegible.

**Character:** Fredoka gives names, numerals and keys a round, toy-solid voice that reads as a game, not a worksheet. Lexend is the calm voice for the lines under the Learn tiles, sheet copy and parent screens. A game's name on its tile is not type but a logo: moulded toy lettering drawn for that game, or live Fredoka in the same finish where a kid can change the name.

### Hierarchy
- **Display** (600, 3rem to 3.75rem at md, line-height 1.05): the sign-in headline, "A game center of their own."
- **Headline** (600, 2.25rem to 3rem at md): "Who's playing?" and section heads on inner screens.
- **Tile lettering** (Fredoka 700, live): only Roxy's two tiles, set in SVG on a 400-unit square, up to 112 units on one line or 88 on two, sized down so a long name always fits. Every other tile's lettering is a picture.
- **Title** (600, 1.5rem): the kid's name in the home's top bar, "Learn", sheet titles ("Your badges · 3 of 12", "Today's quests"), and "The games", "Spelling" and "Math" on the sign-in page. "Badges" on the badge case is a step down, 1.25rem.
- **Numeral** (Fredoka 600, 1.5rem, tabular): tickets in the top bar. Every count (tile counts, foil chips, quest progress) uses tabular figures.
- **Learn line** (Lexend 500, 0.875rem, balanced, Shell Muted): what's waiting in Spelling, Math or Code, under its tile. The line that says what opens shut games is Lexend 500 at 1.125rem (1rem on a phone) in Shell Ink.
- **Tile fact** (Lexend 600, 0.85rem, tabular): the white words on a tile's dark pill.
- **Body** (Lexend 400, 1rem; 1.125rem for the sign-in lede, max 48ch): sheet copy, helper text and parent screens.
- **Label** (Fredoka 600, 1.05rem): every key label.
- **Wordmark** (Fredoka 700, 0.005em): "jade's world" as a red die-cut sticker. 36px on sign-in, 26px on the kid picker, 22px in the parent header; on the home 28px in the top bar from md, 18px in the footer below that.
- **Tile letter** (tile face 600, 0.56 of the edge): debossed, with a light lower lip and a shadowed upper lip.

### Named Rules
**The Child's Face Rule.** Every tile uses `--font-tile`, set from `data-font` on the play subtree, never a hard-coded family, so a child's chosen face reaches every tile in a round.

**The Lowercase Word Rule.** Words are shown as typed, usually lowercase. Don't uppercase or letter-space tile letters, key labels or words on labels. A game's drawn logo is a picture and may be in capitals.

## Layout

**The home (`/play/$childId`).** One column at the top of the page, at most 92rem wide and centred, that scrolls. Inline padding is 1rem, rising to 2.5rem from md; 1rem above and 1.5rem below; each side takes the safe inset where that's larger. The parts are `clamp(1rem, 2vw, 1.6rem)` apart.
- **Top bar:** the kid's sticker (44px) and name on the left; the 210px Pixel Drop wordmark in the centre from md; on the right, in this order, a key with a clock and the minutes left (only when time costs stars), the tickets as a big numeral beside a berry Ticket (not while games are Free), and the Quests key. On a phone with the timer showing, the Quests key keeps its mark only.
- **The wall:** every game, described below.
- **Learn:** Spelling, Math and Code with the badge case beside them.
- **Footer:** one key on the left, "Who's playing?" for a family with several kids or "Parents" for a family with one, and under md the 136px wordmark on the right.

**The wall.** A grid of equal square cells with a `clamp(0.7rem, 1.2vw, 1.15rem)` gap. `wallLayout` places the games in order and always fills whole rows: the first one, two or three take a double tile (two cells by two), as few as make the rows come out even, or none when only equal tiles do. It tries these column counts, best first: 5, 4, 6, 7 on a laptop or anything on its side; 4, 3, 5 on an upright tablet; 2 on a phone (40rem and under). All three layouts are worked out at once and the stylesheet picks one, so nothing is measured. With ten games that gives two rows of five equal tiles on a laptop and an upright tablet. A phone shows the first two games double and the rest in pairs.

**Wall order.** Last played first, saved per kid on the device (`jade.shelf.{childId}`). A new kid starts Squishy Studio, Havoc Lab, Roxy, Gobble Town, Jelly Blocks, the Sky City, Campfire Woods, Phoenix DJ Party, Ridgeline, Paperbloom. A game added since the order was saved goes before everything, so it's seen, and settles in once the kid plays something. The order is read on arrival and never moves while the page is open.

**Learn.** A 1.5rem heading over a five-column grid that lines up with a five-column wall: three tiles, then the badge case across two. Order is always Spelling, Math, Code, so each subject stays in the same place. On a phone it is three tiles across with the badge case full width below. Each tile has its line under it (0.625rem below): a round to finish ("Finish …: 2 of 5 done."), what wants another go, this week's list, or what the subject is.

**Shut games.** When a parent's limit has games closed, the line that says what opens them goes above everything, Learn moves above the wall, and the wall stays, greyed. The line reads "Earn 5 more stars to open the games" (with a 7rem red strip and "0 of 5 today"), "Finish a round to open the games" or "Out of play time for today". After it comes one `go` key to practice (to the round waiting to be finished, else Spelling), or, out of time, the key that buys minutes with stars.

**Arrow keys.** Every tile is an ordinary tab stop. On top of that the arrows move between tiles as they lie on the page, wall and Learn alike: sideways only along the same row, up and down to the nearest tile that way, and an edge is an edge. Home and End go to the first and last tile. With nothing focused, left or right picks the first tile, and up and down still scroll. The keys do nothing while a sheet is open or the focus is on something other than a tile. Enter or Space opens the focused tile. The badge case is not one of the tiles: Tab reaches it.

**Public homepage (`/`).** The Pixel Drop wordmark sits over a full-screen illustrated valley. The scene uses landscape and portrait WebPs in `public/landing/`, generated from the game tile artwork. A dark foreground keeps the headline and actions legible. Join uses the logo’s lime and Sign in uses ivory. Each opens a native parent account dialog. Games, Learn and For parents link to the game gallery, practice samples and parent questions. The gallery shares the game wall’s nine logos. Havoc Lab leads at double size on wide screens. Phones show three equal columns. These sections and the dialog follow Day and Night. Green and grape keycaps flank the title. The practice samples use the round components and keep answers in local component state.

**Kid picker ("Who's playing?").** The homepage valley fades into the Day or Night shell, with the Pixel Drop wordmark above the characters and Parents at top right. The centred prompt sits above round vinyl stickers with names below. The stickers shrink on short screens and phones so two players fit side by side. Hover or keyboard focus gives the sticker the select ring and scales it to 1.04. Single-child families go straight to their games.

**One kid, no picker.** A family with one kid never sees the picker: it sends them straight to that kid's home. The home's footer then carries the Parents key instead of "Who's playing?", and the parent area's way out says "Back to games".

**Rounds (unchanged).** A single centred column (max 64rem for rounds, 56rem for results) on the plain shell. The spelling round runs top to bottom: rail, Say-it disc, bee-question rack, spoken plaque, answer row with Check, then pips. The math round runs rail, Say-it, story plaque, problem row, feedback, keypad. Round screens size to `var(--vvh, 100dvh)`, so the answer row stays above the iPad keyboard. `compact` (keyboard up, or under 480px tall) tightens both rounds.

**Row fit.** Tile rows never wrap. `fitTile(width, count, max)` picks the edge as `floor(width / (n + 0.1(n - 1)))`, capped at 88px (84px for the problem row, 80px for reveal, 72px for the bank, 40px for the sign-in demo row), with a gap of 10% of the edge (at least 3px).

**Practice pickers.** Spelling, Math and Code carry the Learn tile’s logo and artwork into a wide banner under the player header. On phones the spelling progress strip moves below the picture. The suggested spelling mode uses the lime key. Each open Math topic or Code unit is one link with a subject symbol, five level pips and a lime Play control. Locked units show the previous unit’s target level.

**Inner screens.** The Spelling home, Math topic picker, results and parent area stay single centred columns on the shell (parent area max 72rem), using keys, patches, subject stickers and word labels. In a kid's play settings the limits (practice first, time that costs stars) are put away behind one "Limits" row with a chevron and a line saying whether they're on. It opens from the start when one is.

**Safe areas and targets.** Pages pad with the `*-safe-*` utilities, the larger of the spacing step and the inset read through `--safe-*`. Every key is at least 3rem tall, the sheet's Close is 3rem square, and glass orbs are 3rem. The smallest tiles are Learn's on a phone, about a third of the width (7rem on a 390px screen).

**Small screens.** The Games header uses the width left after safe-area padding. With a timer it moves the wordmark to the footer earlier, then uses two rows on narrow phones. Quests, badges, more time and profile customization share a sheet with a fixed heading and Close key above a scrolling body. Portrait phones dock the sheet at the bottom. Landscape sheets clear both side insets.

Breakpoints are Tailwind defaults: sm 640px, md 768px (gutters and padding grow), lg 1024px. The wall changes on portrait screens and again at 40rem wide and under (a phone), where Learn changes too. `short:` is a phone on its side.

## Elevation & Depth

Depth is soft and low. The shell is flat, with one gradient of light from the top. Tiles and keys sit just above it on two-part drops, and fields and pits are pressed into it. Shadows are `--tone-*` tokens, so they read in both lights: Night `--tone-drop` is `rgb(6 6 7 / 0.5)` and Day is `rgb(27 33 48 / 0.16)`. Maple keeps its own fixed highlights.

### Shadow Vocabulary
- **Game tile** (`0 0.5rem 1rem -0.4rem var(--tone-drop-deep), 0 0.08rem 0.2rem var(--tone-drop)`): the same at rest and under the pointer. No gloss is laid over it: the shine is in the picture.
- **Tile logo** (`drop-shadow(0 0.2rem 0.25rem rgb(0 0 0 / 0.35))`): lifts the drawn lettering off its picture. Fixed in both lights.
- **Badge case** (`0 0.35rem 0.8rem -0.4rem var(--tone-drop-deep), 0 0.05rem 0.15rem var(--tone-drop)`).
- **Brand sticker** (an SVG filter in `Brand`: an edge of black at 0.3, blur 0.018em, and a drop of black at 0.32, 0.05em down, blur 0.03em): both are cast by the cut line, not the letters. The faint edge keeps the white line visible on Day's pale shell; the soft drop lifts it. Fixed in both lights.
- **Counts and corner discs** (count `0 0 0 0.16rem #fff, 0 0.2rem 0.4rem rgb(0 0 0 / 0.3)`; disc the drop alone; the Quests key's count `0 0 0 0.15rem #fff`): the white ring separates the red from any art.
- **Key** (`inset 0 1px 0 var(--tone-lit), inset 0 0 0 1px var(--tone-key-line), 0 0.25em 0.5em -0.2em var(--tone-drop-deep)`). The `go` key adds a bevel of its own ink.
- **Tile** (`inset 0 -0.3em 0 var(--tile-edge), inset 0 1px 0 rgb(255 255 255 / .6), inset 0 0 0 1px rgb(120 78 34 / .12), 0 .35em .7em -.1em var(--tone-drop)`): the bevel colour is the law slot.
- **Sticker** (`0 0.55rem 1.1rem -0.45rem var(--tone-drop-deep), 0 0.08rem 0.18rem var(--tone-drop)`) and **foil** (`inset 0 1px 0 rgb(255 255 255 / .8), 0 .3rem .6rem -.25rem var(--tone-drop-deep)`).
- **Glass** (`inset 0 1px 0 var(--tone-lit), inset 0 0 0 1px var(--tone-key-line), 0 .4em 1.2em -.4em var(--tone-drop)`, over `page-raised` with a 14px blur): game-screen chrome only. By Day the glass is 72% thick; at Night it is 86% and its muted ink lightens to `#c6c8cc` (`--glass-alpha`, `--glass-muted`), because the scene behind is always daylit and shows through, and the shell's muted grey would sink under 3:1 on it. Under `prefers-reduced-transparency` it goes solid.
- **Recessed** (square and disabled Check: `inset 0 .2em .5em var(--tone-recess), inset 0 -1px 0 var(--tone-pit-lip)`; field and pressed key: `inset 0 .15em .4em var(--tone-recess)`).

### Named Rules
**The Plain Shell Rule.** The body is `--page-light` (a top-lit gradient into page-deep at Night, a brightened top by Day) and nothing else. No texture, paper, pattern or illustration goes on the shell. The colour on a screen comes from the tiles' art.

**The Grain-Not-Flat Rule.** Every maple surface stacks one of four grain textures over a 172deg gradient. A flat maple fill is a defect.

## Shapes

Corners are soft. Game tiles are squares with `clamp(1.1rem, 1.7vw, 1.6rem)` corners, clipping their art, and the badge case has 1.4rem corners. Keys are 0.85rem, fields 0.8rem, patches 1.25rem and sheets 1.75rem. Letter tiles and squares use an 18% radius at every size. Kid stickers, tile counts, corner discs, fact pills, progress bars, foil chips and glass orbs are full rounds. The select ring is an outline standing off what it marks, so it follows the corner rather than hugging it: 0.28rem wide and 0.2rem off a tile, 0.25rem and 0.2rem on the badge case, 0.3rem and 0.4rem on a kid sticker, 0.2rem and 0.2rem on a quest card.

Roxy's live letters sit at -3deg, badge stickers in the sheet cycle through -5, 4, -3, 6, -4, 3, -6, 4deg by position, and finished quest stickers, being full-width rows, sit at only -0.6, 0.5 and -0.4deg. Game tiles are square to the screen. In Tiles mode the bank's tiles are scattered at -4 to +4deg, deterministically.

## Components

### Game tile (the signature)
A square picture of the game with the game's own logo on it, used for every game and for Spelling, Math and Code. It is one button.
- **Picture:** a glossy 3D toy render, edge to edge: one big subject from the game in the upper part, mid-action, on one saturated ground, with the foot left calm for the logo. Roxy's is an empty stage with the kid's own character drawn live on it, so it is always the look they last wore.
- **Logo:** the game's name in moulded 3D toy lettering with a strong dark outline, in the game's own colours and materials, along the foot (88% wide, up to 42% of the tile tall, 5% up). It is a transparent picture. **Roxy's two tiles** set theirs live instead, because kids rename their character: Fredoka 700 with the player’s studio palette (blue for Boy, mint for Prefer not to say, berry for Girl). The public preview and berry palette use a pink gradient (#ffd9ec, #ff6fb1, #f0428f) over a #b91d66 lower edge and a thick #4d0a32 outline, turned -3deg, on one line or broken between two words, whichever is bigger. The first says the character's name, the second "…'s town".
- **Corner marks** (13% of the tile, 1.5rem to 2.4rem, 0.6rem in): top-left, a white disc with the Quests target on a game holding one of today's quests not yet done, or a lock on a shut game. Top-right, a red count with a white Fredoka 650 numeral ("99+" past 99) of words, facts or puzzles waiting, only on Learn tiles.
- **Fact pill:** white words on a dark pill in the top-right corner: today's quest in this game with how far it's come ("Gobble a bus, 0 of 1"), else a best score, finds, nights by the fire or a holiday collection. It fades in under the pointer or the keyboard. On a touch screen the first tile always shows its fact and the others keep their art clear. A shut game shows none.
- **Progress:** a red bar 0.45rem tall along the foot (0.7rem in, 0.6rem up) over a dark 60% track, for a round waiting to be finished. It is never under 6% wide, the logo lifts to 11% to clear it, and the count gives way to it.
- **Under the pointer or keyboard:** the select ring and a 1.025 scale. **Press:** 0.98.
- **Shut:** picture and logo greyed (`saturate(0.3) brightness(0.8)`) with the lock disc at full strength. It is never hidden. Pressing one shakes it once and brings the line that says what opens games into view.
- **For a reader:** the picture and logo are hidden. The button's name carries the game, its count, "a quest today", and why it's shut ("opens after practice" or "out of time"); its description says what the game is, its fact and the quest in words.

### Badge case
A Raised Shell card beside the Learn tiles, and one button that opens the badge sheet. "Badges" and "3 of 12" along the top; every badge in rows of six (3.25rem at most each), earned ones first as small stickers, square to the card, the rest as Shell Shadow squares with the glyph in Shell Muted; along the foot, all the stars ever earned beside a silver star and, once there is one, the days in a row beside a flame. This is where stars are shown on the home: the top bar holds only what games take. It wears the select ring under the pointer or keyboard and does not grow.

### Adding a game's tile
A game needs three files in `apps/web/public/tiles/`: the picture at 1024px square (`{id}.webp`), the same at 512px (`{id}-512.webp`), and the logo on a transparent ground, trimmed to a small margin and 860px wide (`{id}-logo.webp`). Both pictures are generated images, written to one pair of prompts so the wall stays one family:
- **The picture:** one big subject from the game filling the upper two thirds, a slightly low camera, chunky rounded forms, soft studio light, a one-colour ground with a soft glow, and a calmer, darker bottom third. No words, border or interface. Give it a finished tile as the reference for finish and a capture of the real game as the reference for what to keep.
- **The logo:** the exact words on one or two lines, chunky, a slight arch, one strong dark outline, in a material from the game. Give it the new picture and a finished logo as references, then check the spelling letter by letter.
- **Record it:** add both prompts to `apps/web/src/components/home/tiles-prompts.tsv`, since WebP carries none. Then add the id to `GAME_IDS` (`apps/web/src/lib/wall.ts`) and `PICTURED` (`TileArt.tsx`) and the game's name, line and fact to the home. Check it at a phone's half-width tile and beside its neighbours. The wall stays five columns from seven to fourteen games (more games go double as needed), so Learn stays lined up.

### Sheet
A native `<dialog>` in the shell's light: Raised Shell, a 1.75rem radius, up to 40rem wide, 1.5rem padding (2rem from md), over a 55% black backdrop. A Fredoka 1.5rem title sits beside a square Close key. Esc, Close or a tap on the backdrop closes it, and the tile keys stop while it's open. On a phone it sits at the bottom edge, full width, so Close is in thumb reach. The home has three: badges from the badge case, quests from the Quests key and more time from the clock key. The Quests key wears a red count of quests ready to collect.
- **Badges:** the kid's foil star and streak chips (or one line before a first star), then a three-column grid. Earned badges are 64px stickers (72px from md), foil or subject hue, placed with `sticker-place` 60ms apart. Unearned badges are a Shell Shadow disc with the glyph in Shell Muted, the label (0.875rem) and how to earn it in smaller type beneath, and "(not yet)" for screen readers.
- **Quests:** Each row leads with its game art and logo. Three segments track the day, with a wallet beside the count unless games are Free. Incomplete quests open the game while play is allowed. Ready quests have a berry face and lime Collect key, below the title on phones. A queued claim says “Waiting to sync” until the server answers. Free completions just say “Done!”.
- **More time:** minutes left today in words, what stars buy, then the buy key.

### Update bar (`UpdateBar`)
"A new version is ready." beside the "Update now" key, on solid `page-raised` with a `page-line` edge, centred and stuck to the bottom of the page above the home bar. At the end of a page it has its own room, so it never covers a control there. Only on a player's home, the picker and the parent area, never over play. Plain shell colours: it's news, not a warning.

### Wordmark (`Brand`)
The glossy lime and ivory title brings four games into the lettering. Havoc Lab’s robot holds the J, Ridgeline’s rider balances on the A, Campfire Woods sits above the W and cubes fall from the ivory O into Gobble Town’s pink hole. Both themes use the same transparent WebP. The image shrinks beside navigation and carries the accessible name Jade's World.

### Buttons (the key)
One class, `.key`, with variants in `data-variant`.
- **Shape:** 0.85rem corners, at least 3rem tall, 1.1rem inline padding, Fredoka 600 at 1.05rem.
- **Default:** Raised Shell with Shell Ink. Every ordinary action. (Markup still writes `data-variant="felt"` in places; no rule targets it.)
- **Go:** a Shell Ink face with Shell Shadow text. The one primary non-check action per view ("Create family account", "Go to Spelling", Collect).
- **Tile and Check:** grained maple, and marigold-tinted maple, only for what the speller handles in a round. A disabled Check is an empty pit recess, not a faded marigold.
- **States:** hover brightens to 1.08 (inside `@media (hover: hover)`), press translates 1px (maple sinks 0.12em), disabled is 0.45 opacity. Selected (`data-pressed="true"`) is pressed into the shell, and a toggle that's on adds an ink bar under its label.

### Kid sticker (`KidTile`)
A round white vinyl disc with the kid's initial at 0.52 of its size, and their chosen number on a foil chip (at least 22px) over the lower-right edge. 136px on the picker, 44px in the home's top bar, 40px in round rails.

### Earned materials
- **Sticker:** a printed face, a 0.35rem vinyl rim, a 158deg gloss, the sticker drop and a fixed tilt. `data-place` (spell, math, roxy) prints the subject hue with Sticker Ink. It is used for badges, finished quests, Spelling-home lists and badges, Math topic and due-facts stickers, and results' new badges. A sticker that is a link lifts 3px on hover and focus.
- **Foil:** a 118deg silver, periwinkle, lilac and mint gradient with Foil Ink and a vinyl rim. Used for stars and streak, the kid number chip, the Spelling home's progress strip and milestone badges.
- **Ticket:** a berry stub with punched sides and a dotted perforation after its mark. It is games' money.
- **Slot:** a dashed outline for something not yet earned, on the Spelling home's next badge and in Pending.
- **Word sticker and vinyl disc:** white vinyl labels for words and single facts outside a round (inner screens and the parent area).

### Tile, Square, AnswerRow, ProblemRow, Keypad (rounds, unchanged)
- **Tile:** maple, 14 to 88px, letter at 0.56 of the edge. `data-law` recolours the lower bevel and adds a corner mark (24% of the edge, at least 12px). A letter tile is `role="img"` with its law in the label.
- **Square:** recessed into Shell Pit. The active square gets a 2px ink ring, and a missing letter adds a sky underline.
- **AnswerRow:** typed tiles then squares, with a blinking ink caret bar when the speller taps back into the word, and Check or Next at its right end.
- **ProblemRow:** only numbers and the answer are tiles. Operators are ink marks drawn on the shell at 0.6 of the edge.
- **Keypad:** the only math input, a 3-column grid of maple keys (3.5rem) with a full-width Check below. It never uses a text field.
- **Code rack** (`.code-rack`, `.code-line`): a Code round's program, one maple strip a line on a walnut rack, in the system monospace, line numbers in pale walnut ink beside it. A strip is pushed in as far as its line is indented, so blocks read as steps. The laws go on a strip's lower edge with the same corner marks as tiles (coral X for the line that went wrong, sky plus for something missing, stone minus for something extra) and an underline under the span when there's one; a solved program turns every edge marigold. The line running now on the board wears the active square's ink ring. The toolbox's snippets are maple keys in monospace; Run is the Check key.
- **Plaque and rack:** maple for a spoken definition or a story, and a walnut shelf for bee questions and results scoreboards.
- **Pips:** five 9px mastery dots, filled in ink with empty dots as Shell Muted rings.

### Inputs / Fields
Recessed into Shell Pit, with Shell Ink text, a 1px Shell Seam border, 0.8rem corners and at least 3rem tall, at 16px or more so iOS doesn't zoom. Selects draw a muted chevron (one per light). Focus is the global ink outline at a 1px offset. Spelling fields turn off autocorrect, autocapitalize and spellcheck.

### Navigation
The parent header pairs the 184px wordmark with Home, Lists, Players, Friends, Settings and an admin-only Admin link. The active section uses an ink pill. On small screens the icons sit above the labels. The exit locks the parent area and reads Back to games for a family with one player or Who’s playing? for other families.

**Family overview (`/parent`).** The reading robot illustration in `public/landing/reading.webp` adapts the homepage valley. Add a child leads until a profile exists, then New list takes the lime action. Your family shows lifetime practice totals and links to each child’s progress and play settings. This week holds spelling lists and the past lists control. Lists jumps directly there. Grade packs expand below, with the family’s grades first.

**Family pages.** Players groups Kids and Parents, and pairs each player sticker with assigned spelling lists and enabled math topics. On phones the actions sit below the name. Progress keeps a child switcher above the practice totals for families with more than one player. Friends uses the Campfire Woods island and logo to show where invitations work. Settings shows the Learn shelf in each appearance preview and keeps both PIN fields together.

### Game screens
- **Finish:** a thing shines only if the real one would. Plastic, metal, glass, water, jelly, shoes and jewellery are glossy, with small crisp highlights from the upper left; wood has a soft sheen; leaves, stone, soil, cloth, fur, walls and ground are matt. Campfire Woods is matt but for its water and glass. Roxy and her pets go further: skin, hair, knit, denim, leather, metal and gems each look like themselves, with seams, cuffs and stitching modelled, and fine texture that shows only close up. Edges are rounded and colour stays saturated. `@jade/gloss` holds it.
- **Sky City map:** six floating islands over a painted golden-hour skyline, three across or two on an upright screen. Each is a cut-out render of the real place with its name in the player’s studio lettering, then what's there and, where things are hidden, five recessed slots. Islands bob gently and grow under the pointer.
- **Sky City places:** one open-cornered room on a floating island, in pearl, one pastel trim for each place (coral, mint, lilac, sky-blue, teal, cream) and brass. Everything is glossy vinyl. A shelf along the foot holds Things and Friends as round-cornered chips. A white ring marks where a drag will land.

The scene fills the window on the `--scene-top` to `--scene-ground` sky, always daylit. Chrome floats small in the corners on `.glass`: a back orb and the masthead top-left, 48px orbs top-right, the prompt and actions bottom-centre, the status bottom-right, and a floating glass panel. The masthead is the game's own logo (`GameLogo`), the only thing printed straight on the scene: its dark outline and a soft drop shadow let it read on a daylit park, Campfire Woods at night or a stage a kid painted navy. Roxy's world (the studio, home, town and each place) sets its names in live lettering using the player’s studio palette. The name and the eyebrow are spoken, never shown as text. The logo is 6.5rem tall while playing (5rem on an upright iPad), and 10rem on a game's start screen (18rem wide in the middle of the top on an upright iPad); on a phone it is 3.25rem beside the back orb while playing, and on the start screen of an upright one it sits across the middle, up to 20rem wide. It takes the width the corner keys leave and steps aside under 4.5rem, where only a reader hears the name; the keys never wrap. Keyboard hints sit on glass. `.eyebrow` (0.75rem uppercase) is only a tray or group label, like Jelly Blocks' Hold and Next.

**The kid's page.** Their character, name and favorite game share a card with a brand red level bar and the next unlock. On smaller screens the trophy count beside their name jumps to the collection. Games with new trophies come first, each with its own logo, best and trophy count. Earned only hides unfinished goals and keeps the fourth trophy’s foil finish. Frames and titles open in a sheet: a frame is a ring just outside the kid's sticker, never gold (marigold means right) and never foil (foil is practice), and one not open yet is dimmed with the level that opens it. An earned trophy is a round printed sticker in the game's hue, the last of each four in foil; one not earned is a dim disc that says how to get it and how far along it is. Badges from Learn come last, square, so the two never mix.

**Opening a game.** The tile grows into the launch picture over 520ms. Its original lettering settles 80ms later, below the picture in portrait or alongside in landscape. Three lime pixels bounce beside the loading message. At 48rem and up, the image stays within 75% of its source width over a blurred wash. The screen fades out over 320ms when ready. Reduced motion keeps only the fades.

**Starting play.** Gobble Town, Campfire Woods, Jelly Blocks and Phoenix DJ Party use a dark, game-coloured panel along the bottom. Keep the objective and any speed or island choices together. The lime Start key stays within reach while longer lists scroll. Ridgeline pairs Drop in with the selected trail. Havoc Lab, Squishy Studio and Roxy open directly into their tools.

**During play.** Keep gauges out of the path of the rider, falling pieces and notes. On short screens, shorten the leaderboard or move feedback beside the action. Keep touch targets clear of the controls and the screen edges. A meter should follow the same value that drives gameplay.

**Pause and results.** The shared glass menu pairs the game logo with the Paused heading. The lime key resumes play or keeps the current go at restart confirmation. Sound, instructions and All games stay available. The menu uses two columns on short screens. Ridgeline keeps its trail controls. Gobble Town, Jelly Blocks and Phoenix DJ Party put the score and round details beside the rewards on wide screens. On phones in portrait the rewards follow the score. The results scroll independently above Play again and All games. The suggested game shows its tile and logo, which both grow into its loading screen.

**Roxy's studio.** Eight drawers (the catalog's Makeup folds into Face and Gems into Extras), one Tab stop with arrows, Home and End between them; on an upright phone they're one row that scrolls sideways. In each drawer the kid's own things come first, then the locked ones, each locked tile carrying a dark pill with a Ticket glyph and its price (a Gift glyph for a holiday gift). Wardrobe tiles have three states: under the pointer or the keyboard, the select-blue ring, as on the wall; worn, an ink ring and a check; a locked thing being tried on, a dashed ink ring. A two-colour item labels its grids "Main colour" and "Second colour". Trying a locked thing opens a prompt stuck to the foot of the panel, so the kid keeps their place, and a short wallet offers "Go to town" beside "Not now". The action bar is one row: a Pose key (its poses on a small glass row above it), Undo, Surprise me, Save look; Save is off while a locked thing is worn or the look is already saved. Saving flashes the stage white once (none with reduced motion) and says no one else in Jade's World has this exact Roxy; a twin of the kid's own saved look says so, rather than blaming someone else.

### Motion
- **Tile spring** (transform 260ms `cubic-bezier(0.34, 1.56, 0.64, 1)`, outline colour 120ms ease-out): the ring snaps on while the tile overshoots a little to 1.025. The kid picker's ring uses the same spring to 1.04.
- **Fact fade** (opacity 160ms ease-out): the pill on a tile.
- **Shut nudge** (tile-nudge, 360ms ease-out-expo): a shut game shakes once when pressed, and the page scrolls to the line that opens games, smoothly unless reduced motion.
- **Rounds:** tile-drop (240ms), tile-flip (420ms cascade, 55ms per tile), tile-nudge (360ms), tile-land (420ms), all on ease-out-expo `cubic-bezier(0.16, 1, 0.3, 1)`.
- **sticker-place** (320ms): earned badges in the sheet and on results.
- **Reduced motion:** a tile doesn't scale, spring or shake (the ring alone marks it), and the scroll to the line jumps. A global rule cuts every animation and transition to 1ms with no delay.

## Assets and provenance

Every shipping raster and its source:
- **Tile pictures** (`apps/web/public/tiles/{havoc,roxy,gobble,jelly,town,woods,phoenix,spelling,math,code}.webp`, each with a `-512.webp`): generated images, 1024×1024 and 512×512 WebP (havoc is 720×720 at the larger size), committed 2026-12-28. The prompt for each is in `apps/web/src/components/home/tiles-prompts.tsv`. Most were also given a capture of the real game or round to keep its subject true (roxy, a bare stage, was not); havoc is the earlier illustration based on the lab bot's helmet, re-encoded. They replaced captures from the games.
- **Tile logos** (`{havoc,gobble,jelly,woods,phoenix,spelling,math,code}-logo.webp`): generated lettering on a transparent ground, 860px wide, prompts in the same file.
- **Roxy's tiles:** `roxy.webp` is an empty stage. The character on it is the kid's live SVG look (`RoxyFigure`, viewBox `10 14 380 380`, without its background), and both tiles' lettering is live SVG text (`LiveLogo`).
- **Title and icons** use artwork generated from the four games’ shelf tiles. The Pixel Drop artwork in `docs/brand/variations/pixels.webp` ships as a 1080 × 360 WebP at `apps/web/public/jades-world.webp`. Its companion robot J lives in `apps/web/scripts/brand/robot-j.webp`. Run `sh scripts/icons.sh` in `apps/web` to regenerate the favicon and PNG icons.
- **Launch screens** (`public/splash/*.png`): from `scripts/splash.mjs`, the robot J tile at 30% of the short side on the Night shell gradient (#28292c → #212224 → #18191b). They are rendered with rsvg-convert and quantised to 256 colours, undithered, with ImageMagick.
- **Textures:** maple grain is authored SVG `feTurbulence` in `index.css`. Town props and pets are generated 3D models documented in `docs/games/roxy.md`, not shell rasters.

## Do's and Don'ts

### Do:
- **Do** put the select ring on whatever is under the pointer or the keyboard, and on nothing at rest. Test: with the pointer away and nothing focused, there is no blue on the wall.
- **Do** fill a tile edge to edge with a toy-style picture of something really in its game, under the game's own logo, and record its prompt.
- **Do** keep the wall in whole rows, with every game in sight and no sideways scrolling.
- **Do** set a name a kid can change as live lettering, sized to fit, never as a picture.
- **Do** use brand red only for counts and progress.
- **Do** put feedback colour only on tile edges, underlines and corner marks. Test: with the law colours desaturated, every judged tile still shows its mark and its aria-label names the law.
- **Do** keep maple to rounds, the pictures on the Spelling and Math tiles, and the sign-in demo row. Those are hidden from readers, and their letters are never pressed.
- **Do** print stars, streak and milestone badges on silver foil, and other earned badges as subject-hue stickers.
- **Do** colour new surfaces with `page-*` tokens and `--tone-*` shadows, and check them in both Day and Night.
- **Do** keep text on brand red and on subject hues at 4.5:1 or better at its size.
- **Do** end the sign-in demo wall on whole rows, like the real one.
- **Do** put hand-written `:hover` rules inside `@media (hover: hover)`, and give tiles, keys and stickers `touch-action: manipulation`.
- **Do** pad pages with the `*-safe-*` utilities and read insets through `--safe-*`.
- **Do** size answer tiles through `fitTile` and round screens to `var(--vvh, 100dvh)`.
- **Do** render tile letters in `--font-tile`.
- **Do** check each new animation under `prefers-reduced-motion`.

### Don't:
- **Don't** put texture, paper, patterns or illustration on the shell.
- **Don't** use select blue as decoration, a link colour or a fill, or read the raw blue on a themed surface where `--tone-ring` belongs.
- **Don't** use brand red for errors, warnings or anything in a round. Errors are a Shell Shadow bubble.
- **Don't** use marigold for a generic primary action or a reward. Marigold means right.
- **Don't** use coral, sky or stone for anything except wrong, missing and extra letters.
- **Don't** tint a tile face or colour a letter's ink to show feedback.
- **Don't** fill maple flat or use raster wood on a tile, key or rack.
- **Don't** hide a shut game. Grey it with a lock and say above it what opens it.
- **Don't** caption a game's tile or print a screenshot on it. Its logo is its name.
- **Don't** hard-code a Night hex or a fixed shadow rgb on a themed surface.
- **Don't** let the answer row wrap onto two lines.
- **Don't** add looping motion, confetti or particle effects.
- **Don't** name any outside site, console or game that this or any game was modelled on, in UI, code or docs.
