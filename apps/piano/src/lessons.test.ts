import { expect, it } from "vitest";
import { accuracy, handLabel, initial, lessons, letters, pitch, play } from "./lessons.ts";

it("holds the target on a slip and scores every strike once", () => {
	const line = [0, 12];
	const slip = play(line, initial, 2);
	expect(slip).toEqual({ step: 0, misses: 1, last: 2 });
	const end = play(line, play(line, slip, 0), 12);
	expect(accuracy(end)).toBe(67);
	expect(play(line, end, 1)).toBe(end);
	expect(pitch(0)).toBe("C4");
	expect(pitch(12)).toBe("C5");
});
it("every lesson can be played on the keyboard", () => {
	for (const { line } of lessons) {
		let state = initial;
		for (const note of line) {
			expect(letters[note]).toBeTruthy();
			state = play(line, state, note);
		}
		expect(state.step).toBe(line.length);
		expect(accuracy(state)).toBe(100);
	}
});
it("packs every new study into complete bars without crossing a barline", () => {
	for (const { line, beats } of lessons) {
		if (!beats) continue;
		expect(beats.filter(Boolean)).toHaveLength(line.length);
		let ticks = 0;
		for (const duration of beats) {
			expect([0, 1, 2, 4]).toContain(duration);
			expect((ticks % 4) + (duration || 1)).toBeLessThanOrEqual(4);
			ticks += duration || 1;
		}
		expect(ticks % 4).toBe(0);
	}
});
it("keeps duet parts in fixed hand positions and avoids overlapping note heads", () => {
	const duets = lessons.filter((lesson) => lesson.hands && lesson.chords);
	expect(duets).toHaveLength(2);
	for (const lesson of duets) {
		for (const pair of lesson.chords!) {
			expect(pair).toHaveLength(2);
			expect(pair[1]! - pair[0]!).toBeGreaterThanOrEqual(3);
			expect(handLabel(pair[0]!)).toMatch(/^L[123]$/);
			expect(handLabel(pair[1]!)).toMatch(/^R[12345]$/);
		}
	}
});
