import { expect, it } from "vitest";
import { drawingSize } from "./display.ts";

it.each([
	[1920, 1080, 1],
	[2560, 1440, 1],
	[3440, 1440, 1],
	[5120, 1440, 1],
	[1512, 982, 2],
	[1920, 1080, 2],
	[3840, 2160, 1],
])("keeps desktop detail at %i by %i with density %i", (width, height, dpr) => {
	expect(drawingSize(width, height, dpr, false, 16384)).toEqual({ width: width * dpr, height: height * dpr });
});

it("preserves the aspect ratio under mobile, high density and hardware limits", () => {
	for (const [w, h, dpr, touch, limit] of [
		[1024, 1366, 2, true, 8192],
		[3440, 1440, 2, false, 16384],
		[5120, 1440, 1, false, 4096],
	] as const) {
		const size = drawingSize(w, h, dpr, touch, limit);
		expect(size.width / size.height).toBeCloseTo(w / h, 2);
		expect(Math.max(size.width, size.height)).toBeLessThanOrEqual(limit);
		expect(size.width * size.height).toBeLessThanOrEqual((touch ? 3200000 : 4096 * 2304) * 1.001);
	}
});

it("limits the backing buffer on software WebGL without changing the layout ratio", () => {
	const size = drawingSize(1920, 1080, 2, false, 16384, true);
	expect(size).toEqual({ width: 800, height: 450 });
});
