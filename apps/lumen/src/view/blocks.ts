import type { ZoneId } from "../sim/data.ts";
import { KIND, N, SIZE } from "../sim/data.ts";
import { Kit, PART, type Paint, ring, round } from "./kit.ts";

const W = PART.windows;
const G = PART.glow;
/** How many looks each kind of block has. */
export const BLOCKS = 3;
/** How full each of the four has to be before they become one. */
const FULL = 120;
const corners = (i: number) => [i, i + 1, i + N, i + N + 1] as const;

/** A fixed order for the map's squares, so which four belong together never depends on how the city grew. */
function shuffle(seed: number) {
	const key = (i: number) => {
		let n = Math.imul(i + 1, 374761393) + Math.imul(seed + 7, 668265263);
		n = Math.imul(n ^ (n >>> 13), 1274126177);
		return (n ^ (n >>> 16)) >>> 0;
	};
	const keys = Array.from({ length: SIZE }, (_, i) => key(i));
	return keys.map((_, i) => i).sort((a, b) => keys[a]! - keys[b]! || a - b);
}

/** Every square's place in one packing of two by two blocks: its block's first corner, or -1. */
export function packing(seed: number) {
	const of = new Int32Array(SIZE).fill(-1);
	for (const i of shuffle(seed)) {
		if (i % N === N - 1 || i >= SIZE - N) continue;
		if (corners(i).some((k) => of[k]! >= 0)) continue;
		for (const k of corners(i)) of[k] = i;
	}
	return of;
}

type Grown = { kind: Uint8Array; level: Uint8Array; fill: Uint8Array };
/**
 * Which of those blocks stand as one great building now: four of the same kind, all as tall as they go and busy. `was`
 * keeps one standing while people come and go, so it doesn't flicker apart.
 */
export function joined(c: Grown, pack: Int32Array, was: Int32Array) {
	const out = new Int32Array(SIZE).fill(-1);
	for (let i = 0; i < SIZE; i++) {
		const k = c.kind[i]!;
		if (pack[i] !== i || k < KIND.homes || k > KIND.works) continue;
		const need = was[i] === i ? 1 : FULL;
		if (corners(i).every((q) => c.kind[q] === k && c.level[q] === 5 && c.fill[q]! >= need)) for (const q of corners(i)) out[q] = i;
	}
	return out;
}

/** A great building on four plots: two tiles wide, with a shape that can be picked out from across the bay. */
export function block(zone: ZoneId, look: number, far: boolean) {
	const k = new Kit(true);
	const bend = far ? 1 : 4;
	const sides = far ? 10 : 24;
	const lot = (paint: Paint) => k.rise(round(1.92, 1.92, 0.16, far ? 0 : 2), 0, 0, 0, 0.04, { paint });
	const garden = (x: number, z: number, y: number, r = 0.12, n = 3) => {
		if (far) return;
		for (let i = 0; i < n; i++)
			k.bush(
				r * (0.8 + (i % 2) * 0.35),
				x + Math.cos(i * 2.4 + x) * r * 1.5,
				z + Math.sin(i * 2.4 + z) * r * 1.5,
				y,
				i % 2 ? "leaf" : "fern",
				6,
			);
	};
	if (zone === "homes") homes();
	else if (zone === "shops") shops();
	else works();
	return k.build();

	function homes() {
		lot("fern");
		for (const [x, z] of [
			[0.72, 0.72],
			[-0.72, 0.72],
			[0.72, -0.72],
			[-0.72, -0.72],
		] as const)
			garden(x, z, 0.04, 0.1, 2);
		if (look === 0) {
			// A sail: two curved slabs leaning together over a hollow, gardens strung across it.
			const h = 6.4;
			const floors = far ? 7 : 16;
			for (const s of [-1, 1]) {
				const top = s < 0 ? h : h * 0.8;
				for (let i = 0; i < floors; i++) {
					const [a, b] = [i / floors, (i + 1) / floors];
					const [lo, hi] = [0.04 + top * a, 0.04 + top * b];
					const x = s * (0.56 - Math.sin(a * Math.PI * 0.62) * 0.3);
					const d = 1.52 - a * a * 0.85;
					const shape = round(0.5 - a * 0.14, d, 0.2, bend);
					const green = i % 5 === 3;
					k.rise(
						shape,
						x,
						s * a * 0.12,
						lo,
						hi - 0.055,
						{ paint: green ? "moss" : i % 2 ? "cream" : "pearl", part: green ? PART.leaf : W, top: null },
						{ soft: true },
					);
					k.band(shape, x, s * a * 0.12, hi - 0.065, 0.065, "pearl", PART.solid, 1.07);
				}
				const x = s * (0.56 - Math.sin(Math.PI * 0.62) * 0.3);
				k.rise(round(0.34, 0.6, 0.12, 2), x, s * 0.12, top, top + 0.26, { paint: "teal", part: PART.glass, top: "leaf" }, { soft: true });
				if (!far) k.hoop(0.25, 0.03, x, s * 0.12, top + 0.26, "mint", G, 20);
			}
			for (const y of [1.6, 2.9, 4.1]) {
				k.box(0.62, 0.07, 0.34, 0, y, 0, { paint: "pearl", top: "leaf" });
				k.box(0.64, 0.025, 0.36, 0, y - 0.02, 0, { paint: "mint", part: G });
				garden(0, 0, y + 0.07, 0.08, 2);
			}
			return;
		}
		if (look === 1) {
			// Three petals round a glass heart, each climbing higher than the last.
			for (const [a, h] of [
				[0.4, 6.9],
				[2.5, 5.5],
				[4.6, 4.3],
			] as const) {
				const [x, z] = [Math.cos(a) * 0.46, Math.sin(a) * 0.46];
				const parts = far ? 5 : 11;
				for (let i = 0; i < parts; i++) {
					const t = i / parts;
					const c = ring(0.42 - t * 0.12, far ? 8 : 16);
					const [lo, hi] = [0.04 + h * t, 0.04 + (h * (i + 1)) / parts];
					const [cx, cz] = [x * (1 - t * 0.28), z * (1 - t * 0.28)];
					k.rise(c, cx, cz, lo, hi - 0.07, { paint: i % 3 === 1 ? "blush" : "pearl", part: W, top: null }, { soft: true });
					k.band(c, cx, cz, hi - 0.08, 0.08, i % 4 === 2 ? "leaf" : "pearl", i % 4 === 2 ? PART.leaf : PART.solid, 1.1);
				}
				const [cx, cz] = [x * 0.74, z * 0.74];
				k.dome(0.3, cx, cz, h + 0.03, { paint: "teal", part: PART.glass }, far ? 7 : 16, far ? 2 : 4, 0.9);
				k.hoop(0.36, 0.035, cx, cz, h + 0.02, "mint", G, far ? 8 : 22);
			}
			k.rise(ring(0.26, far ? 7 : 14), 0, 0, 0.04, 4.9, { paint: "teal", part: PART.glass, top: "pearl" }, { soft: true, grow: 0.7 });
			for (const y of [1.4, 2.8]) {
				k.hoop(0.8, 0.13, 0, 0, y, "pearl", PART.solid, sides);
				k.hoop(0.83, 0.03, 0, 0, y - 0.03, "mint", G, sides);
			}
			return;
		}
		// A hill of terraces: the widest thing on the skyline, planted all the way up to a slim crown.
		const tiers = far ? 6 : 11;
		for (let i = 0; i < tiers; i++) {
			const t = i / tiers;
			const w = 1.4 * (1 - t) ** 0.8 + 0.42;
			const s = round(w * 0.98, w * 0.86, 0.32 * (1 - t) + 0.1, bend);
			const [x, z] = [Math.sin(t * 3) * 0.12, -t * 0.14];
			const [lo, hi] = [0.04 + t * 4.4, 0.04 + ((i + 1) / tiers) * 4.4];
			k.rise(s, x, z, lo, hi - 0.08, { paint: i % 2 ? "cream" : "pearl", part: W, top: null }, { soft: true });
			k.band(s, x, z, hi - 0.08, 0.08, i % 2 ? "leaf" : "pearl", i % 2 ? PART.leaf : PART.solid, 1.04);
			if (i % 3 === 1) k.band(s, x, z, hi - 0.1, 0.02, "mint", G, 1.05);
			if (!far && i < tiers - 2)
				for (let q = 0; q < 5; q++) {
					const a = q * 1.26 + i;
					k.bush(0.075, x + Math.cos(a) * w * 0.44, z + Math.sin(a) * w * 0.38, hi, q % 2 ? "leaf" : "moss", 5);
				}
		}
		k.rise(ring(0.24, far ? 7 : 14), 0.02, -0.14, 4.4, 5.7, { paint: "teal", part: PART.glass, top: "pearl" }, { grow: 0.5, soft: true });
		k.hoop(0.3, 0.035, 0.02, -0.14, 4.75, "mint", G, far ? 8 : 20);
	}

	function shops() {
		lot("paving");
		k.rise(round(1.72, 1.72, 0.2, bend), 0, 0, 0.04, 0.46, { paint: "pearl", part: W, top: "slate" }, { soft: true });
		k.band(round(1.72, 1.72, 0.2, bend), 0, 0, 0.42, 0.045, look === 1 ? "pink" : "violet", G, 1.02);
		if (look === 0) {
			// The tallest thing the city can grow: glass that turns as it climbs to a lit point.
			const steps = far ? 5 : 12;
			const h = 8.2;
			const n = 6;
			let turn = 0;
			for (let i = 0; i < steps; i++) {
				const t = i / steps;
				const r = 0.74 * (1 - t) ** 0.75 + 0.1;
				const next = 0.74 * (1 - (i + 1) / steps) ** 0.75 + 0.1;
				const [lo, hi] = [0.46 + (h - 0.46) * t, 0.46 + ((h - 0.46) * (i + 1)) / steps];
				const twist = 1.7 / steps;
				k.rise(ring(r, n, turn), 0, 0, lo, hi, { paint: i % 4 === 3 ? "deep" : "teal", part: W, top: null }, { grow: next / r, twist });
				if (i % 3 === 2) k.band(ring(next, n, turn + twist), 0, 0, hi - 0.03, 0.06, "violet", G, 1.05);
				turn += twist;
			}
			k.rise(ring(0.085, 6), 0, 0, h, h + 1.1, { paint: "violet", part: G, top: null }, { grow: 0.1 });
			for (const [y, r] of [
				[h * 0.62, 0.62],
				[h * 0.8, 0.46],
			] as const)
				k.hoop(r, 0.045, 0, 0, y, "pink", G, sides);
			return;
		}
		if (look === 1) {
			// A gate: two blades with a hall of light held between them.
			const h = 6.6;
			for (const s of [-1, 1])
				for (const [lo, hi, w, d] of [
					[0.46, h * 0.5, 0.46, 1.3],
					[h * 0.5, h * 0.8, 0.42, 1.12],
					[h * 0.8, s < 0 ? h : h * 0.9, 0.36, 0.9],
				] as const) {
					k.rise(
						round(w, d, 0.06, far ? 0 : 1),
						s * 0.54,
						0,
						lo,
						hi,
						{ paint: s < 0 ? "deep" : "plum", part: W, top: "violet", topPart: G },
						{ grow: 0.96 },
					);
					k.box(0.03, hi - lo - 0.1, 0.07, s * (0.54 + w / 2 + 0.005), lo + 0.05, 0, { paint: s < 0 ? "violet" : "pink", part: G });
				}
			k.rise(round(0.84, 0.86, 0.12, bend), 0, 0, h * 0.66, h * 0.76, { paint: "pearl", part: W, top: "leaf" }, { bottom: true });
			k.hoop(0.4, 0.06, 0, 0, h * 0.655, "pink", G, sides);
			k.box(0.7, 0.07, 0.3, 0, h * 0.34, 0, { paint: "pearl", top: "leaf" });
			garden(0, 0, h * 0.76, 0.1, 3);
			if (!far) for (const z of [-0.74, 0.74]) k.plate(0.9, 0.5, 0, 0.62, z, "pink", G);
			return;
		}
		// Stacked drums, each slid off the last, with a lit seam between every pair.
		let y = 0.46;
		for (const [r, h, x, z, p] of [
			[0.78, 1.3, 0, 0, "teal"],
			[0.66, 1.25, 0.1, -0.06, "deep"],
			[0.58, 1.2, -0.08, 0.05, "teal"],
			[0.48, 1.1, 0.06, 0.04, "plum"],
			[0.36, 0.9, 0, 0, "deep"],
		] as const) {
			k.rise(ring(r, far ? 9 : 20), x, z, y + 0.09, y + h, { paint: p, part: W, top: "slate" }, { soft: true, bottom: true });
			k.rise(ring(r * 0.8, far ? 8 : 16), x, z, y, y + 0.09, { paint: "violet", part: G, top: null }, { soft: true });
			k.band(ring(r, far ? 9 : 20), x, z, y + h - 0.04, 0.05, "pearl", PART.solid, 1.04);
			garden(x + r * 0.55, z + r * 0.45, y + h, 0.08, 2);
			y += h;
		}
		k.dome(0.3, 0, 0, y, { paint: "violet", part: PART.glass }, far ? 8 : 16, far ? 2 : 4, 1);
		k.rise(ring(0.02, 5), 0, 0, y + 0.28, y + 1, { paint: "titanium", top: "pink", topPart: G });
	}

	function works() {
		lot("slate");
		if (look === 0) {
			// A clean furnace: one great drum in a cradle of ribs, its light turning slowly inside.
			k.rise(round(1.74, 1.74, 0.3, bend), 0, 0, 0.04, 0.66, { paint: "graphite", part: W, top: "slate" }, { soft: true });
			k.band(round(1.74, 1.74, 0.3, bend), 0, 0, 0.6, 0.05, "lime", G, 1.02);
			k.rise(ring(0.44, far ? 9 : 20), 0, 0, 0.66, 2.7, { paint: "lime", part: G, top: "pearl" }, { soft: true, grow: 0.82 });
			for (const [y, r] of [
				[0.95, 0.68],
				[1.55, 0.64],
				[2.15, 0.58],
			] as const)
				k.hoop(r, 0.16, 0, 0, y, "pearl", PART.solid, sides);
			for (let i = 0; i < 6; i++) {
				const a = (i / 6) * Math.PI * 2;
				k.rise(
					round(0.13, 0.13, 0.03, 1),
					Math.cos(a) * 0.7,
					Math.sin(a) * 0.7,
					0.66,
					2.75,
					{ paint: "mist", top: null },
					{ lean: [-Math.cos(a) * 0.26, -Math.sin(a) * 0.26] },
				);
			}
			k.dome(0.52, 0, 0, 2.7, { paint: "teal", part: PART.glass }, far ? 8 : 18, far ? 2 : 4, 0.7);
			k.hoop(0.55, 0.05, 0, 0, 2.7, "lime", G, sides);
			return;
		}
		if (look === 1) {
			// Growing halls: stacked glass farms with a crop on every floor.
			const floors = far ? 4 : 7;
			for (let i = 0; i < floors; i++) {
				const h = 3.6 / floors;
				const y = 0.04 + i * h;
				const s = round(1.66 - (i % 2) * 0.16, 1.5 - (i % 2) * 0.1, 0.14, far ? 0 : 2);
				k.rise(s, 0, 0, y, y + h * 0.62, { paint: "teal", part: PART.glass, top: "moss" });
				k.band(s, 0, 0, y + h * 0.62, h * 0.12, "mist", PART.solid, 1.04);
				k.rise(round(1.4, 1.26, 0.1, 1), 0, 0, y + h * 0.74, y + h, { paint: "leaf", part: PART.leaf, top: null });
				k.band(s, 0, 0, y + h * 0.58, 0.025, "lime", G, 1.045);
			}
			for (const x of [-0.5, 0.5])
				k.rise(ring(0.17, far ? 7 : 14), x, -0.42, 3.64, 4.5, { paint: "pearl", top: "lime", topPart: G }, { grow: 0.8, soft: true });
			k.rise(round(0.7, 0.5, 0.08, 1), 0, 0.3, 3.64, 4.05, { paint: "graphite", part: W, top: "slate" });
			if (!far) {
				k.parapet(round(0.7, 0.5, 0.08, 1), 0, 0.3, 4.05, "titanium")
					.fan(-0.18, 0.3, 4.05, 0.17)
					.fan(0.1, 0.36, 4.05, 0.15);
				for (const x of [-0.66, 0.66]) k.fan(x, 0.32, 3.64, 0.16).fan(x, 0.08, 3.64, 0.16);
				k.box(0.05, 0.07, 0.6, 0, 3.66, -0.32, { paint: "mist" }).box(0.9, 0.05, 0.06, 0, 3.66, -0.66, { paint: "copper" });
			}
			return;
		}
		// Four towers and a gantry: where the city's hover cars are put together.
		for (const [x, z, h] of [
			[-0.5, -0.5, 3.4],
			[0.5, -0.5, 2.9],
			[-0.5, 0.5, 2.5],
			[0.5, 0.5, 3.1],
		] as const) {
			const s = round(0.76, 0.76, 0.12, far ? 0 : 2);
			k.rise(s, x, z, 0.04, h, { paint: x * z > 0 ? "mist" : "titanium", part: W, top: "graphite" });
			for (const y of [0.3, 0.62, 0.94]) k.band(s, x, z, h * y, 0.04, "lime", G, 1.02);
			k.rise(round(0.44, 0.44, 0.08, 1), x, z, h, h + 0.26, { paint: "graphite", part: W, top: "slate" });
			if (!far)
				k.parapet(s, x, z, h, "titanium")
					.fan(x - 0.06, z, h + 0.26, 0.16)
					.fan(x - 0.29, z + 0.06, h, 0.1)
					.fan(x - 0.29, z - 0.1, h, 0.1);
			if (!far) k.rise(ring(0.07, 8), x + 0.2, z + 0.2, h, h + 0.5, { paint: "pearl", top: "lime", topPart: G });
		}
		for (const y of [1.1, 1.9]) {
			k.box(1.1, 0.14, 0.26, 0, y, -0.5, { paint: "graphite", top: "lime" }).box(1.1, 0.14, 0.26, 0, y, 0.5, {
				paint: "graphite",
				top: "lime",
			});
			k.box(0.26, 0.14, 1.1, -0.5, y + 0.3, 0, { paint: "graphite", top: "lime" }).box(0.26, 0.14, 1.1, 0.5, y + 0.3, 0, {
				paint: "graphite",
				top: "lime",
			});
		}
		k.rise(ring(0.2, far ? 7 : 14), 0, 0, 0.04, 2.7, { paint: "lime", part: G, top: "pearl" }, { soft: true, grow: 0.8 });
	}
}
