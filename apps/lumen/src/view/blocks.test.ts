import { expect, it } from "vitest";
import { KIND, N, SIZE, ZONES } from "../sim/data.ts";
import { BLOCKS, block, joined, packing } from "./blocks.ts";

const none = () => new Int32Array(SIZE).fill(-1);
const full = (kind: number) => ({
	kind: new Uint8Array(SIZE).fill(kind),
	level: new Uint8Array(SIZE).fill(5),
	fill: new Uint8Array(SIZE).fill(255),
});

it("packs the map the same way every time, and never puts a square in two blocks", () => {
	const a = packing(7);
	expect(packing(7)).toEqual(a);
	for (let i = 0; i < SIZE; i++) {
		const b = a[i]!;
		if (b >= 0) expect([b, b + 1, b + N, b + N + 1]).toContain(i);
	}
	expect(a.filter((b) => b >= 0).length / SIZE).toBeGreaterThan(0.6);
});

it("only joins four of a kind that are tall and busy, and keeps them joined while people come and go", () => {
	const pack = packing(7);
	const c = full(KIND.homes);
	const one = joined(c, pack, none());
	const at = one.findIndex((b, i) => b === i);
	expect(at).toBeGreaterThanOrEqual(0);
	c.fill[at + 1] = 40;
	expect(joined(c, pack, none())[at]).toBe(-1);
	expect(joined(c, pack, one)[at]).toBe(at);
	c.level[at + N] = 4;
	expect(joined(c, pack, one)[at]).toBe(-1);
	expect(joined({ ...full(KIND.road) }, pack, none()).every((b) => b === -1)).toBe(true);
});

it("draws every block on its own four plots, for a fair number of triangles", () => {
	for (const z of ZONES)
		for (let look = 0; look < BLOCKS; look++)
			for (const far of [false, true]) {
				const g = block(z, look, far);
				g.computeBoundingBox();
				const b = g.boundingBox!;
				expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), `${z} ${look}`).toBeLessThan(1.01);
				expect(g.getAttribute("position").count / 3, `${z} ${look} ${far}`).toBeLessThan(far ? 1300 : 5600);
			}
});
