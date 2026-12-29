import { expect, it } from "vitest";
import { course, deckLength, finish } from "./ride.ts";
import { across, profile } from "./surface.ts";
import { terrainGeometry } from "./terrain.ts";
import { verge } from "./verge.ts";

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

it("joins both rock shelves to the same trail and keeps their lips within steering range", () => {
	for (let seed = 1; seed <= 32; seed++) {
		const t = course(seed);
		expect(t.drops[0]!.side).toBe(-t.drops[1]!.side);
		for (const drop of t.drops) {
			const bed = profile(t, drop.d);
			expect(bed.split).toBe(1);
			const landing = profile(t, drop.d + 19);
			expect(landing.split).toBe(1);
			expect(landing.half).toBeGreaterThan(bed.half);
			expect(landing.lip).toBe(0);
			expect(Math.abs(bed.alternate) + bed.half).toBeLessThan(across(4.45));
			expect(bed.ground(bed.alternate)).toBeGreaterThan(bed.ground(bed.line) + 0.4);
			for (const d of [drop.d - 17, drop.d + 31]) {
				const join = profile(t, d);
				expect(join.alternate).toBe(join.line);
				expect(join.split).toBe(0);
			}
		}
	}
});

it("keeps ledges and new foliage clear of both riding lines within the chunk budget", () => {
	for (const seed of [42, 43, 44, 45]) {
		const t = course(seed);
		for (let start = 0; start < finish; start += 48) {
			let clearance = Infinity,
				count = 0;
			verge(t, start, (a, b, c) => {
				count++;
				for (const [x, y, z] of [a, b, c]) {
					const bed = profile(t, -z);
					const off = x - t.x(-z);
					const width = off < bed.line ? bed.left : bed.right;
					clearance = Math.min(clearance, Math.abs(off - bed.line) - 0.7 * width);
					if (bed.split > 0.45) clearance = Math.min(clearance, Math.abs(off - bed.alternate) - 0.7 * bed.half);
					if (!Number.isFinite(y)) throw Error("Invalid verge height");
				}
			});
			expect(clearance).toBeGreaterThan(0);
			expect(count).toBeLessThanOrEqual(1000);
		}
	}
});
