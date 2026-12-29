import { expect, it } from "vitest";
import type { Run } from "./pace.ts";
import { finishResult, sectionTimes } from "./result.ts";
import { finish } from "./ride.ts";

it("separates a clean first ride from beating a previous score", () => {
	expect(finishResult(2000, 0, 35, null, 0)).toMatchObject({ title: "Clean run!", pace: "First trail time", scoreRecord: false });
	expect(finishResult(2100, 2000, 34.1, -0.9, 1)).toMatchObject({
		title: "New best!",
		scoreLabel: "+100 pts",
		pace: "0.90 s faster",
		faster: true,
	});
});
it("recognizes faster times independently from the score", () => {
	expect(finishResult(1400, 1800, 35, -1.23, 0)).toMatchObject({ title: "Fastest!", scoreLabel: "Best 1800", pace: "1.23 s faster" });
	expect(finishResult(1800, 1800, 35, 1.11, 1)).toMatchObject({ title: "Finish!", pace: "1.11 s behind" });
	expect(finishResult(1800, 1800, 34.996, -0.008, 1).pace).toBe("Matched best time");
});

function timedRun(seed: number, fallAt = Infinity): Run {
	return { seed, poses: Array.from({ length: finish + 1 }, (_, d) => [d * 7 + (d >= fallAt ? 240 : 0), 0, 0, 0, 0]) };
}

it("shows the four section lengths and the right opening name without comparing unrelated seeds", () => {
	const rows = sectionTimes(timedRun(45), timedRun(42));
	expect(rows[0]?.name).toBe("Canyon flow");
	expect(rows.map((row) => row.metres)).toEqual([192, 198, 240, 150]);
	expect(rows.every((row) => row.gain === null)).toBe(true);
	expect(rows.reduce((sum, row) => sum + row.time, 0)).toBe(4550);
});

it("attributes a two-second penalty only to the section that contains the fall", () => {
	const clean = timedRun(42);
	const fall = timedRun(42, 280);
	expect(sectionTimes(fall, clean).map((row) => row.gain)).toEqual([0, -200, 0, 0]);
	expect(sectionTimes(clean, fall).map((row) => row.gain)).toEqual([0, 200, 0, 0]);
});
