# Piano Drift

Run `pnpm --filter @jade/piano dev` and open http://localhost:5198. Play C4 through C5 with A W S E D F T G Y H U J K, touch, or a MIDI keyboard connected through Settings. Listen demonstrates a study. The lit key waits for you. Switch off hints to practice reading the notes. Free play supports chords.

Both the standalone preview and Jade mount PianoDrift. The host provides the local score key, pause and mute state, and optional completion callback. Each entry in the saved array is the best accuracy for that lesson. Tempo and learning preferences are saved locally.

Run `pnpm --filter @jade/piano test:e2e` to build and test the standalone preview on port 4198.

Tap Follow beneath the scrolling staff to choose timed Rhythm or a Practice section. My path sets a daily time goal and recommends lessons based on recent playing. Settings controls pitch labels, finger hints and optional local microphone input for one note at a time.

Try My path → Find my level for an optional nine-note check. Use the result to choose a level, work on individual notes with Review, or adjust your choices under Personalize my plan.

Lessons 7–10 teach held notes and rests. Choose Keep the beat as your goal to prioritize them. Hold the key until the bar fills. During a rest, lift and wait. Microphone mode times the hold automatically because it detects attacks only.

Choose Play chords in My path or open lessons 11–13. Try A, D and G together on your computer keyboard for the first C major chord in Three reflections. On a small screen, turn on One finger and tap the notes separately. The microphone always uses separate notes. Listen plays each chord together.

Lessons 14–16 teach hand coordination. L3 means left middle finger and R2 means right index finger. Try Side by side → Follow → Right hand to play with an automatic left-hand part. Select Both hands to practice together, then Follow to play the complete lesson for credit.

Piano Drift reopens your most recent unfinished lesson on this device. Open Lessons to resume another attempt, or tap Restart to clear your place in the current one. Free play keeps your place. After a reload, Rhythm waits for Start rhythm and a fresh count-in.

After a Rhythm run, select any step in Your timing to see how you played it. Loop steps opens a three-step practice section. The suggested tempo only changes when you choose it. Press Start rhythm for a new count-in.

Open Lessons to jump between four chapters. Each lesson reaches mastery at 80% best accuracy. The recommended stop follows My path.

Songs has nine pieces, grouped by Easy, Rhythm and Stretch. Choose any two-bar section or Play whole song. Listen demonstrates the part. Accompaniment adds a quiet bass note at the start of each bar. The song shelf saves section scores and whole performances separately from lessons.

| Level | Open from the start | Finale |
| --- | --- | --- |
| Easy | Driftwood, Paper kite | Windmill |
| Rhythm | Night train, Rain garden | Moon bells |
| Stretch | Beacon, Sky ferry | Starfall |

Unlock the finale by mastering either starter in its level. Aim for 80% on the whole song, a Performance take, or each of the three sections. Tap a lock to see the two songs that count.

## Free play studio

Tap Sustain and play A, D and G on the computer keyboard to hear a C major chord. The heading names intervals, chords and inversions. You can also hold Shift or use a MIDI sustain pedal. Tap closer to the front edge of a piano key for a louder sound.

Free play starts with Grand. Choose Synth for a lighter sound. Settings → Grand piano in lessons enables the same [sampled instrument](src/grand/README.md) during lessons. The app remembers both choices separately.

## Finger guide and coaching

Settings → Finger hints switches between Right, Left, Both hands and Off. A highlighted fingertip matches the next key. In a chord, the fingertips for notes already played turn mint. Follow uses your own pace. At the end of a lesson, try the suggested six-note drill, then return to the lesson. A longer pause never reduces your accuracy.

## Adaptive song practice

Finish a song or one of its sections. If a passage needs work, choose **Practice notes** on the results screen. Listen plays the three notes at the current practice speed. Start loop gives you two beats to get ready.

Play every note correctly and land at least two on time to move up 10 BPM. The loop stops when you succeed at your original tempo. Skip a whole pass to pause or use the stop button. Exit returns to the start of the song or section. The loop leaves your saved tempo and scores alone.

## Performance

Open Songs, choose a piece and select Performance. Press Start take and count four beats before playing. The staff keeps moving through all six bars, even after a miss. Turn accompaniment on in the song picker to hear a bass note on each downbeat. The report shows correct notes for each section, on-time attacks, extra taps and your best performance score.

A take runs from the beginning. Stopping, opening a menu or leaving the window resets that take. Your practice bookmark stays saved. After the report you can perform again or work on a suggested passage.

## Songs in My path

Choose **Song for you** to start a suggested two-bar section. **Resume song** picks up an unfinished song separately from your latest lesson. After a section, choose **See my path** to check what to try next. Once all three sections reach 80%, try the full piece.

Finishing a named section or a whole song in Follow or Rhythm adds active playing time to the Favorite part of your daily goal. Performance takes and repeating practice loops stay separate.

Open **My path → Last 7 days** to see time credited toward each day’s plan. A check marks a completed goal. Changing daily time only adjusts today and future days.
