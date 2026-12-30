import { expect, it } from "vitest";
import type { AudioKit } from "./audio.ts";
import { Run } from "./engine.ts";
import { compile, songs } from "./music.ts";
import { PerformanceLights } from "./performance.ts";
import { Session } from "./session.ts";

it("keeps the lighting clock behind lookahead and rebuilds decays on rewind", () => {
	const lights = new PerformanceLights();
	const hits = new Float64Array(4).fill(-Infinity);
	const chart = compile(songs[0]!);
	expect([...lights.read(-1, chart, hits, 0)]).toEqual([0, 0, 0, 0, 0, 0, 0]);
	const onset = lights.read(0, chart, hits, 0)[0]!;
	expect(onset).toBeGreaterThan(0);
	const phase = lights.read(64, chart, hits, 0)[0]!;
	expect(phase).toBeLessThan(onset);
	hits[2] = 67;
	expect(lights.read(67, chart, hits, 0)[2]).toBe(1);
	lights.read(4200, chart, hits, 0);
	lights.reset();
	expect(lights.read(64, chart, hits, 0)[0]).toBe(phase);
	lights.commit(100, { at: 50, mask: 9, length: 50 }, true, 20);
	expect([...lights.read(100, chart, hits, 20)].slice(4)).toEqual([1, 1, 0]);
	expect(lights.read(100 + chart.beat / 2, chart, hits, 20)[6]).toBeCloseTo(0.5);
	expect(lights.read(100 + chart.beat, chart, hits, 21)[6]).toBe(1);
	lights.reset();
	expect([...lights.read(64, chart, hits, 0)].slice(4)).toEqual([0, 0, 0]);
});
it("breaks a Perfect run on an off-center hit or miss without changing multiplier scoring", () => {
	const run = new Run(compile(songs[0]!).notes);
	for (let i = 0; i < 10; i++) {
		const n = run.current!;
		run.press(Math.log2(n.mask), n.at + (i === 8 ? 80 : 0));
	}
	expect([run.streak, run.precision, run.bestPrecision]).toEqual([10, 1, 8]);
	run.check(run.current!.at + 150);
	expect([run.streak, run.precision, run.bestPrecision]).toEqual([10, 0, 8]);
});
it("sounds one release per completed linked hold, none for a dropped tail", () => {
	const sounds: number[] = [];
	const audio = {
		ctx: { currentTime: 0 },
		stop() {},
		play(id: number, when?: number) {
			if (when === undefined) sounds.push(id);
		},
	};
	const s = new Session(audio as unknown as AudioKit, songs[5]!, false, 0);
	const n = s.run.current!;
	for (const attempt of [false, true]) {
		s.update(n.at, 0, true);
		s.update(n.at, 3, true);
		s.update(n.at + n.length + (attempt ? 1 : -1), 0, false);
		expect(sounds.length).toBe(attempt ? 1 : 0);
	}
	expect(sounds).toEqual([35]);
	expect(s.lights.releases[0]).toBe(s.lights.releases[3]);
});
