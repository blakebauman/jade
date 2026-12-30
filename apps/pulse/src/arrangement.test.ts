import { expect, it } from "vitest";
import { compile, drills, lessons, songs } from "./music.ts";
import { renderSamples, sampleDuration } from "./samples.ts";

it("keeps all drum pads and leads playable with exact, faded sample tails", () => {
	const rate = 44100;
	const samples = renderSamples(rate);
	for (const [id, pcm] of samples.entries()) {
		expect(pcm.length).toBe(Math.ceil(sampleDuration(id) * rate));
		expect(Math.abs(pcm[0]!)).toBe(0);
		expect(Math.abs(pcm.at(-1)!)).toBe(0);
		const peak = pcm.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
		expect(peak).toBeGreaterThan(0.25);
		expect(peak).toBeLessThan(1);
	}
	for (const song of songs) {
		const { events, duration, beat } = compile(song);
		let previous = 0;
		for (const { at, sound, gain } of events) {
			expect(at).toBeGreaterThanOrEqual(previous);
			expect(at).toBeLessThan(duration);
			expect((at * 4) / beat).toBeCloseTo(Math.round((at * 4) / beat));
			expect(samples[sound < 12 ? song.pack * 12 + sound : sound]).toBeDefined();
			expect(sound < 12 || sound >= 36).toBe(true);
			expect(gain).toBeGreaterThan(0);
			expect(gain).toBeLessThan(0.5);
			previous = at;
		}
	}
});

it("varies each song and its second pass while keeping lessons and drills isolated", () => {
	const hooks = songs.map((song) => {
		const { events, duration } = compile(song);
		const lead = events.filter((e) => e.sound >= 36);
		const first = lead.filter((e) => e.at < duration / 2).map((e) => e.sound);
		expect(first.length).toBeGreaterThan(0);
		expect(first).not.toEqual(lead.slice(first.length).map((e) => e.sound));
		return first.join(",");
	});
	expect(new Set(hooks).size).toBe(songs.length);
	for (const song of [...lessons, ...Object.values(drills)]) {
		for (const e of compile(song, true).events) {
			expect(e.demo ? e.sound < 4 : e.sound === 9).toBe(true);
			expect(e.gain).toBe(e.demo ? 1 : 0.42);
		}
	}
});
