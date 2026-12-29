import { afterEach, expect, it, vi } from "vitest";
import { atTime, duration, RaceBook, type Run, sample, split } from "./pace.ts";
import { finish, Ride, step } from "./ride.ts";

function record(seed: number, pedal: boolean) {
	const run: Run = { seed, poses: [] };
	const r = new Ride(seed, () => {});
	r.phase = "riding";
	sample(run, r);
	if (pedal) r.press("pedal");
	for (let i = 0; i < 16000 && r.phase === "riding"; i++) {
		r.tick();
		sample(run, r);
	}
	expect(run.poses).toHaveLength(finish + 1);
	expect(duration(run)).toBeCloseTo(r.time, 6);
	return run;
}

afterEach(() => {
	vi.unstubAllGlobals();
});
it("interpolates both ways through a complete run including crash penalties", () => {
	const run = record(42, true);
	for (const d of [0, 20.7, 137.8, 138, 214, 600.5, finish]) {
		expect(atTime(run, split(run, d)).d).toBeCloseTo(d, 6);
	}
	expect(run.poses.some((p, i) => i > 0 && p[0] - run.poses[i - 1]![0] >= 2 / step)).toBe(true);
	expect(atTime(run, 999).d).toBe(finish);
});
it("keeps the quickest complete ride per trail and separates player histories", () => {
	const store = new Map<string, string>();
	vi.stubGlobal("localStorage", {
		getItem: (key: string) => store.get(key),
		setItem: (key: string, value: string) => store.set(key, value),
	});
	const book = new RaceBook("player1");
	const fast = record(42, true),
		slow = record(42, false);
	expect(duration(fast)).toBeLessThan(duration(slow));
	book.save(slow);
	book.save(fast);
	book.save(slow);
	book.save({ seed: 42, poses: [] });
	expect(JSON.stringify(new RaceBook("player1").find(42))).toBe(JSON.stringify(fast));
	expect(new RaceBook("player2").find(42)).toBeUndefined();
	for (let seed = 43; seed <= 50; seed++) book.save({ ...fast, seed });
	expect(book.runs).toHaveLength(8);
	expect(new RaceBook("player1").find(42)).toBeUndefined();
});
it("ignores broken records and keeps racing if local storage is unavailable", () => {
	vi.stubGlobal("localStorage", {
		getItem: () => '[null,{"seed":42,"poses":[[]]}]',
		setItem: () => {
			throw Error("full");
		},
	});
	const book = new RaceBook("player");
	expect(book.runs).toEqual([]);
	book.save(record(45, true));
	expect(book.find(45)).toBeDefined();
});
it("interpolates wheel lift across a legacy five-value pose", () => {
	const run = record(42, true);
	expect(run.poses[0]).toHaveLength(5);
	run.poses[1]![5] = 90;
	const book = new RaceBook("mixed");
	book.save(run);
	const saved = book.find(42)!;
	expect(atTime(saved, split(saved, 0.5)).manual).toBeCloseTo(0.45);
	expect(atTime(saved, split(saved, 2)).manual).toBe(0);
});
