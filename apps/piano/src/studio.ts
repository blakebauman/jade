import { notes, pitch } from "./lessons.ts";

const intervals = [
	"Unison",
	"Minor second",
	"Major second",
	"Minor third",
	"Major third",
	"Perfect fourth",
	"Tritone",
	"Perfect fifth",
	"Minor sixth",
	"Major sixth",
	"Minor seventh",
	"Major seventh",
	"Octave",
];
const shapes = new Map([
	["0,4,7", "major"],
	["0,3,7", "minor"],
	["0,3,6", "diminished"],
	["0,4,8", "augmented"],
	["0,2,7", "sus2"],
	["0,5,7", "sus4"],
	["0,4,7,10", "dominant 7"],
	["0,4,7,11", "major 7"],
	["0,3,7,10", "minor 7"],
	["0,3,6,9", "diminished 7"],
	["0,3,6,10", "half-diminished 7"],
]);
export function harmony(keys: number[]) {
	const sorted = [...new Set(keys)].sort((a, b) => a - b);
	const low = sorted[0];
	if (low === undefined) return { name: "Free play", hint: "Try C, E and G together" };
	if (sorted.length === 1) return { name: pitch(low), hint: "Add a second note to hear an interval" };
	const classes = [...new Set(sorted.map((n) => n % 12))];
	if (classes.length <= 2) {
		const span = sorted[1]! - low;
		return { name: intervals[span]!, hint: span === 1 ? "1 semitone" : `${span} semitones` };
	}
	for (const root of classes) {
		const shape = classes.map((n) => (n - root + 12) % 12).sort((a, b) => a - b);
		const quality = shapes.get(shape.join(","));
		if (quality) {
			const bass = shape.indexOf((low - root + 12) % 12);
			return {
				name: `${notes[root]} ${quality}`,
				hint: ["Root position", "First inversion", "Second inversion", "Third inversion"][bass]!,
			};
		}
	}
	return { name: `${sorted.length} notes`, hint: "Lift a key to change the sound" };
}
export function touchVelocity(y: number, height: number) {
	return 0.22 + 0.78 * Math.max(0, Math.min(1, y / height));
}
