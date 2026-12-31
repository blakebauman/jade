import type { Outcome } from "./rhythm.ts";

export interface Passage {
	from: number;
	to: number;
	tempo: number;
	target: number;
	round: number;
	message: string;
}

// Prefer clusters of mistakes, then keep the hardest step in the middle.
// The offset translates a section's note positions into the full song.
export function selectPassage(length: number, offset: number, target: number, missed: number[], retries: number[], outcomes: Outcome[]) {
	const weights = Array.from({ length }, (_, i) => {
		const mark = outcomes[i];
		return (
			(missed.includes(i) ? 4 : 0) + Math.min(3, retries[i] ?? 0) * 2 + (mark === "A little early" || mark === "A little late" ? 1 : 0)
		);
	});
	let best = 0,
		from = 0;
	for (let i = 0; i <= length - 3; i++) {
		const weight = weights[i]! + weights[i + 1]! * 1.25 + weights[i + 2]!;
		if (weight > best) {
			best = weight;
			from = i;
		}
	}
	if (!best) return;
	from += offset;
	return { from, to: from + 3, target, tempo: target - 20, round: 1, message: "" } satisfies Passage;
}

export function nextPassage(pass: Passage, results: Outcome[], extra: number) {
	const centered = results.filter((mark) => mark === "On time").length;
	const clean = !extra && results.every((mark) => mark === "On time" || mark === "A little early" || mark === "A little late");
	const steady = clean && centered >= 2;
	if (steady && pass.tempo === pass.target) return;
	const tempo = steady ? Math.min(pass.target, pass.tempo + 10) : clean ? pass.tempo : Math.max(pass.target - 20, pass.tempo - 10);
	const message = steady ? "Nice work" : tempo < pass.tempo ? "Slow it down" : clean ? "Aim for the line" : "Try again";
	return { ...pass, tempo, round: pass.round + 1, message };
}
