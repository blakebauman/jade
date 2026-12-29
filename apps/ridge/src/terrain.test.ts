import { expect, it } from "vitest";
import { course, deckLength, finish } from "./ride.ts";
import { across, profile } from "./surface.ts";
import { terrainGeometry } from "./terrain.ts";

it("routes a single worn line through gates, onto decks and clear of hazards", () => {
	for (let seed = 42; seed < 74; seed++) {
		const t = course(seed);
		for (const f of t.features) {
			expect(Math.abs(profile(t, f.d).line - across(f.x))).toBeLessThan(across(1.65));
			if (f.obstacle === "clear") continue;
			const distance = Math.abs(profile(t, f.d + 30).line - across(f.side * 1.35));
			if (f.obstacle === "ramp") expect(distance).toBeLessThan(across(1.9));
			else expect(distance).toBeGreaterThan(across(1.9));
		}
	}
});

it("keeps the traverse narrow with a groove between rising and falling slopes", () => {
	for (let seed = 42; seed < 50; seed++) {
		const t = course(seed);
		for (let d = 12; d < finish; d += 4) {
			const { left, right, line, ground } = profile(t, d);
			expect(left + right).toBeGreaterThan(1);
			expect(left + right).toBeLessThan(3.5);
			expect(Math.abs(ground(7) - ground(-7))).toBeGreaterThan(1);
			const depth = (ground(line - 0.2) + ground(line + 0.2)) / 2 - ground(line);
			const onDeck = t.features.some((f) => f.obstacle === "ramp" && d >= f.d + 30 - deckLength && d <= f.d + 30);
			if (onDeck) expect(depth).toBeCloseTo(0, 6);
			else expect(depth).toBeGreaterThan(0);
		}
	}
});

it("matches surface geometry and shading across chunk boundaries", () => {
	const t = course(45);
	const a = terrainGeometry(t, 144),
		b = terrainGeometry(t, 192);
	for (const name of ["position", "uv", "color", "normal"]) {
		const { array } = a.getAttribute(name);
		const row = array.length / 97;
		expect(array.slice(-row)).toEqual(b.getAttribute(name).array.slice(0, row));
	}
	a.dispose();
	b.dispose();
});
