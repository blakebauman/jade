# Piano Drift

Open Piano Drift from the wall or at `/play/$childId/games/piano`. The route loads `@jade/piano` on demand and passes in the player's save key, pause state, shared sound setting and lesson completion callback. Run `pnpm --filter @jade/piano dev` for the standalone game on port 5198.

## Play

Listen plays a short example. Play the next note to move on. If a note misses, the lesson waits for another try. The first six lessons start with C, D and E, then introduce skips, five fingers, a broken chord, F sharp and a climb to high C. Free play lets the player improvise.

Tap the keys, use A S D F G H J K for white keys and W E T Y U for black keys, or connect a MIDI keyboard where Web MIDI is available. The octave runs from middle C through the next C (MIDI 60–72).

## Progress

In Follow, accuracy divides completed notes or chords by the number of completed steps plus retries. Each player's best scores for all sixteen lessons stay on the device in `jade.piano.v1.{childId}`. The standalone preview keeps a separate save.

The profile counts completed lessons including repeats, best accuracy, highest lesson number finished and time spent. Four trophies mark the first completion, a perfect run, five completions and finishing lesson six or higher. Each completion adds five level points. When games pay tickets, each lesson pays five once per player through `piano:lesson-{number}`. Free play has no score or payout.

## Checks

Run `pnpm --filter @jade/piano test:e2e` for the standalone preview. Run `JADE_LOCAL_ONLY=1 pnpm test:e2e piano.spec.ts` for wall launch, pause, completing a lesson, player rewards, cleanup and play limits. The shared menu checks live in `menus.spec.ts`.

## Scrolling music and practice

The treble staff moves beneath a fixed playhead. The first six studies use quarter notes. Follow waits for the right pitch. Tap Follow to switch modes. Rhythm starts with three beats, then grades notes within 0.38 beats either side of the line. A missed beat advances the staff. Extra presses count against accuracy. Stop, pause or open a menu to suspend the clock. Starting again counts in from the current note. Rhythm needs at least 80% for a shared completion. Practice can isolate a range and loop it without rewards. The tempo selector changes Listen and Rhythm. Left and right finger hints suggest a fingering for one hand. Both hands divides the octave at F4. The instrument cannot tell which hand was used.

My path stores a separate local profile under the score key with a `.path` suffix. Experience and goals set study order. Recent results under 80% move a study up for another pass. Errors raise the review priority for that pitch and successful notes lower it. Pick any daily step. Warm-up, review, study and favorite get 20%, 30%, 30% and 20% of the time goal. Completed lessons credit time between inputs with gaps of six seconds or more excluded. Daily time resets on the device’s local calendar day. Best scores remain separate.

Settings offers optional microphone input on secure origins. Play one note at a time. Pitch analysis runs locally in memory. Opening a panel, starting Listen, leaving the screen or tapping Stop microphone ends capture. Test the detector with synthetic tones in mic.test.ts. Real room acoustics and tuning affect recognition.

### Find my level and focused review

In My path, Find my level offers nine untimed notes. The first three have pitch labels. The remaining six test staff reading. A miss reveals the key and a tip, and the note waits for correction. The suggestion uses first attempts, independent of speed. Use this level applies a starting tempo, hints and review priorities. Keep my settings discards the check. Personalize my plan allows manual overrides.

A missed pitch stays in review even if the same note occurs again in that phrase. Review uses a six-note drill that alternates neighboring pitches from the selected lesson with three visits to the target. Players can also open a drill directly from a lesson result. A completed drill counts toward daily review time and updates pitch priorities. Drills and placement never pay tickets, write lesson scores or change the host's records. Continue repeats the selected daily step while it has time remaining, then goes to the next unfinished step.


### Read the rhythm

Long shadows adds half notes, Quiet steps adds quarter rests, Still water adds whole notes, and Afterglow combines the three. Choose Keep the beat in My path to bring these into the study order earlier. All sixteen lessons share a keyboard and save format. Existing six-lesson scores stay in their original positions.

The optional beat pattern uses positive numbers for note lengths and zero for a quarter rest. The timing map in `rhythm.ts` gives the staff, Listen, Follow, Practice and Rhythm the same note positions. Selecting a practice section keeps internal rests. Keyboard, pointer and MIDI players hold until the progress bar fills, with 0.24 beats of release tolerance. Microphone detection reports attacks only and automatically completes the hold. In Follow and Practice, releasing early or playing through a rest costs an attempt and repeats the note. In Rhythm, the beat keeps moving and the missed duration counts against accuracy.

## Playing chords

Choose Play chords in My path to move from Glass lake to Twin lights, Three reflections and Across the lake. These studies introduce pairs of notes and root-position C major, D minor, E minor and F major. Each stack on the staff occupies one beat. Listen plays the full shape. In Follow, press the notes in any order and hold them together. The staff marks each correct pitch and the prompt names what to add or lift. Release and play fresh notes for the next shape.

One finger remembers each correct note after release. The preference stays on the device. Microphone input uses this mode automatically because it recognizes one pitch at a time. In Rhythm all entries still need to land inside the beat window. Use Follow to build a chord at your own pace.

Each completed stack counts once. A wrong pitch costs a retry. A missed chord can be isolated from the result screen for practice. Chord scores change study recommendations without changing the individual pitch review queue.

## Coordinating hands

Choose Coordinate hands in My path. Echo hands starts with alternating notes. Side by side moves both hands in the same direction. Mirror lake practices moving apart and together. In these three lessons the letters L and R identify the suggested hand. Numbers run from thumb (1) to pinky (5). The left thumb plays E4 and the right thumb plays F4. Hand labels on the keys and score keep this position throughout each study.

In the last two lessons, tap Follow and choose Left hand or Right hand. The staff shows the selected part and Listen demonstrates just that part. Each correct note triggers a quieter companion note from the other hand. Mute and microphone mode silence the partner. Reopen the same menu to change the first and last pair. Switching sides or choosing Both hands preserves the section. These options all start Practice and give no lesson credit. Choose Follow or Rhythm to complete the full lesson. Inputs report pitches and timing only, so hand assignment remains a suggestion.

## Resuming lessons

Each player has one local checkpoint per unfinished lesson in the score key’s `.bookmarks` entry. Opening Piano Drift restores the most recent one. My path offers the latest attempt and Lessons shows progress for every saved study. Free play leaves attempts alone. Choosing a new mode, pressing Restart, or finishing the lesson clears its old place. Placement and short review exercises are excluded.

A checkpoint contains the next step, retry count, missed positions, mode, daily stage, elapsed playing time, practice range, hand, loop setting and repeats. A new day discards stale daily time and stage information on load. A partially played chord or held note starts again. Rhythm waits for a fresh count-in. No keys, microphone streams, timers or MIDI connections are restored from storage. Loading a checkpoint never posts completion, tickets or best scores.

## Rhythm coaching

The results grid shows one mark per step, including one per pair or chord. A check means the note landed within 0.14 beats of the target. Left and right arrows mark slightly early and late notes inside the scoring window. Other marks distinguish missed notes, short holds and playing through a rest. The last required key determines chord timing. Checkpoints retain completed timing marks. Older checkpoints show Unrecorded for hits whose timing was never stored.

Select a step to see the result in words. Loop steps takes a three-step section into Practice, centering the selection where possible. Practice gives no lesson credit. The tempo suggestion uses the same five speeds as Settings. Below 80% accuracy it offers one slower speed, or Follow at the lowest speed. A perfect score with at least 80% of steps on time and no unknown timing offers one faster speed when available. Other runs suggest another pass at the same tempo. Only accepting a suggested speed updates the saved tempo. Each retry waits for Start rhythm.

## Course and songbook

Lessons opens a connected trail of sixteen studies. The chapter buttons jump to notes, rhythm, chords and hand coordination. A best score of 80% marks a lesson as mastered. The recommended stop is the first unmastered lesson until the player sets up My path. It then follows the current study, so it may change after a weaker attempt. Every study remains available.

Songs opens from the keyboard or the course. Driftwood uses a five-finger position, Night train introduces rests and longer notes, and Beacon spans the octave with F sharp. Each original study has three two-bar sections. The library groups nine songs into Easy, Rhythm and Stretch. Choose a section to play it once in Practice, then move to the next. After the third, Play whole song starts Follow. Whole songs also support Rhythm. Listen plays the selected range. Accompaniment adds a lower piano note on the first note of each bar and follows the player in untimed modes. Mute and microphone input silence this part.

The player's score key with a `.songs` suffix stores one row per piece. The first value is the best whole performance, followed by three section bests. A check marks sections at 80% or above. Custom loops do not award scores. Songs use the same checkpoint store as lessons and the same tempo and guidance preferences. They do not award game tickets or lesson records. Keep the lesson array separate from songs when changing the course. The combined catalog resolves saved positions against both index and title.

### Songbook progression

Each level starts with two pieces. Mastering either opens the finale. Easy pairs Driftwood with Paper kite and opens Windmill. Rhythm pairs Night train with Rain garden and opens Moon bells. Stretch pairs Beacon with Sky ferry and opens Starfall. Mastery means at least 80% on the whole song, a Performance take or all three section bests of the same song. The results screen links directly to a newly opened piece. Selecting a locked cover shows its requirements and the two qualifying songs.

The shelf derives unlocks from local bests, including scores earned before the expansion. Append songs in `songbook.ts` so score rows, artwork and bookmark indices stay stable. Change `collections` to adjust the order on screen.

## Free play studio

Held and sustained notes together determine the interval, chord and inversion shown in Free play. The Sustain switch, Shift and MIDI CC64 can keep released keys ringing. Lifting the pedal releases those keys while fingers still on the keyboard keep playing. Leaving the studio clears the pedal. Lessons always score the physical hold.

The studio defaults to Grand. Lessons use synthesis unless the player enables Grand piano in lessons in Settings. Both choices persist per player. Grand loads [15 isolated stereo recordings](../../apps/piano/src/grand/README.md) on demand. MIDI velocity and touch position select soft, medium or loud layers. Synthesis covers loading, unavailable samples and accompaniment outside C4–C5. Switching to Synth and back to Grand retries missing samples.

## Finger guide and adaptive review

New profiles start with right-hand guidance. Existing saved preferences win. Finger hints in Settings controls the diagram, staff finger numbers and hints on lit keys. Hand coordination studies have assigned parts, so their L and R labels stay visible even with the diagram off. Listen follows the demonstration. Rests clear the highlighted fingertips. During a chord, mint tracks the received notes. Practice and review use the source lesson’s hand position. Placement and Free play hide the diagrams. Finger choices are suggestions. The keyboard reports which notes the player struck.

At the end of a single-note Follow lesson, the pitch with the most retries gets priority. After a clean run, the player can practice a transition that took at least 1.25 seconds and 2.2 times their usual interval. The comparison needs four intervals. It ignores breaks of six seconds or more, gaps across menus or loss of focus, and intervals that include a written hold or rest. The suggested drill repeats the move three times. Timing samples and per-step retry counts stay in memory for this run. A resumed lesson still knows which steps were missed. A drill contributes to daily review time and note practice, with no lesson record or ticket payout.

The Rhythm results panel also covers whole songs. Repeated early or late attacks, short holds and missed rests can prompt a specific tip alongside a slower tempo suggestion. Tempo changes remain optional.

## Adaptive song practice

After a whole song or a completed section, the results screen can suggest a three-note loop. The player can skip it. Each missed step adds four points to its priority, each retry adds two up to three retries, and a slightly early or late attack adds one. The highest total across three consecutive notes wins, giving the middle note 25% more weight. A clean performance with no timing issues skips the offer. These weights only choose the passage.

The loop starts 20 BPM below the song tempo. Listen, the staff, accompaniment and the scoring clock use the local tempo and the original song positions. The loop retains written durations and internal rests. Each pass has a two-beat count-in. Three correct notes without extra taps and at least two on time advance the tempo by 10 BPM. Less precise timing repeats the speed. An error backs off 10 BPM down to the starting speed. Missing the whole pass pauses the loop. A successful pass at the original tempo finishes the drill.

Exit or replay returns to the original song or section from the beginning. A loop runs in memory without a new bookmark. It cannot change saved tempo, song bests, lesson rewards or daily practice time.

## Performance

The song picker and song Play mode menu offer a single timed take. Start take counts in four beats at the selected tempo. The bar counter and four beat markers follow the clock. The accompaniment plays each bar's existing bass note on the downbeat even if the melody is missed. Turning accompaniment off leaves the count-in. Mute and microphone input silence both. Listen still demonstrates the melody.

A correct note earns three points plus one for an on-time attack. A missed note, short hold or broken rest earns zero. The percentage divides the total by four times the number of expected notes plus four for each extra tap. The report shows section-level correct counts separately from timing. The highest completed take for each song is stored locally in the player's `.recitals` entry, separately from `.songs`. A performance never awards lesson credit, tickets or a checkpoint. Stopping, pausing or losing focus resets an unfinished take. A saved practice section survives a take and its suggested drill.

## Song recommendations in My path

My path can resume a lesson and a song independently. The song card restores the newest open song bookmark including its range and mode. With no bookmark, it first looks for a song ready to play in full after all three sections reached 80%. Otherwise, it picks a started song, recommending the lowest section best below 80% or the next unplayed section. For new material it uses experience, practice goals, and pitches due for review. Only available songs qualify. Once every song has a whole-song or Performance score of at least 80%, the card suggests the lowest of those bests.

Named sections and full Follow and Rhythm runs credit active time once on completion toward the existing Favorite budget. A section checkpoint retains uncredited time until completion or the next local day. A song never changes lesson results, pitch priorities, or ticket payouts. Performance, adaptive drills and practice loops remain outside the daily timer.

## Practice history

My path shows the last seven local calendar days. The profile retains up to six prior days of credited practice seconds and the goal in effect that day. Each stage stops contributing at its daily budget. Older profiles retain their last recorded day when it falls inside the week.
