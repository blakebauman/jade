import { expect, it } from "vitest";
import { drill, nextDrill, placement, recommend, timingTip } from "./coaching.ts";
import { fingering } from "./fingering.ts";
import { lessons } from "./lessons.ts";
import { assess, defaults, plan } from "./path.ts";
import { catalog } from "./songbook.ts";

it("uses first attempts at unlabelled notes for placement", () => {
	expect(recommend([])).toBe(2);
	expect(recommend([0, 1])).toBe(1);
	expect(recommend([3, 4, 5, 6, 7])).toBe(0);
});
it("makes every assessed note reviewable and keeps drills separate from lessons", () => {
	for (const [i, n] of placement.line.entries()) {
		const start = assess(defaults(), -1, 0, placement.line, [i], -1, 0);
		const { weak, rows } = plan(start);
		expect(weak).toEqual(n);
		const id = rows[1]!.id;
		expect(lessons[id]!.line).toContain(n);
		const { line } = drill(n, id);
		expect(line.filter((v) => v === n)).toHaveLength(3);
		const after = assess(start, -1, 100, line, [], 1, 6);
		expect(after.weak[n]).toBe(0);
		expect(after.seconds[1]).toBe(6);
		expect(after.recent).toEqual(defaults().recent);
	}
});
it("keeps a missed pitch in review if repeated later in the same run", () => {
	const next = assess(defaults(), 1, 70, [2, 2, 2, 2], [0], 2, 10);
	expect(plan(next).weak).toBe(2);
});

it("targets the pitch that needed most retries", () => {
	expect(nextDrill(lessons[0]!.line, [0, 2, 3], [0, 0, 0, 0], [1, 0, 3, 1], 0)?.action).toBe("Practice E4");
});
it("uses the player's usual pace and ignores extended breaks", () => {
	const line = lessons[0]!.line;
	const review = (...gaps: number[]) => nextDrill(line, [], [0, ...gaps], [], 0);
	expect(review(450, 1700, 510, 500)?.exercise.line).toEqual([2, 4, 2, 4, 2, 4]);
	expect(review(1500, 1700, 1400, 1900)).toBeUndefined();
	expect(review(400, 7000, 400, 500)).toBeUndefined();
	expect(review(100, 450, 200, 110)).toBeUndefined();
	expect(timingTip(["A little early", "On time"])).toBeUndefined();
	expect(timingTip(["A little late", "On time", "A little late"])).toContain("ahead");
});
it("keeps consistent hand positions on shortened phrases, chords and duets", () => {
	expect(fingering(lessons[0]!.line, [4], false, false)).toEqual(["R3"]);
	expect(fingering(lessons[0]!.line, [0], true, false)).toEqual(["L5"]);
	expect(fingering([0], [0, 4, 7], false, false)).toEqual(["R1", "R3", "R5"]);
	expect(fingering([0], [0, 7], false, true)).toEqual(["L3", "R2"]);
	for (const lesson of catalog) {
		for (const [step, note] of lesson.line.entries()) {
			const keys = lesson.chords?.[step] ?? [note];
			for (const split of [true, false]) {
				const labels = fingering(lesson.line, keys, false, split || !!lesson.hands);
				expect(new Set(labels).size).toBe(keys.length);
				for (const label of labels) expect(label).toMatch(/^[LR][1-5]$/);
			}
		}
	}
});
