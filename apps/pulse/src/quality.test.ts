import { expect, it } from "vitest";
import { AdaptiveScale, readQuality, renderRatio } from "./quality.ts";

it("distinguishes CSS size, device pixels, per-mode budgets and GPU limits", () => {
	expect(readQuality(null)).toBe("Auto");
	expect(readQuality("invalid")).toBe("Auto");
	expect(renderRatio("Ultra", 1920, 1080, 2, 8192, 8192)).toBe(2);
	expect(renderRatio("High", 3840, 2160, 1, 8192, 8192)).toBeCloseTo(2 / 3);
	expect(renderRatio("High", 3440, 1440, 1, 8192, 8192)).toBe(1);
	expect(renderRatio("Ultra", 3840, 2160, 1, 2048, 2048)).toBeCloseTo(2048 / 3840);
	expect(renderRatio("Performance", 390, 844, 3, 8192, 8192)).toBe(1);
	expect(renderRatio("Auto", 390, 844, 3, 8192, 8192)).toBe(1.5);
	expect(renderRatio("Performance", 3840, 2160, 1, 8192, 8192) ** 2 * 3840 * 2160).toBeCloseTo(1800000);
});
it("adapts after sustained load, ignores interruptions and recovers gradually", () => {
	const a = new AdaptiveScale();
	a.reset(1920, 1080, 1);
	let now = 1000;
	const frames = (n: number, dt: number) => {
		for (let i = 0; i < n; i++) {
			now += dt;
			a.observe(now);
		}
	};
	frames(1, 16);
	frames(1, 5000);
	frames(80, 16.67);
	expect(a.ratio).toBe(1);
	frames(48, 30);
	expect(a.ratio).toBeCloseTo(0.82);
	frames(90, 16.67);
	expect(a.ratio).toBeCloseTo(0.82);
	frames(550, 16.67);
	expect(a.ratio).toBe(1);
	frames(800, 33);
	expect(a.ratio).toBeCloseTo(Math.sqrt(850000 / (1920 * 1080)));
});
