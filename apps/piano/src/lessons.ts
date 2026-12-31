export const notes = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B", "C"];
export const letters = "AWSEDFTGYHUJK";
export function pitch(i: number) {
	return notes[i] + (i === 12 ? "5" : "4");
}
const shapes = {
	"C–E": [0, 4],
	"D–F": [2, 5],
	"E–G": [4, 7],
	C: [0, 4, 7],
	Dm: [2, 5, 9],
	Em: [4, 7, 11],
	F: [5, 9, 12],
};
function harmony(title: string, tip: string, symbols: (keyof typeof shapes)[]) {
	const chords = symbols.map((key) => shapes[key]);
	return { title, tip, symbols, chords, line: chords.map((keys) => keys[0]!) };
}
// A fixed hand position for the white keys. Thumbs meet at E and F.
export function handLabel(key: number) {
	const white = [0, 2, 4, 5, 7, 9, 11, 12].indexOf(key);
	return white < 0 ? "" : white < 3 ? `L${3 - white}` : `R${white - 2}`;
}
function duet(title: string, tip: string, pairs: [number, number][]) {
	return {
		title,
		tip,
		hands: true,
		chords: pairs,
		line: pairs.map((pair) => pair[0]),
		symbols: pairs.map((pair) => pair.map(handLabel).join(" ")),
	};
}
export type Part = "Both" | "Left" | "Right";
export const lessons: {
	title: string;
	tip: string;
	line: number[];
	beats?: number[];
	hands?: boolean;
	chords?: number[][];
	symbols?: string[];
}[] = [
	{ title: "First light", tip: "Find middle C just left of the first pair of black keys.", line: [0, 2, 4, 2, 0] },
	{ title: "Skipping stones", tip: "Skip a white key between C and E. Try your thumb and middle finger.", line: [0, 4, 2, 5, 4, 2, 0] },
	{ title: "Up the hill", tip: "Rest one finger on each white key from C to G.", line: [0, 2, 4, 5, 7, 5, 4, 2, 0] },
	{ title: "Glass lake", tip: "Play the notes of a C major chord one at a time.", line: [0, 4, 7, 4, 7, 12, 7, 4, 0] },
	{ title: "Fireflies", tip: "F sharp is the first black key in the group of three.", line: [7, 6, 7, 9, 7, 6, 4, 6, 7] },
	{ title: "Moonrise", tip: "Move your hand to reach the high C on the right.", line: [0, 4, 7, 9, 12, 11, 7, 5, 4, 7, 2, 0] },
	{
		title: "Long shadows",
		tip: "A hollow note with a stem lasts two beats. Hold until the bar fills.",
		line: [0, 4, 7, 5, 2, 0],
		beats: [2, 1, 1, 1, 1, 2],
	},
	{
		title: "Quiet steps",
		tip: "The zigzag is a one-beat rest. Lift your hand and leave a gap.",
		line: [0, 2, 4, 7, 4, 2],
		beats: [1, 1, 0, 1, 1, 0, 1, 1],
	},
	{
		title: "Still water",
		tip: "A hollow note without a stem lasts four beats. Count to four while holding it.",
		line: [0, 4, 7, 12, 7],
		beats: [1, 1, 2, 4, 4],
	},
	{
		title: "Afterglow",
		tip: "Count in fours. Hold the long notes, then give each rest its own beat.",
		line: [4, 7, 9, 7, 5, 4, 2, 4, 2, 0],
		beats: [1, 1, 2, 1, 0, 1, 1, 1, 0, 1, 1, 4],
	},
	harmony("Twin lights", "Play two notes together. Leave one white key between your fingers.", ["C–E", "D–F", "E–G", "C–E"]),
	harmony("Three reflections", "Use your thumb, middle finger and pinky. Move the same shape up one white key for D minor.", [
		"C",
		"Dm",
		"Em",
		"Dm",
		"C",
		"Em",
		"Dm",
		"C",
	]),
	harmony("Across the lake", "F major reaches high C. Listen for the change from major to minor.", [
		"C",
		"F",
		"Em",
		"Dm",
		"F",
		"Dm",
		"Em",
		"C",
	]),
	{
		title: "Echo hands",
		tip: "L means left and R means right. Put your thumbs on E and F. Count from 1 for your thumb to 5 for your pinky.",
		hands: true,
		line: [0, 7, 2, 9, 4, 5, 2, 7],
	},
	duet("Side by side", "Play one key with each hand. Try each part on its own in Play mode, then bring them together.", [
		[0, 7],
		[2, 9],
		[4, 11],
		[2, 9],
		[0, 5],
		[2, 7],
		[4, 9],
		[0, 7],
	]),
	duet("Mirror lake", "Move your hands apart, then back in. Keep your fingers close to the keys.", [
		[4, 7],
		[2, 9],
		[0, 11],
		[0, 12],
		[2, 11],
		[4, 9],
		[2, 7],
		[0, 12],
	]),
];
export const initial = { step: 0, misses: 0, last: -1 };
export function play(line: number[], state: typeof initial, note: number) {
	if (state.step >= line.length) return state;
	return note === line[state.step] ? { ...state, last: -1, step: state.step + 1 } : { ...state, misses: state.misses + 1, last: note };
}
export function accuracy({ step, misses }: typeof initial) {
	return step ? Math.round((100 * step) / (step + misses)) : 0;
}
export function readScores(key: string): number[] {
	try {
		const scores = JSON.parse(localStorage.getItem(key) ?? "[]");
		if (Array.isArray(scores))
			return lessons.map((_, i) => (Number.isInteger(scores[i]) && scores[i] > 0 && scores[i] <= 100 ? scores[i] : 0));
	} catch {}
	return lessons.map(() => 0);
}
