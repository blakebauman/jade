import { THINGS } from "@jade/core/roxy";
import { describe, expect, it } from "vitest";
import { hasModel, modelOf } from "./models.ts";

describe("things in the sky city", () => {
	for (const t of THINGS)
		it(`${t.label} has a shape that stands on the ground and fits in a hand`, () => {
			expect(hasModel(t.id)).toBe(true);
			const layers = Object.values(modelOf(t.id)!);
			const low = Math.min(...layers.map((g) => g.boundingBox!.min.y));
			const high = Math.max(...layers.map((g) => g.boundingBox!.max.y));
			expect(low).toBeGreaterThan(-0.05);
			expect(low).toBeLessThan(0.1);
			expect(high).toBeLessThan(0.85);
			const triangles = layers.reduce((n, g) => n + g.attributes.position!.count / 3, 0);
			expect(triangles).toBeLessThan(6500);
			for (const g of layers) expect(g.attributes.position!.array.every(Number.isFinite)).toBe(true);
		});
	it("shares one shape between copies", () => {
		expect(modelOf("donut")).toBe(modelOf("donut"));
	});
});
