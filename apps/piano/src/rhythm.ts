// Beat zero is the first note. Leave a gap between adjacent grading windows.
export const windowBeats = 0.38;
export function grade(beat: number, step: number) {
	const delta = beat - step;
	if (delta < -windowBeats) return "Early";
	if (delta > windowBeats) return "Late";
	return Math.abs(delta) < 0.14 ? "On time" : delta < 0 ? "A little early" : "A little late";
}
export function rhythmScore(length: number, missed: number[], extra: number) {
	return Math.round((100 * (length - missed.length)) / (length + extra));
}

export interface BeatMap {
	starts: number[];
	lengths: number[];
	rests: number[];
	total: number;
}

// A zero denotes one silent beat. Ranges use note indices so a practice
// section never opens or closes on an orphaned rest.
export function beatMap(count: number, pattern?: number[], from = 0): BeatMap {
	const starts: number[] = [],
		lengths: number[] = [],
		rests: number[] = [];
	let total = 0,
		skip = from;
	for (const beats of pattern ?? Array<number>(count).fill(1)) {
		if (lengths.length === count) break;
		if (beats === 0) {
			if (lengths.length) rests.push(total++);
		} else if (skip > 0) skip--;
		else {
			starts.push(total);
			lengths.push(beats);
			total += beats;
		}
	}
	return { starts, lengths, rests, total };
}

export function holdTime(length: number, bpm: number) {
	// Leave room to release and rearticulate the following note.
	return ((length - 0.24) * 60000) / bpm;
}

export const tempos = [50, 65, 80, 100, 120];
export const outcomes = [
	"On time",
	"A little early",
	"A little late",
	"Missed",
	"Released early",
	"Played through rest",
	"Unrecorded",
] as const;
export type Outcome = (typeof outcomes)[number];

export function tempoAdvice(results: Outcome[], accuracy: number, tempo: number) {
	const at = tempos.indexOf(tempo);
	const count = (label: Outcome) => results.filter((r) => r === label).length;
	const centered = count("On time");
	const early = count("A little early"),
		late = count("A little late");
	const faster = tempos[at + 1];
	const slower = tempos[at - 1];
	if (accuracy < 80)
		return slower
			? { target: slower, tip: "Try a slower pulse. Count along before the first note." }
			: { target: null, tip: "Use Follow to learn the pattern at your own pace." };
	if (accuracy === 100 && centered >= results.length * 0.8 && !count("Unrecorded") && faster)
		return { target: faster, tip: "Your beat was steady. Try the next speed when you’re ready." };
	if (count("Released early")) return { target: tempo, tip: "Keep the key down until the hold bar fills." };
	if (count("Played through rest")) return { target: tempo, tip: "Lift for the rest and keep counting through the gap." };
	if (count("Missed")) return { target: tempo, tip: "Tap a missed step and loop the notes around it." };
	if (early > late) return { target: tempo, tip: "Let the note reach the line before you play." };
	if (late > early) return { target: tempo, tip: "Look one note ahead so your fingers are ready for the beat." };
	return {
		target: tempo,
		tip:
			accuracy === 100 && centered === results.length
				? "You landed every note on the beat."
				: "Stay at this speed and aim for the center of each beat.",
	};
}

export function focusRange(step: number, length: number) {
	const start = Math.max(0, Math.min(step - 1, length - 3));
	return [start, Math.min(length, start + 3)];
}
