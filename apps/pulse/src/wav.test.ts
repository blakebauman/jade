import { expect, it } from "vitest";
import { fresh } from "./sequencer.ts";
import { mixSong, renderLoop } from "./wav.ts";

it("writes one PCM bar at the device sample rate, rounded to the nearest frame", () => {
	const rate = 44100;
	const bar = 240000 / 108;
	const bytes = renderLoop({ decks: [fresh()], banks: [[]], bar, swing: 50 }, [], rate);
	const view = new DataView(bytes);
	const read = (pos: number) => view.getUint32(pos, true);
	expect(bytes.byteLength).toBe(44 + Math.round((bar * rate) / 1000) * 2);
	expect(read(4)).toBe(bytes.byteLength - 8);
	expect(read(24)).toBe(rate);
	expect(read(28)).toBe(2 * rate);
	expect(read(40)).toBe(bytes.byteLength - 44);
});
it("mixes swung accents, custom banks and unsnapped tails across the seam, respecting mute", () => {
	const a = fresh(),
		b = fresh();
	a.rows[0] = 3;
	a.accents = [2];
	b.hits.push({ phase: 0.999, sound: 0 });
	const loop = { decks: [a, b], banks: [[1], [0]], bar: 1000, swing: 60 };
	const samples = [Float32Array.of(0.125, -0.25), Float32Array.of(0.5)];
	const pcm = () => new Int16Array(renderLoop(loop, samples, 1000), 44);
	const encode = (n: number) => Math.round(32767 * Math.tanh(n));
	const out = pcm();
	expect(out[999]).toBe(encode(0.125));
	expect(out[0]).toBe(encode(0.25));
	expect(out[63]).toBe(0);
	expect(out[75]).toBe(encode(0.7));
	b.muted = true;
	expect(pcm()[0]).toBe(encode(0.5));
	expect(pcm()[999]).toBe(0);
});

it("carries tails between bars at different tempos and wraps only the final seam", () => {
	const a = fresh(),
		b = fresh();
	a.hits = [{ sound: 0, phase: 0.999 }];
	b.rows[0] = 1;
	b.hits = [{ sound: 1, phase: 0.998 }];
	const bars = [
		{ decks: [a], banks: [[0]], bar: 1000, swing: 50 },
		{ decks: [b], banks: [[1]], bar: 500, swing: 60 },
	];
	const { mix, ends } = mixSong(bars, [Float32Array.of(0.125, -0.25), Float32Array.of(0.5, 0.375)], 1000);
	expect(ends).toEqual([1000, 1500]);
	expect(mix[999]).toBeCloseTo(Math.tanh(0.125));
	expect(mix[1000]).toBeCloseTo(Math.tanh(0.25));
	expect(mix[0]).toBeCloseTo(Math.tanh(0.375));
});
it("places repeated downbeats on absolute sample boundaries", () => {
	const a = fresh();
	a.rows[0] = 1;
	const bar = 240000 / 113;
	const { mix, ends } = mixSong(Array(16).fill({ decks: [a], banks: [[0]], bar, swing: 50 }), [Float32Array.of(1)], 44100);
	for (let i = 0; i < 16; i++) {
		expect(mix[Math.round(i * bar * 44.1)]).toBeCloseTo(Math.tanh(1));
		expect(ends[i]).toBe(Math.round((i + 1) * bar * 44.1));
	}
});
