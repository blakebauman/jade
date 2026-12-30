import { expect, it } from "vitest";
import { budgetFor, drawnBySoftware, Pace } from "./quality.ts";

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

it("counts very long frames when they come one after another, but not a tab coming back", () => {
	const slow = new Pace();
	play(slow, 6, (s) => 700 * s * s + 100);
	expect(slow.scale).toBeLessThan(1);
	const back = new Pace();
	for (let i = 0; i < 20; i++) {
		back.frame(0.5);
		play(back, 1, () => 16.7);
	}
	expect(back.scale).toBe(1);
});

it("draws the lightest city without a graphics chip, unless someone picks more", () => {
	expect(drawnBySoftware("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)")).toBe(true);
	expect(drawnBySoftware("ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)")).toBe(false);
	expect(budgetFor("auto", false, true)).toMatchObject({ shadow: 0, bloom: false });
	expect(budgetFor("high", false, true)).toEqual(budgetFor("high", false));
});
