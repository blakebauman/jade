# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

- **Scaffold:** a pnpm and Turborepo monorepo modelled on `~/Sites/projects/memoturn`.
- **Frontend:** a React 19 SPA built with Vite 8 and TanStack Router, styled with Tailwind v4.
- **Backend:** one Cloudflare Worker serves both the static assets and a Hono API.
- **Cloudflare services:**
  - D1 through Drizzle for data.
  - R2 for cached speech audio.
  - Workers AI for text-to-speech, photo OCR and example sentences.
  - A Durable Object per family for the Campfire Woods island.
- **Auth:** Better Auth for parent accounts.
- **Offline:** a PWA with an IndexedDB queue so rounds work without a connection. A family signed in on the device can open the installed app offline.

## Users

**Primary: the child.** In spelling they're the speller; the UI calls them kids.
- Built first for one 4th grader, who was 9 in October 2026. The design, content and games grow with that child: pitch them at that age now, not younger, and let them get older as the child does.
- **Coed:** Jade's World is for boys and girls alike. Copy never assumes the kid's gender: it says "your kid", "they" or the kid's own name. The dress-up character is called Jade until the kid picks a name.
- Aged 8–11, in the middle grades.
- Practices on a family laptop with a physical keyboard, or on an iPad using touch, the on-screen keyboard, or a keyboard case.
- Usually practices at home after school, or before a class spelling test, a spelling bee or a math quiz.
- **Spelling:** learn this week's words well enough to spell them from hearing them alone, the way a real bee works.
- **Math:** get times tables and division facts fast and sure, and handle mental math, fractions, decimals and word problems at the right level.
- **Code:** learn to write real Python, from one command a line to loops, variables, choices and their own functions.

**Secondary: the parent.**
- Signs in, sets up child profiles, and loads word lists. Lists come from the school sheet (pasted, CSV, or a photo) or from built-in grade packs.
- Chooses each child's math topics and times tables, and can nudge a math level if it feels too easy or too hard.
- Decides, per child, how games and learning meet: games earn their own tickets or are free, and can be linked so stars pay in games, games open after today's practice, or play time costs stars.
- Checks which words and facts are still causing trouble.
- The parent is the account holder. The child never manages credentials.

**Siblings:** a family can have more than one child profile.

## Product Purpose

Jade's World is a kids' games portal with practice built in. Its home is a wall of games, every one in sight with its own logo, the one the kid played last first and biggest. Below it is a Learn row with Spelling, Math and Code, which share rounds, saving, rewards and voice.

**Spelling** works the way a spelling bee works:
1. Hear the word.
2. Ask for the definition, a sentence or the origin.
3. Spell it.
4. Find out exactly which letters went wrong.

Success means the child spells the week's list correctly and without help. Missed words keep coming back through spaced review until they stick.

**Math** reads each problem aloud and lays it out as tiles; the child answers on an on-screen keypad. A first miss gets another go. A second miss shows the answer, how to get it, and a picture where one helps (a dot array for a fact, fraction bars for fractions). Levels adjust on their own, and missed times-table and division facts come back through the same spaced review as words.

**Code** has the child write real Python to steer Tuck the turtle round a small garden: to the flag, picking seeds, lighting lanterns, drawing with a chalk pen. Each puzzle's goal is read aloud; the child builds the program from a toolbox of maple keys (or types it on a keyboard), presses Run and watches Tuck act it out line by line. A run that goes wrong stops on the line that did it and says why in plain words; there's no failing, only another run. Puzzles ask the child to write, fix a bug, read code and predict where Tuck ends up, draw, and make code shorter with a loop. Six units open in order (Steps, Numbers, Loops, Names, Choices, Recipes), each with levels that adjust on their own, and tricky puzzles come back in a new garden through spaced review. Every program is valid Python.

**Play** is pure play, never built on the kid's lists, facts or practice: Havoc Lab, a physics sandbox; Squishy Studio; a dress-up studio and the Sky City, a dollhouse in the clouds; Gobble Town; Jelly Blocks; Phoenix DJ Party, a rooftop rhythm game; and Campfire Woods, a block island the family plays on live, with linked friends. Three daily quests run across the games. Games pay their own tickets; how play meets practice is the parent's choice.

## Positioning

- Practice is audio-first and follows real bee etiquette: say again, definition, use it in a sentence, origin.
- Feedback marks each letter as right, wrong, missing or extra, rather than a bare right or wrong.
- Parents can load the actual school list in seconds, including from a photo of the worksheet.
- Math adapts per skill from accuracy and pace, with no clock, and explains every missed answer.
- Play is a real reward world kept apart from practice, and the parent sets the terms: free, earned by practice, or bought with stars.

## Operating Context

- Short sessions of 5–15 minutes: a list of 10–25 words, repeated across a week, or a math round of about 10 problems.
- The parent sets up lists and math topics once, and the child starts on their own. An only child lands straight on their games; two or more pick themselves on "Who's playing?" first. Then they pick a game from the wall, or Spelling, Math or Code from the Learn row.
- A round can be stopped and picked up later; answers are saved as they're given.
- Audio is essential, so the device's speakers or headphones are on.
- **iPad is a first-class target:**
  - iPadOS Safari, and the app installed to the Home Screen as a PWA.
  - Portrait and landscape.
  - When the on-screen keyboard is up it covers about half the screen, so the word, the audio controls and the input must stay visible above it. Math and Code never open it: the keypad and the code toolbox are the only inputs.
  - iOS only allows audio after a tap, so every round starts with a tap.
- **iPhone works too:** the family's phone, in Safari or installed. Nothing sits under the notch or the home bar, the rounds fit a phone on its side, and the keyboard covers about half the screen there as well.

## Capabilities and Constraints

**Spelling modes:**
- **Bee:** hear the word and type it.
- **Learn:** study the word, its syllables and meaning.
- **Tiles:** build the word from letter tiles.
- **Review:** Leitner spaced repetition over missed words.

**Math topics:**
- **Times tables:** multiplication and division facts, from the tables the parent picks (2–12).
- **Mental math:** add, subtract and multiply in your head, including mixed and multi-step problems.
- **Fractions & decimals:** equivalent fractions, simplifying, decimals and comparing. Equivalent answers count unless the task asks for simplest form.
- **Word problems:** short authored story problems, read aloud.
- **Facts review:** Leitner spaced repetition over missed times-table and division facts.
- Each skill has levels 1–5. A skill moves up after 5 of the last 6 answers are right first time and mostly fluent, and down after 2 misses in the last 4.

**Play** (games pay their own tickets, except Squishy Studio and Paperbloom, which pay none; nothing in Play is about spelling or math):
- **Havoc Lab:** a physics sandbox: build machines, fling a robot and set off chain reactions for a score. It pays tickets at three chaos-point goals a day.
- **Paperbloom** lets kids color a page, lift its shapes into a 3D picture and keep it in a gallery on this device.
- **Squishy Studio:** mix, knead and dress a squishy, then feed, wash and play with it. No score and no tickets: it's for making.
- **Dress-up studio:** clothes, pets, holiday collections and saved looks no one else has.
- **Sky City:** a digital dollhouse of six floating places. Pick anyone up and put them anywhere, hand them things, mix things in machines, open secret rooms and decorate the loft. It all stays where it was left. Three places hide five finds each.
- **Gobble Town:** steer a hole through a toy town, swallow what fits and grow, against computer players, two minutes a go.
- **Jelly Blocks:** falling blocks in a jar, made of wobbling jelly, at a slow, medium or fast start.
- **Campfire Woods:** a first-person block island per family: dig, build and keep the campfire fed through the night, live with family and linked friends (no chat, four emotes).
- **Phoenix DJ Party:** DJ a sunset rooftop party, three songs a set: pick the record a guest asks for, then hit notes on the beat in four lanes to fill the dance floor, and make the Phoenix rise for a Fire Drop. Chill, Party or Wild.
- **Daily quests:** three a day, one from each of three games.
- **Parent settings per kid:** Free, tickets only, stars that pay too, games that open after today's practice goal, or play time bought with stars. While time is metered, a parent can also give 10 minutes.

**Word import:** paste, CSV, photo OCR (reviewed before saving), and built-in grade packs (Dolch K–3, plus curated 4th and 5th grade lists).

**Voice:** Deepgram Aura-2 through Workers AI, cached per word. The browser's `speechSynthesis` is the fallback.

**Dictionary data:** Free Dictionary API, Merriam-Webster Elementary when a key is configured, and Workers AI for kid-friendly sentences when neither has one.

**Rewards:** stars per word or problem and per round, daily streaks, and badges, shared across the subjects. Stars are a record of practice. Games pay their own tickets, spent only in games; stars spend there only if a parent links them.

**Terminology:**
- "subject" is spelling, math or code.
- "unit" is a Code area (Steps, Numbers, Loops, Names, Choices, Recipes); "puzzle" is one Code problem; Tuck is Code's turtle.
- "round" is one pass through a list, or one set of math problems.
- "list" is the parent's word list.
- "pack" is a built-in list.
- "topic" is a math area the child picks from; "skill" is what a level belongs to.
- "fact" is a times-table or division fact.
- "review" means words or facts that are due.
- "kids" is the parent-facing word for child profiles.
- "place" is somewhere in the Sky City: the loft, park, pet shop, school, café or station.
- "tickets" are what games pay and cost; "stars" are what practice earns.
- "look" is a saved outfit (never "avatar", which is the number on a kid's tile).

## Brand Commitments

- The name is **Jade's World**.

## Evidence on Hand

- There are no testimonials, users, metrics or school partnerships. Future work must not invent any.

## Product Principles

1. **The word or problem is the hero.** During a round the only things on screen are listening, answering and feedback. Everything else waits.
2. **Mistakes teach and never punish.** Every miss shows the correct answer and what went wrong: the exact letters in spelling, the working in math. The language is encouraging. There are no timers, lives or fail states.
3. **Bee-authentic.** Support the questions a speller may ask at a real bee, and phrase them the same way.
4. **Parent-light.** Getting a real school list into the app should take under a minute.
5. **Progress the child can feel.** Stars, streaks, "words mastered" and "facts mastered" should reflect real learning, not time spent.
6. **Never lose practice.** Answers are saved as they're given, wait on the device when offline, and are never silently discarded.

## Accessibility & Inclusion

- WCAG 2.2 AA.
- Fully keyboard-operable, since typing is the primary input on a laptop. Math takes digits and symbols from a physical keyboard as well as the on-screen keypad.
- Fully touch-operable with targets of 44pt or more, since touch is the primary input on an iPad.
- Respects `prefers-reduced-motion`.
- Every audio cue has a visible equivalent.
- A per-child choice of font, including Lexend and Atkinson Hyperlegible.
