import { expect, it } from "vitest";
import type { AudioKit } from "./audio.ts";
import { Clock, eventTime, judge, position, Run } from "./engine.ts";
import { compile, drills, lessons, songs } from "./music.ts";
import { Session } from "./session.ts";
import { createSeededRandom } from "./utils/random.ts";

it("uses inclusive windows and timestamps", () => {
	expect([-111, -110, -46, -45, 45, 46, 110, 111].map(judge)).toEqual([
		"Miss",
		"Early",
		"Early",
		"Perfect",
		"Perfect",
		"Late",
		"Late",
		"Miss",
	]);
	expect(eventTime(2, 360, 300)).toBe(1940);
	expect(position(1940, 1940)).toBe(1);
});
it("freezes across interruptions", () => {
	const c = new Clock();
	c.seek(500, -50);
	c.pause(700);
	c.pause(900);
	c.resume(9500);
	expect(c.read(9550)).toBe(200);
});
it("rolls incomplete chords and dropped tails back atomically", () => {
	const r = new Run([
		{ at: 0, mask: 1, length: 0 },
		{ at: 500, mask: 9, length: 250 },
	]);
	r.press(0, 0);
	r.press(3, 500);
	r.check(611);
	expect(r.held).toBe(0);
	r.press(0, 500);
	r.press(3, 520);
	r.release(3, 749);
	expect([r.index, r.score, r.streak, r.misses, r.held]).toEqual([1, 100, 1, 2, 0]);
	r.press(3, 510);
	r.press(0, 500);
	r.check(750);
	expect(r.stars).toBe(3);
});

for (const song of [...songs, ...lessons])
	it(song.name, () => {
		const { notes } = compile(song, lessons.includes(song));
		const rng = createSeededRandom(197);
		for (const mode of ["perfect", "late", "jitter", "random"]) {
			const r = new Run(notes);
			for (const n of notes) {
				if (mode === "random") {
					while (!r.failed && r.current === n) {
						r.press(Math.floor(rng() * 4), n.at + rng() * 500 - 250);
						r.check(n.at + 600);
					}
					if (r.failed) break;
					continue;
				}
				const t = n.at + (mode === "perfect" ? 0 : mode === "late" ? 80 : rng() * 200 - 100);
				for (let i = 0; i < 4; i++) if (n.mask & (1 << i)) r.press(i, t);
				r.check(n.at + n.length + 111);
			}
			if (process.env.PULSE_BOTS)
				console.log(
					JSON.stringify({ song: song.name, mode, score: r.score, max: r.max, stars: r.stars, misses: r.misses, perfect: r.perfects }),
				);
			if (mode === "random") expect(r.failed).toBe(true);
			else {
				expect(r.index).toBe(notes.length);
				if (mode === "perfect") expect(r.stars).toBe(3);
				if (mode === "late") expect(r.perfects).toBe(0);
				if (mode === "jitter") expect([1, 2]).toContain(r.stars);
			}
		}
	});

it("cancels the lookahead on rewind and rebuilds the same timed backing", () => {
	let stops = 0;
	const times: number[] = [];
	const audio = {
		ctx: { currentTime: 0 },
		stop() {
			stops++;
		},
		play(_: number, t: number) {
			times.push(t);
		},
	};
	const session = new Session(audio as unknown as AudioKit, songs[0]!, false, 0);
	session.seek(-100);
	session.tick();
	expect(times.at(-1)).toBeCloseTo(0.1);
	session.update(0, 0, true);
	const n = session.run.current!;
	audio.ctx.currentTime = (n.at + 300) / 1000;
	session.tick();
	expect(session.time).toBeCloseTo(n.at - 1300);
	expect([session.run.index, session.run.score, session.run.streak, session.run.misses, stops]).toEqual([1, 100, 1, 1, 3]);
	session.pause();
	const frozen = session.time;
	audio.ctx.currentTime += 20;
	session.resume();
	expect(session.time).toBeCloseTo(frozen);
	audio.ctx.currentTime += 1.25;
	session.tick();
	expect(times.at(-1)).toBeCloseTo(audio.ctx.currentTime + 0.05);
});
it("honors a queued early release even when the render clock just crossed the tail", () => {
	const audio = { ctx: { currentTime: 0 }, stop() {}, play() {} };
	const session = new Session(audio as unknown as AudioKit, songs[2]!, false, 0);
	const tail = session.run.current!.length;
	session.seek(0);
	session.update(0, 0, true);
	audio.ctx.currentTime = (tail + 5) / 1000;
	session.tick();
	session.update(tail - 1, 0, false);
	expect([session.run.score, session.run.misses, session.run.index]).toEqual([0, 1, 0]);
});
it("restores the backing tail without repeating its attack on resume", () => {
	const calls: number[][] = [];
	const audio = {
		ctx: { currentTime: 0 },
		stop() {},
		play(sound: number, time: number) {
			calls.push([sound, time]);
		},
	};
	const session = new Session(audio as unknown as AudioKit, songs[0]!, false, 0);
	session.seek(0);
	session.tick();
	audio.ctx.currentTime = 0.2;
	session.pause();
	audio.ctx.currentTime = 11;
	session.resume();
	expect(calls).toEqual([
		[4, 0],
		[4, 10.8],
	]);
	session.tick();
	expect(calls).toHaveLength(2);
});

it("separates miss causes from the timing of completed hits", () => {
	const run = new Run([{ at: 0, mask: 9, length: 300 }]);
	run.press(1, 0);
	run.check(111);
	run.press(0, 0);
	run.release(0, 20);
	run.press(0, 0);
	run.check(111);
	run.press(0, 0);
	run.press(3, 0);
	run.release(0, 250);
	expect(run.reasons).toEqual({ beat: 1, pad: 1, pair: 2, release: 1 });
	expect(run.focus).toBe("pair");
	expect(run.misses).toBe(5);
	expect(run.histogram.reduce((a, b) => a + b)).toBe(0);
	run.press(0, 0);
	run.press(3, 0);
	run.check(300);
	expect(run.histogram[5]).toBe(1);
	expect(run.score).toBe(100);
});
it("awards one star at 35% unless all retries were used", () => {
	const run = new Run([{ at: 0, mask: 1, length: 0 }]);
	run.score = 34;
	expect(run.stars).toBe(0);
	run.score = 35;
	expect(run.stars).toBe(1);
	for (let i = 0; i < 10; i++) run.check(111);
	expect(run.stars).toBe(0);
});

it("mirrors every demonstration in the response bar including pairs and tails", () => {
	for (const track of [...lessons, ...Object.values(drills)]) {
		const chart = compile(track, true);
		expect(chart.demos.length).toBeGreaterThan(0);
		expect(chart.demos).toHaveLength(chart.notes.length);
		chart.demos.forEach((demo, i) => {
			const note = chart.notes[i]!;
			expect(demo.at + 4 * chart.beat).toBeCloseTo(note.at);
			expect(demo.mask).toBe(note.mask);
			expect(demo.length).toBe(note.length);
			const cues = chart.events.filter((e) => e.demo && e.at === demo.at);
			expect(cues.reduce((mask, cue) => mask | (1 << cue.sound), 0)).toBe(demo.mask);
		});
	}
});

it("coaches the latest mistake and clears the cue on success", () => {
	const r = new Run([{ at: 0, mask: 9, length: 200 }]);
	r.check(111);
	expect(r.lastMiss).toBe("beat");
	r.press(1, 0);
	expect(r.lastMiss).toBe("pad");
	r.press(0, 0);
	r.release(0, 10);
	expect(r.lastMiss).toBe("pair");
	r.press(0, 0);
	r.press(3, 0);
	r.release(3, 50);
	expect(r.lastMiss).toBe("release");
	r.press(0, 0);
	r.press(3, 0);
	r.check(200);
	expect(r.lastMiss).toBeNull();
	expect(r.index).toBe(1);
});
