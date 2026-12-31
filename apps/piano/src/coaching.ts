import { lessons, pitch } from "./lessons.ts";

export const placement = { kind: "check" as const, title: "Find your level", line: [0, 2, 4, 5, 7, 9, 12, 11, 6] };
export type Exercise = typeof placement | { kind: "review"; title: string; line: number[] };

export function recommend(missed: number[]) {
	// The last six prompts are read without labels. Measure first tries, not speed.
	const reading = missed.filter((step) => step >= 3).length;
	if (reading <= 1 && missed.length <= 1) return 2;
	if (reading <= 4 && missed.length <= 5) return 1;
	return 0;
}

export function drill(note: number, lesson: number): Exercise {
	const source = lessons[lesson]!.line;
	const at = source.indexOf(note);
	const neighbors = [source[at - 1], source[at + 1], ...source].filter((n): n is number => n !== undefined && n !== note);
	const a = neighbors[0] ?? 0;
	const b = neighbors.find((n) => n !== a) ?? a;
	return { kind: "review", title: `Focus on ${pitch(note)}`, line: [a, note, b, note, a, note] };
}

export function noteHint(note: number) {
	switch (note) {
		case 0:
			return "Middle C sits on the little line below the staff.";
		case 2:
			return "D is just below the bottom line. Find it between two black keys.";
		case 4:
			return "E sits on the bottom line, just right of two black keys.";
		case 5:
			return "F is in the first space, just left of three black keys.";
		case 6:
			return "F sharp is the first black key in the group of three.";
		case 7:
			return "G sits on the second line, inside the curl of the treble clef.";
		case 9:
			return "A sits in the second space. Find it between the last two black keys.";
		case 11:
			return "B is on the middle line, one white key below high C.";
		case 12:
			return "High C sits in the third space. Play the last white key.";
		default:
			return "Read from the bottom line up.";
	}
}

// Compare clean transitions with this player's pace. A pause never costs points.
export function nextDrill(line: number[], missed: number[], gaps: number[], retries: number[], lesson: number) {
	if (missed.length) {
		const weight = (step: number) => missed.reduce((sum, i) => sum + (line[i] === line[step] ? retries[i] || 1 : 0), 0);
		const step = missed.reduce((a, b) => (weight(b) > weight(a) ? b : a));
		const key = line[step]!;
		return { advice: noteHint(key), action: "Practice " + pitch(key), exercise: drill(key, lesson) };
	}
	const clean = gaps.filter((ms) => ms > 0 && ms < 6000).sort((a, b) => a - b);
	if (clean.length < 4) return;
	const slow = clean.at(-1)!;
	const median = clean[Math.floor(clean.length / 2)]!;
	if (slow < Math.max(1250, median * 2.2)) return;
	const at = gaps.indexOf(slow);
	const a = line[at - 1]!,
		b = line[at]!;
	const move = pitch(a) + " to " + pitch(b);
	return {
		advice: move + " took a little longer. Try the move three times at an even pace.",
		action: "Practice " + move,
		exercise: { kind: "review" as const, title: move, line: [a, b, a, b, a, b] },
	};
}

export function timingTip(results: string[]) {
	const cues = [
		["Released early", "Keep the key down until the hold bar fills."],
		["Played through rest", "Lift your fingers as the rest reaches the line."],
		["A little early", "Wait for the note to meet the line before pressing."],
		["A little late", "Look one note ahead and get your finger ready."],
	] as const;
	const ranked = cues.map(([mark, tip]) => ({ tip, count: results.filter((r) => r === mark).length })).sort((a, b) => b.count - a.count);
	return ranked[0]!.count >= 2 ? ranked[0]!.tip : undefined;
}
