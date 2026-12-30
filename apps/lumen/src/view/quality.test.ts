import { expect, it } from "vitest";
import { Pace } from "./quality.ts";

/** Runs `seconds` of frames, each as long as `ms` says for the scale it's drawn at. */
function play(pace: Pace, seconds: number, ms: (scale: number) => number) {
	for (let t = 0; t < seconds; ) {
		const dt = ms(pace.scale) / 1000;
		pace.frame(dt);
		t += dt;
	}
}

it("draws fewer pixels when that's what makes it late, and keeps to it", () => {
	const pace = new Pace();
	play(pace, 20, (s) => Math.max(16.7, 30 * s * s));
	expect(pace.scale).toBeLessThan(0.85);
	expect(pace.scale).toBeGreaterThan(0.5);
});

it("puts the picture back when something else holds the frame rate down", () => {
	const pace = new Pace();
	play(pace, 12, () => 33.3);
	expect(pace.scale).toBe(1);
	play(pace, 30, () => 33.3);
	expect(pace.scale).toBe(1);
});

it("tries again when things get much worse", () => {
	const pace = new Pace();
	play(pace, 12, () => 33.3);
	play(pace, 12, (s) => Math.max(33.3, 60 * s * s));
	expect(pace.scale).toBeLessThan(1);
});
