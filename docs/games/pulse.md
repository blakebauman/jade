# Pulse Foundry

Play from the wall at `/play/$childId/games/pulse` or run `pnpm --filter @jade/pulse dev` on port 5196. Both use the same React component from `apps/pulse`. Run `pnpm --filter @jade/pulse test:e2e` for the standalone game and `JADE_LOCAL_ONLY=1 pnpm test:e2e pulse.spec.ts` for the wall.

Tap the pads or press D, F, J and K as notes reach the line. Match the symbols on the notes and pads. Keep striped tails pressed until they drain and hit the two ends of a white link together. The dial tracks the multiplier and each of the ten lights below the streak represents a remaining retry. A missed note gets a retry. Ten misses end the performance. Lessons alternate listening with playing. Free Play and the pack editor let kids make and record beats.

The web route loads the component on demand inside GameScreen. The save key is `jade.pulse.v1.{childId}`. The shared sound switch controls game audio. Leaving or running out of play time unmounts the instrument.

Performance stars stay in the game. Each star earns five tickets unless games are Free. Each starred performance adds ten points toward the kid’s level. The profile counts starred performances, best score, best streak, best star rating and time played. Trophies reward the first star, a 12-note streak, five starred performances and a three-star performance.

The step sequencer in Free Play has 16 steps. It shows four at a time on phones, eight on tablets and the full bar on wide screens. Quantized recordings fill the same editable steps. Recording with Quantize off keeps the original tap timing. Undo restores up to 32 edits per deck while the studio stays open. Each deck has its own kit, step rows and recorded taps, with one shared tempo. Both decks play together. Live tempo changes preserve their position in the bar. Clearing one deck leaves the other running. Editing a step or kit replaces queued hits with an 8 ms guard for audio already reaching the device. If the tab loses focus or the audio context is interrupted, both decks pause together and recording disarms. Resume continues the pattern, while Reset playhead returns to the beginning. The loop, tempo and custom kit stay on the device.

The audio context drives all transport positions in milliseconds. A chord or hold commits as one group. A retry preserves the score and multiplier at the start of that group and clears the clean streak that powers the stage. A pause during a hold cues that group again on resume. The sound and visual offsets in Settings are shared by profiles on that device.

The HUD labels the ten retries and marks the last two with diamonds. A player must finish with at least 35% for a star. Results count missed beats, wrong pads, incomplete pairs and early releases separately. The histogram includes completed notes only. The practice button plays a one-bar lesson for the most frequent miss. These short drills give no permanent rewards and return to the original song.

Free Play maps its twelve pads to the keyboard number row from 1 through 0, minus and equals. Space and Enter activate focused pads. Deck undo includes changes of sound pack. The step sequencer keeps the step numbers visible above the scrolling rows. The custom pack editor keeps the draft and up to 32 previous edits in per-profile session storage until the pack is saved or the tab closes.

Outlined notes demonstrate the lesson. The player echoes the solid notes. Both share the same timing, links and hold lengths. After a miss, the rewind gives a short hint for that specific attempt. The results tip addresses the most frequent mistake instead.

The note labels move on a strike while the pad hit areas stay fixed. At the end of a practice drill the player can start the original track again.

Each career song has its own lead phrases and drum fills, scheduled alongside the pack loop. The kick moves the subwoofers, the snare moves the upper drivers, hats pulse the crown and claps sweep the lights. Twenty consecutive clean groups open the Max light bridge over one beat. Every eight consecutive Perfect groups sound a bell. A completed hold plays a pluck unless it earns that bell. Linked groups earn one accent. Early and Late break the Perfect count without changing the scoring rules.

In Free Play, the speaker key mutes playback for the selected deck. Pad previews still sound. Swing at 50% spaces steps evenly. Raising it to 70% delays the second step of each pair on both decks. Quantize follows the swung steps, and unsnapped recordings keep their timing. In the step sequencer, turn on Accent to add a louder hit or toggle an existing hit between loud and normal. Turn Accent off to remove hits. Each deck saves its mute state and accents. Swing is saved with the shared tempo. Undo restores the selected deck’s pattern and pack while leaving the mix controls alone.

The career map groups tracks by stage. Foundry, Warehouse and Glacier each host two tracks. Only the six career bests count toward the map’s 18 stars. Returning players start on the first unfinished track or Overdrive after finishing all six. The first star on Side Street or Twin Peaks opens a case on the results screen, with a preview of Prism Club or After Hours. Pack access is saved immediately, even if the player skips the preview. Replays can improve stars without reopening the case.

On the instrument, short marks on the lane edges move with the beat. A pair of lights above each pad cues the next strike. The pad insert compresses independently of the touch target. Reduced motion hides the moving beat marks, and either reduced setting hides strike fragments. The 3D monitors use floor racks and reflected light on wide screens and hang above the lanes in portrait.

Each stage has its own moving structure behind the speakers. Foundry turns two vinyl platters, Warehouse has nested diamonds and Glacier opens a fan of crystal facets. Clean streaks light the crown at four groups, reveal the outer frames at eight, extend the wings at twelve, light the wide-screen meter wall at sixteen and open the full bridge at twenty. A miss takes those layers down. The audience appears at aspect ratios of 1.28 and above. Portrait keeps one monitor on each side of the medallion.

## Display quality

Settings → Graphics shows the current WebGL drawing buffer and whether it matches the viewport in device pixels. The preference is saved in `pulse.graphics.v1` for everyone using that browser. The HUD and touch targets scale with the available layout, independently of the WebGL resolution. Displays with an aspect ratio of at least 2.1 get extra lighting towers at the stage edges.

- **Auto** starts at up to 1920×1080 worth of pixels. It lowers resolution after a slow 1.2-second interval and raises it after three fast intervals, within the High budget. Narrow phones cap Auto at 1.5×.
- **Performance** limits the stage to 1.8 million pixels and simplifies the metal shader.
- **High** supports 2560×1440 and 3440×1440 with detailed materials.
- **Ultra** allows up to 3840×2160 worth of pixels and adds filtered surface detail, highlights and moving reflections.

All modes respect device pixel ratio and WebGL limits. The renderer draws directly to the canvas. Audio timing and judgments stay the same across modes. To check a production build, run `pnpm build` and `pnpm preview` in `apps/pulse`, then run `node scripts/measure-quality.mjs` in a second terminal there. The script saves Max screenshots and frame measurements under `artifacts/graphics/`.

## Export a beat

In Free Play, tap **Export WAV** below the pads or the sequencer. The browser downloads one bar of both decks together. Mute a deck to leave it out. Export is disabled when the unmuted decks have no hits. The file uses the current tempo, swing, accents, pad assignments and unsnapped recordings. Sound tails wrap into the start of the loop. The filename includes the tempo. Rendering happens on the device in 16-bit mono PCM at the audio context’s sample rate.

## My beats

Free Play → My beats stops playback and recording. Name the current loop and tap **Save beat** to keep a copy for this profile on the device. Each copy holds both decks, mute states, accents, recorded taps, tempo and swing. A custom pack opens as **Saved kit** with the original pad assignments even after the custom pack changes.

Opening a beat replaces the working loop and resets both undo histories. **Restore previous mix** brings back the last nonempty working loop. This recovery slot changes each time another beat replaces a nonempty mix. Use a new name to keep a permanent variation. Deleting a named copy requires confirmation and leaves the working loop alone.

Tap the play icon beside a saved beat to preview it on repeat. The strip follows the audio clock and shows hits from both unmuted decks, including taps recorded with Quantize off. A beat with no audible hits shows **Muted**. Previewing leaves the working loop and the recovery slot intact. Starting another preview, opening a beat, closing My beats or losing focus stops the previous preview.

## My song

Open Free Play → My beats → My song. Choose a saved beat and tap **Add bar**. Repeat a beat or combine up to 16 bars. Each bar copies the beat’s sounds, tempo, swing and mute settings, so deleting a library entry leaves the song intact. The arrows move bars. Undo reverses up to 32 edits while this screen is open. The current draft and named songs are saved locally per profile.

**Play song** repeats the arrangement until stopped. **Song WAV** downloads one complete pass. Both use the same mix at the device sample rate. Sample tails cross into the next bar and the last bar rings into the first. The audio clock controls the highlighted bar. Leaving the screen or losing focus stops playback.

### Saved songs

From My song, tap **Songs**. Enter a name and tap **Save song** to keep a copy. Edits affect the draft. Use a different name to save a variation. Tap a song title to open it or use its download button to export a named WAV without changing the draft. Each row shows the bar count, duration and order of beats.

**New song** starts an empty draft. Starting fresh or opening a different arrangement keeps the last nonempty draft in **Restore draft**. This single recovery slot survives reloads. Deleting a saved copy requires confirmation and leaves the draft alone. Clearing browser storage removes the local library.

### Play your own songs

Choose **Play on pads** in My song or below a named song in Songs. After a count-in, play the highlighted parts on the four pads. Each strike plays the original sound with its accent. The rest of the arrangement plays along. Pause to restart or return to the studio. Results include the score, streak, stars and timing histogram. Studio challenges leave the draft, library, career progress, tickets and career records unchanged. The portal still counts time played.

The chart uses the sequencer’s exact event times, including swing, unsnapped recordings, muted decks and changes of tempo. Sound numbers repeat across four lanes. The first audible hit starts a group. A simultaneous hit on a different lane can form a pair. The next group starts at least 280 ms later. Extra hits stay in the accompaniment. The tempo map drives the stage and beat markers on the audio clock.
