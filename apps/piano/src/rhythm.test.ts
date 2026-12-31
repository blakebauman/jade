import { expect, it } from "vitest";
import { beatMap, focusRange, holdTime, tempoAdvice } from "./rhythm.ts";

it("keeps rests inside a practice phrase and trims both ends", () => {
	const beats = [1, 0, 1, 1, 0, 2, 1];
	expect(beatMap(3, beats, 1)).toEqual({ starts: [0, 1, 3], lengths: [1, 1, 2], rests: [2], total: 5 });
	expect(beatMap(1, beats, 2)).toEqual({ starts: [0], lengths: [1], rests: [], total: 1 });
	expect(beatMap(3)).toEqual({ starts: [0, 1, 2], lengths: [1, 1, 1], rests: [], total: 3 });
});
it("holds scale with the chosen tempo", () => {
	expect(holdTime(4, 60)).toBe(3760);
	expect(holdTime(2, 120)).toBe(880);
});

it("suggests a single speed step only after steady playing or a difficult run", () => {
	const best = Array(5).fill("On time");
	expect(tempoAdvice(best, 100, 80).target).toBe(100);
	expect(tempoAdvice(best, 100, 120).target).toBe(120);
	expect(tempoAdvice(best, 83, 80).target).toBe(80);
	expect(tempoAdvice(["Missed"], 0, 80).target).toBe(65);
	expect(tempoAdvice(["Missed"], 0, 50).target).toBeNull();
	expect(tempoAdvice(["A little early", "On time"], 100, 80).target).toBe(80);
	expect(tempoAdvice(["Unrecorded", ...best], 100, 80).target).toBe(80);
	expect(tempoAdvice(["Released early", ...best], 83, 80).tip).toContain("hold");
	expect(tempoAdvice(["Played through rest", ...best], 83, 80).tip).toContain("Lift");
});
it("keeps a three-step loop inside both ends of the lesson", () => {
	expect(focusRange(0, 5)).toEqual([0, 3]);
	expect(focusRange(3, 8)).toEqual([2, 5]);
	expect(focusRange(7, 8)).toEqual([5, 8]);
	expect(focusRange(1, 2)).toEqual([0, 2]);
});
