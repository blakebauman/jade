import { expect, it } from "vitest";
import { lessons } from "./lessons.ts";
import { assess, defaults, plan, rollDay, week } from "./path.ts";
import { grade, rhythmScore } from "./rhythm.ts";

it("uses starting level and goals, then mistakes and recovery", () => {
	const p = { ...defaults(), level: 2, goal: 1 };
	expect(plan(p).study).toBe(3);
	const q = assess(p, 4, 60, lessons[4]!.line, [1, 5], 0, 120);
	expect(plan(q)).toMatchObject({ study: 4, weak: 6, next: 1 });
	expect(plan(q).rows[1]?.id).toBe(4);
	const r = assess(q, 4, 100, lessons[4]!.line, [], 1, 180);
	expect(plan(r)).toMatchObject({ study: 3, next: 2 });
	expect(r.weak[6]).toBeLessThan(q.weak[6]!);
	expect(plan({ ...r, day: "past" }).next).toBe(0);
});
it("grades non-overlapping windows and counts missed beats and extra taps", () => {
	expect(grade(0.55, 1)).toBe("Early");
	expect(grade(0.55, 0)).toBe("Late");
	expect(grade(1.12, 1)).toBe("On time");
	expect(rhythmScore(5, [1, 2], 1)).toBe(50);
});

it("moves from broken chords to pairs, then revisits missed shapes without blaming the bass note", () => {
	const p = { ...defaults(), level: 2, goal: 1 };
	p.recent[3] = 100;
	expect(plan(p).study).toBe(10);
	const q = assess(p, 10, 65, lessons[10]!.line, [0], 2, 30);
	expect(plan(q)).toMatchObject({ study: 10, weak: -1 });
	q.recent[10] = 100;
	expect(plan(q).study).toBe(11);
});
it("teaches hand changes before moving together and revisits weaker pairs", () => {
	const p = { ...defaults(), goal: 3, level: 2 };
	for (const id of [13, 14, 15]) {
		expect(plan(p).study).toBe(id);
		p.recent[id] = 100;
	}
	p.recent[14] = 72;
	expect(plan(p).study).toBe(14);
});

it("preserves capped time and goals across New Year and drops days outside the last week", () => {
	const p = { ...defaults(), day: "2026-12-31", minutes: 5, seconds: [420, 90, 90, 60] };
	const next = rollDay(p, new Date(2027, 0, 1));
	expect(next.seconds).toEqual([0, 0, 0, 0]);
	expect(next.history).toEqual([{ day: "2026-12-31", minutes: 5, seconds: 300 }]);
	const changed = { ...next, minutes: 10, seconds: [45, 0, 0, 0] };
	expect(week(changed, new Date(2027, 0, 1)).slice(-2)).toMatchObject([
		{ minutes: 5, seconds: 300 },
		{ minutes: 10, seconds: 45 },
	]);
	expect(rollDay(changed, new Date(2027, 0, 7)).history).toEqual([{ day: "2027-1-1", minutes: 10, seconds: 45 }]);
	expect(rollDay(changed, new Date(2027, 0, 8)).history).toEqual([]);
});
