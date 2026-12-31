import { handLabel } from "./lessons.ts";

// Staff positions in half spaces above middle C.
export const degrees = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6, 7];

// Keep the original hand position when a phrase is shortened for practice.
export function fingering(source: number[], keys: number[], left: boolean, split: boolean) {
	const start = degrees[Math.min(...source)] ?? 0;
	const reach = (degrees[Math.max(...source)] ?? 7) - start;
	const arpeggio = source.every((note) => [0, 4, 7, 12].includes(note));
	return keys.map((key, i) => {
		const degree = degrees[key]!;
		// Beacon shifts the right thumb under on A to reach high C.
		if (keys.length === 1 && source.includes(6) && source.includes(12) && key >= 6 && (split || !left)) {
			return "R" + [2, 3, 1, 2, 3][[6, 7, 9, 11, 12].indexOf(key)];
		}
		if (split) {
			if (key === 6) return "R2";
			if (key >= 5 && source.includes(6) && !source.includes(12)) return "R" + (degree - 1);
			return handLabel(key);
		}
		let number: number;
		if (keys.length > 1) {
			number = left ? 5 - i * 2 : 1 + i * 2;
		} else if (reach <= 4) number = left ? 5 - (degree - start) : 1 + degree - start;
		else if (arpeggio) number = (left ? [5, 3, 2, 1] : [1, 2, 3, 5])[[0, 4, 7, 12].indexOf(key)]!;
		else number = (left ? [5, 4, 3, 2, 1, 3, 2, 1] : [1, 2, 3, 1, 2, 3, 4, 5])[degree]!;
		return (left ? "L" : "R") + number;
	});
}
