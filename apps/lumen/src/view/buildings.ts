import type { ZoneId } from "../sim/data.ts";
import { Kit, PART, type Paint, ring, round } from "./kit.ts";

/** How many looks each building has. A phone draws fewer, for fewer trips to its graphics chip. */
export const LOOKS = { full: 5, light: 3 };
const W = PART.windows;
const G = PART.glow;
const C = PART.clad;

/**
 * Every home, shop and works, drawn from the kit. One tile is 1 wide. `far` is the cheap one for the distance: the
 * same outline with the small things left off.
 */
export function building(zone: ZoneId, level: number, look: number, far: boolean) {
	const k = new Kit(true);
	const bend = far ? 1 : 3;
	const pick = <T>(...list: T[]) => list[look % list.length]!;
	const lot = (paint: Paint) => k.rise(round(0.94, 0.94, 0.08, far ? 0 : 1), 0, 0, 0, 0.03, { paint });
	if (zone === "homes") homes();
	else if (zone === "shops") shops();
	else works();
	return k.build();

	/** Soft, stacked and planted, in pearl and warm paint with mint light. */
	function homes() {
		const wall: Paint = pick("pearl", "cream", "blush");
		lot("fern");
		const pod = (x: number, z: number, r: number, h: number) => {
			k.rise(ring(r, far ? 6 : 12), x, z, 0.03, h, { paint: wall, part: W, top: null }, { soft: true });
			k.dome(r * 1.08, x, z, h, { paint: pick<Paint>("mist", "titanium", "teal") }, far ? 6 : 12, far ? 1 : 3, 0.5);
			if (!far) k.hoop(r * 1.1, 0.02, x, z, h - 0.01, "mint", G, 12);
		};
		if (level === 1) {
			if (look === 0) {
				pod(-0.18, -0.14, 0.2, 0.2);
				pod(0.22, 0.16, 0.16, 0.16);
			} else if (look === 1) {
				k.rise(round(0.56, 0.38, 0.14, bend), 0, -0.12, 0.03, 0.25, { paint: wall, part: W, top: "moss" }, { soft: true });
				k.rise(round(0.62, 0.44, 0.16, bend), 0, -0.12, 0.25, 0.29, { paint: "pearl", top: "leaf" });
				pod(0.24, 0.24, 0.13, 0.13);
			} else {
				for (const x of [-0.24, 0.06])
					k.rise(
						round(0.27, 0.42, 0.1, bend),
						x,
						-0.08,
						0.03,
						0.27 + x * 0.2,
						{ paint: wall, part: W, top: "teal" },
						{ grow: 0.86, soft: true },
					);
			}
			if (!far) {
				k.bush(0.09, 0.34, -0.3, 0.03).bush(0.08, -0.32, 0.32, 0.03, "moss").bush(0.06, 0.02, 0.36, 0.03, "fern");
				k.box(0.16, 0.012, 0.36, -0.02, 0.03, 0.28, { paint: "paving" });
			}
			return;
		}
		if (level === 2) {
			const n = pick(3, 2, 3);
			for (let i = 0; i < n; i++) {
				const x = (i - (n - 1) / 2) * (0.84 / n);
				const h = 0.42 + ((i + look) % 2) * 0.14;
				const s = round(0.78 / n, 0.54, 0.09, bend);
				k.rise(s, x, -0.1, 0.03, h, { paint: i % 2 ? wall : "pearl", part: W, top: "leaf" }, { soft: true });
				if (!far)
					k.band(s, x, -0.1, h - 0.02, 0.035, "titanium")
						.bush(0.07, x, -0.2, h + 0.01, "moss")
						.box(0.7 / n, 0.02, 0.1, x, 0.2, 0.2, { paint: "pearl" });
			}
			if (!far)
				k.bush(0.08, -0.34, 0.33, 0.03).bush(0.09, 0.3, 0.35, 0.03, "fern").box(0.8, 0.02, 0.03, 0, 0.05, 0.19, { paint: "mint", part: G });
			return;
		}
		if (level === 3) {
			// Terraces that step back as they climb, every step planted.
			const tiers = 4;
			for (let i = 0; i < tiers; i++) {
				const s = round(0.82 - i * 0.13, 0.76 - i * 0.12, 0.2, bend);
				const [x, z] = [(look - 1) * i * 0.05, -i * 0.045];
				const y = 0.03 + i * 0.29;
				k.rise(s, x, z, y, y + 0.25, { paint: wall, part: W, top: null }, { soft: true });
				k.band(s, x, z, y + 0.25, 0.04, "pearl", PART.solid, 1.08);
				if (far) continue;
				k.bush(0.075, x + 0.3 - i * 0.06, z + 0.24 - i * 0.03, y + 0.29, "leaf", 5).bush(
					0.06,
					x - 0.28 + i * 0.05,
					z + 0.22 - i * 0.03,
					y + 0.29,
					"fern",
					5,
				);
				if (i === 1) k.band(s, x, z, y + 0.235, 0.015, "mint", G, 1.09);
			}
			k.rise(round(0.3, 0.26, 0.1, bend), (look - 1) * 0.15, -0.16, 1.19, 1.3, { paint: "teal", part: PART.glass, top: "pearl" });
			return;
		}
		if (level === 4) {
			if (look > 2) {
				// One oval tower, its balconies swelling and narrowing as they climb.
				const [floors, h] = [far ? 4 : 7, look === 3 ? 1.9 : 2.35];
				for (let i = 0; i < floors; i++) {
					const w = 0.62 + Math.sin((i / floors) * Math.PI * (look === 3 ? 1 : 2) + 0.3) * 0.14;
					const s = round(w, w * 0.78, 0.24, bend);
					const [lo, hi] = [0.03 + (h * i) / floors, 0.03 + (h * (i + 1)) / floors];
					k.rise(s, 0, -0.04, lo, hi - 0.05, { paint: i % 2 ? wall : "pearl", part: W, top: null }, { soft: true });
					k.band(s, 0, -0.04, hi - 0.05, 0.05, i % 2 ? "leaf" : "pearl", i % 2 ? PART.leaf : PART.solid, 1.12);
				}
				k.rise(round(0.34, 0.28, 0.12, bend), 0, -0.04, h, h + 0.16, { paint: "teal", part: PART.glass, top: "leaf" }, { soft: true });
				if (!far)
					k.bush(0.1, 0.32, 0.36, 0.03)
						.bush(0.09, -0.36, 0.34, 0.03, "fern")
						.bush(0.08, 0.12, 0.05, h + 0.14, "moss", 5);
				return;
			}
			// A pair of soft towers with a garden bridge between them.
			const tower = (x: number, z: number, h: number) => {
				const s = round(0.42, 0.46, 0.18, bend);
				const parts = far ? 1 : 3;
				for (let i = 0; i < parts; i++) {
					const [a, b] = [0.03 + (h * i) / parts, 0.03 + (h * (i + 1)) / parts];
					k.rise(s, x, z, a, b - (far ? 0 : 0.05), { paint: i % 2 ? "pearl" : wall, part: W, top: null }, { soft: true });
					k.band(
						s,
						x,
						z,
						b - 0.05,
						0.05,
						i === parts - 1 ? "pearl" : "leaf",
						i === parts - 1 ? PART.solid : PART.leaf,
						i === parts - 1 ? 1.06 : 1.12,
					);
				}
				k.dome(0.15, x, z, h + 0.03, { paint: "teal", part: PART.glass }, far ? 6 : 10, 2, 0.8);
				if (!far) k.hoop(0.235, 0.022, x, z, h + 0.035, "mint");
			};
			const flip = look === 1 ? -1 : 1;
			tower(-0.22 * flip, -0.14, 2.15 + look * 0.16);
			tower(0.23 * flip, 0.16, 1.6 + look * 0.2);
			k.box(0.36, 0.05, 0.12, 0, 1.12, 0.01, { paint: "pearl", top: "leaf" });
			if (!far) k.bush(0.08, 0, 0, 1.17, "moss", 5).bush(0.1, 0.32, -0.3, 0.03).bush(0.09, -0.33, 0.33, 0.03, "fern");
			return;
		}
		if (look === 3) {
			// A slim slab that turns as it climbs, a garden in every fourth floor.
			const [floors, h] = [far ? 6 : 11, 4.1];
			const s = round(0.76, 0.44, 0.17, far ? 1 : 2);
			for (let i = 0; i < floors; i++) {
				const [lo, hi] = [0.03 + (h * i) / floors, 0.03 + (h * (i + 1)) / floors];
				const a = (i / floors) * 1.5;
				const turned = s.map(([x, z]) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)] as const);
				const garden = i % 4 === 3;
				k.rise(
					turned,
					0,
					0,
					lo,
					hi - 0.04,
					{ paint: garden ? "moss" : i % 2 ? "pearl" : wall, part: garden ? PART.leaf : W, top: null },
					{ twist: 1.5 / floors, soft: true },
				);
				k.band(turned, 0, 0, hi - 0.05, 0.05, "pearl", PART.solid, 1.07);
			}
			k.rise(round(0.4, 0.3, 0.12, 2), 0, 0, h, h + 0.22, { paint: "teal", part: PART.glass, top: "pearl" }, { grow: 0.8, twist: 0.2 });
			if (!far)
				k.hoop(0.27, 0.028, 0, 0, h + 0.2, "mint")
					.bush(0.09, 0.36, -0.34, 0.03)
					.bush(0.09, -0.36, 0.34, 0.03, "fern");
			return;
		}
		if (look === 4) {
			// Three round towers of three heights, holding each other up.
			for (const [x, z, h, r] of [
				[-0.2, -0.17, 3.7, 0.23],
				[0.22, -0.08, 2.7, 0.21],
				[-0.02, 0.25, 1.8, 0.19],
			] as const) {
				const parts = far ? 2 : 4;
				const c = ring(r, far ? 7 : 12);
				for (let i = 0; i < parts; i++) {
					const [lo, hi] = [0.03 + (h * i) / parts, 0.03 + (h * (i + 1)) / parts];
					k.rise(c, x, z, lo, hi - 0.06, { paint: (i + (h > 3 ? 1 : 0)) % 2 ? wall : "pearl", part: W, top: null }, { soft: true });
					k.band(c, x, z, hi - 0.07, 0.07, "pearl", PART.solid, 1.14);
				}
				k.bush(r * 0.7, x, z, h, h > 3 ? "leaf" : "fern", far ? 5 : 7);
				if (!far) k.hoop(r * 1.16, 0.022, x, z, h - 0.02, "mint", G, 14);
			}
			if (!far)
				k.box(0.3, 0.05, 0.1, 0, 1.45, -0.12, { paint: "pearl", top: "leaf" }).box(0.3, 0.05, 0.1, 0, 2.3, -0.12, {
					paint: "teal",
					part: PART.glass,
				});
			return;
		}
		// Rounded floors swung a little off each other, all the way up to a garden crown.
		const floors = far ? 5 : 8;
		const h = 3.3 + look * 0.42;
		for (let i = 0; i < floors; i++) {
			const t = i / (floors - 1);
			const s = round(0.74 - t * 0.2, 0.7 - t * 0.2, 0.28 - t * 0.05, bend);
			const a = t * 5 + look * 2;
			const [x, z] = [Math.cos(a) * 0.055, Math.sin(a) * 0.055];
			const [lo, hi] = [0.03 + (h * i) / floors, 0.03 + (h * (i + 1)) / floors];
			k.rise(s, x, z, lo, hi - 0.06, { paint: i % 3 === 1 ? wall : "pearl", part: W, top: null }, { soft: true });
			k.band(s, x, z, hi - 0.07, 0.07, "pearl", PART.solid, 1.12);
			if (!far && i % 2) k.bush(0.08, x + Math.cos(a) * 0.3, z + Math.sin(a) * 0.3, hi, i % 4 === 1 ? "leaf" : "fern", 5);
			if (!far && i % 3 === 2) k.band(s, x, z, hi - 0.082, 0.014, "mint", G, 1.13);
		}
		k.dome(0.25, 0, 0, h + 0.03, { paint: "teal", part: PART.glass }, far ? 6 : 12, 3, 1.1);
		if (!far) k.hoop(0.29, 0.028, 0, 0, h + 0.05, "mint").bush(0.12, 0.05, 0.03, h + 0.02, "leaf");
	}

	/** Sharp, glassy and lit up: crystals and signs in violet and pink. */
	function shops() {
		const glass: Paint = pick("deep", "plum", "teal");
		const sign: Paint = pick("violet", "pink", "violet");
		lot("paving");
		if (level === 1) {
			k.rise(ring(0.34, pick(6, 4, 5), 0.4), 0, -0.05, 0.03, 0.24, { paint: glass, part: PART.glass, top: "pearl" });
			k.rise(ring(0.46, pick(6, 4, 5), 0.4), 0, -0.05, 0.24, 0.29, { paint: "pearl", top: "mist" }, { grow: 0.8, bottom: true });
			k.box(0.3, 0.13, 0.03, 0, 0.3, 0.02, { paint: sign, part: G });
			if (!far) {
				k.box(0.5, 0.02, 0.18, 0, 0.17, 0.32, { paint: sign })
					.box(0.02, 0.15, 0.02, -0.22, 0.03, 0.39, { paint: "titanium" })
					.box(0.02, 0.15, 0.02, 0.22, 0.03, 0.39, { paint: "titanium" });
				k.rise(ring(0.05, 6), 0.34, 0.3, 0.03, 0.09, { paint: "pearl" }).rise(ring(0.05, 6), -0.36, 0.34, 0.03, 0.09, { paint: "pearl" });
			}
			return;
		}
		if (level === 2) {
			const h = 0.5 + look * 0.07;
			k.rise(round(0.84, 0.6, 0.02, 0), 0, -0.1, 0.03, h, { paint: glass, part: PART.glass, top: "slate" }, { grow: 0.92 });
			k.rise(round(0.4, 0.4, 0.02, 0), pick(-0.2, 0.2, 0), -0.12, h, h + 0.24, { paint: "pearl", part: W, top: "slate" });
			k.box(0.86, 0.045, 0.1, 0, 0.2, 0.22, { paint: sign, part: G });
			k.plate(0.34, 0.26, pick(0.2, -0.2, 0), h + 0.05, 0.14, sign, G, { turn: 0.1 });
			if (!far) {
				k.fan(pick(0.26, -0.26, 0.28), -0.22, h, 0.12).parapet(round(0.84 * 0.92, 0.6 * 0.92, 0.02, 0), 0, -0.1, h, "pearl", 0.025, 0.02);
				for (const x of [-0.3, 0, 0.3]) k.box(0.02, 0.2, 0.02, x, 0.03, 0.27, { paint: "pearl" });
				k.bush(0.06, -0.38, 0.38, 0.03).bush(0.06, 0.38, 0.38, 0.03, "fern");
			}
			return;
		}
		if (level === 3) {
			// A wedge of glass with a tall sign up its edge.
			const s = round(0.8, 0.62, 0.02, 0);
			k.rise(s, 0, -0.06, 0.03, 0.4, { paint: "pearl", part: W, top: "slate" });
			k.rise(
				round(0.66, 0.5, 0.02, 0),
				0,
				-0.08,
				0.4,
				1.35 + look * 0.14,
				{ paint: glass, part: W, top: "violet", topPart: G },
				{ grow: 0.62, lean: [pick(0.1, -0.1, 0.06), -0.05] },
			);
			k.plate(0.17, 0.72, pick(-0.36, 0.36, -0.36), 0.42, 0.2, sign, G, { turn: pick(-0.5, 0.5, -0.5) });
			k.band(s, 0, -0.06, 0.38, 0.03, sign, G, 1.03);
			if (!far) {
				k.box(0.6, 0.02, 0.2, 0, 0.2, 0.33, { paint: "pearl" }).fan(0.33, -0.22, 0.4, 0.1);
				k.bush(0.07, 0.37, 0.36, 0.03).bush(0.07, -0.37, 0.38, 0.03, "moss");
			}
			return;
		}
		if (level === 4) {
			if (look > 2) {
				// A round drum of glass with a ribbon of light winding up it.
				const h = look === 3 ? 1.7 : 2.3;
				const c = ring(0.4, far ? 9 : 16);
				k.rise(round(0.88, 0.88, 0.1, bend), 0, 0, 0.03, 0.2, { paint: "pearl", part: W, top: "paving" });
				k.rise(c, 0, 0, 0.2, h, { paint: glass, part: W, top: "slate" }, { grow: look === 3 ? 1.1 : 0.82, soft: true });
				for (let i = 0; i < 4; i++)
					k.hoop(
						0.435 + (look === 3 ? i * 0.01 : -i * 0.017),
						0.03,
						0,
						0,
						0.45 + (i * (h - 0.6)) / 3.4,
						i % 2 ? "pearl" : sign,
						i % 2 ? PART.solid : G,
						far ? 9 : 16,
					);
				k.rise(ring(0.2, 6), 0.05, 0, h, h + 0.22, { paint: "pearl", part: W, top: "violet", topPart: PART.glass });
				if (!far)
					k.plate(0.36, 0.3, -0.05, h + 0.02, 0.22, sign, G)
						.bush(0.07, 0.38, 0.39, 0.2, "leaf", 5)
						.bush(0.07, -0.39, 0.38, 0.2, "fern", 5);
				return;
			}
			const sides = pick(5, 4, 6);
			const h = 2.2 + look * 0.24;
			k.rise(round(0.86, 0.86, 0.04, 0), 0, 0, 0.03, 0.36, { paint: "pearl", part: W, top: "slate" });
			k.rise(ring(0.4, sides, 0.3), 0, 0, 0.36, h * 0.55, { paint: glass, part: W, top: null }, { grow: 1.08, twist: 0.35 });
			k.rise(ring(0.432, sides, 0.65), 0, 0, h * 0.55, h, { paint: glass, part: W, top: "violet", topPart: G }, { grow: 0.5, twist: 0.35 });
			k.hoop(0.46, 0.035, 0, 0, h * 0.55 - 0.02, sign, G, far ? 8 : 18);
			k.plate(0.2, 0.6, 0.31, 0.45, 0.33, sign, G, { turn: 0.75 });
			if (!far) {
				k.rise(ring(0.012, 4), 0, 0, h, h + 0.35, { paint: "titanium" });
				k.box(0.88, 0.03, 0.04, 0, 0.33, 0.43, { paint: sign, part: G })
					.bush(0.07, -0.37, 0.4, 0.36, "leaf", 5)
					.bush(0.07, 0.37, -0.36, 0.36, "fern", 5);
			}
			return;
		}
		if (look === 3) {
			// Setbacks climbing to a sliced roof, with a blade of light up one side.
			const h = 4.6;
			for (const [w, lo, hi] of [
				[0.86, 0.03, 0.9],
				[0.66, 0.9, 2.5],
				[0.5, 2.5, 3.9],
			] as const) {
				k.rise(round(w, w, 0.04, far ? 0 : 1), 0, 0, lo, hi, { paint: lo > 2 ? "plum" : glass, part: W, top: "slate" });
				k.band(round(w, w, 0.04, far ? 0 : 1), 0, 0, hi - 0.04, 0.04, "pearl", PART.solid, 1.04);
			}
			k.rise(round(0.46, 0.46, 0, 0), 0, 0, 3.9, h, { paint: "violet", part: PART.glass, top: null }, { grow: 0.02, lean: [0.22, 0] });
			k.box(0.05, 3.7, 0.12, -0.345, 0.9, 0, { paint: "pearl" }).box(0.02, 3.6, 0.05, -0.38, 0.95, 0, { paint: sign, part: G });
			if (!far)
				k.plate(0.3, 0.6, 0.12, 1.05, 0.345, sign, G)
					.rise(ring(0.012, 4), -0.345, 0, 4.6, 5.1, { paint: "titanium" })
					.bush(0.08, 0.36, 0.36, 0.9, "leaf", 5)
					.bush(0.07, 0.37, -0.36, 0.9, "fern", 5);
			return;
		}
		if (look === 4) {
			// Two leaning blades of glass that almost touch at the top.
			const h = 4.2;
			k.rise(round(0.9, 0.78, 0.06, bend), 0, 0, 0.03, 0.4, { paint: "pearl", part: W, top: "slate" });
			k.rise(round(0.3, 0.64, 0.02, 0), -0.25, 0, 0.4, h, { paint: glass, part: W, top: "pearl" }, { grow: 0.6, lean: [0.14, -0.08] });
			k.rise(
				round(0.3, 0.6, 0.02, 0),
				0.25,
				0,
				0.4,
				h * 0.8,
				{ paint: "deep", part: W, top: "violet", topPart: PART.glass },
				{ grow: 0.66, lean: [-0.09, 0.08] },
			);
			for (const y of [1.3, 2.3]) k.box(0.3, 0.09, 0.2, 0, y, 0, { paint: "pearl", top: "leaf" });
			k.box(0.92, 0.035, 0.03, 0, 0.36, 0.4, { paint: sign, part: G });
			if (!far)
				k.box(0.05, 2.6, 0.02, 0, 0.45, 0.05, { paint: sign, part: G })
					.plate(0.24, 0.5, 0.25, 0.5, 0.325, sign, G)
					.bush(0.08, -0.36, 0.33, 0.4, "leaf", 5);
			return;
		}
		// A crystal: faceted, widest a third of the way up, with a ring of light round its point.
		const sides = pick(6, 5, 6);
		const h = 3.9 + look * 0.45;
		k.rise(ring(0.47, 8, 0.39), 0, 0, 0.03, 0.3, { paint: "pearl", part: W, top: "slate" });
		k.rise(ring(0.3, sides), 0, 0, 0.3, h * 0.36, { paint: glass, part: W, top: null }, { grow: 1.42, twist: 0.4 });
		k.rise(ring(0.426, sides, 0.4), 0, 0, h * 0.36, h * 0.78, { paint: glass, part: W, top: null }, { grow: 0.62, twist: 0.4 });
		k.rise(ring(0.264, sides, 0.8), 0, 0, h * 0.78, h * 0.9, { paint: glass, part: W, top: null }, { grow: 0.52, twist: 0.2 });
		k.rise(ring(0.137, sides, 1), 0, 0, h * 0.9, h, { paint: "violet", part: PART.glass, top: null }, { grow: 0.04, twist: 0.2 });
		k.hoop(0.42, 0.04, 0, 0, h * 0.8, sign, G, far ? 9 : 22);
		if (far) return;
		k.hoop(0.45, 0.022, 0, 0, h * 0.36 - 0.01, "pearl", PART.solid, 18);
		for (let i = 0; i < 3; i++) {
			const a = (i / 3) * Math.PI * 2 + 0.5;
			k.box(0.02, 0.02, 0.02, Math.cos(a) * 0.4, h * 0.8, Math.sin(a) * 0.4, { paint: "white", part: G });
			k.plate(0.15, 0.42, Math.cos(a) * 0.43, 0.32, Math.sin(a) * 0.43, sign, G, { turn: Math.PI / 2 - a });
		}
	}

	/** Low, wide and mechanical: tanks, stacks and lime lamps on graphite. The last one is clean. */
	function works() {
		const shell: Paint = pick("slate", "mist", "titanium");
		lot("slate");
		const tank = (x: number, z: number, r: number, h: number, paint: Paint = "mist") => {
			k.rise(ring(r, far ? 6 : 12), x, z, 0.03, h, { paint, part: C, top: null }, { soft: true });
			k.dome(r, x, z, h, { paint }, far ? 6 : 12, far ? 1 : 2, 0.45);
			if (!far) k.hoop(r * 1.04, 0.02, x, z, h * 0.6, "lime", G, 12);
		};
		const stack = (x: number, z: number, h: number) => {
			// Dark at the bottom, painted in bands near the top so nothing flies into it.
			const [n, r] = [far ? 5 : 10, (t: number) => 0.075 * (1 - 0.32 * t)];
			const cuts = [0, 0.56, 0.68, 0.8, 1];
			for (let i = 0; i < 4; i++) {
				const [a, b] = [cuts[i]!, cuts[i + 1]!];
				const paint: Paint = i === 0 ? "titanium" : i % 2 ? "pearl" : "copper";
				const part = i === 0 ? C : PART.solid;
				k.rise(
					ring(r(a), n),
					x,
					z,
					0.03 + (h - 0.03) * a,
					0.03 + (h - 0.03) * b,
					{ paint, part, top: null },
					{ grow: r(b) / r(a), soft: true },
				);
			}
			if (far) k.rise(ring(0.051, n), x, z, h - 0.01, h, { paint: "graphite" });
			else k.mouth(0.053, x, z, h, 0.07, n, "graphite").rise(ring(0.1, 8), x, z, 0.03, 0.09, { paint: "slate" });
			k.hoop(0.063, 0.03, x, z, h - 0.06, "lime", G, far ? 5 : 9);
		};
		const saw = (w: number, d: number, x: number, z: number, y: number, n: number) => {
			for (let i = 0; i < n; i++) {
				const cx = x - w / 2 + (w / n) * (i + 0.5);
				k.rise(
					round(w / n, d, 0, 0),
					cx,
					z,
					y,
					y + 0.1,
					{ paint: "graphite", part: PART.glass, top: null },
					{ grow: 0.02, lean: [w / n / 2, 0] },
				);
			}
		};
		if (level === 1) {
			k.rise(round(0.62, 0.46, 0.03, 0), pick(-0.1, 0.1, 0), -0.14, 0.03, 0.26, { paint: shell, part: C, top: "graphite" });
			saw(0.62, 0.46, pick(-0.1, 0.1, 0), -0.14, 0.26, 3);
			tank(pick(0.3, -0.32, 0.3), 0.26, 0.12, 0.22);
			if (!far)
				k.box(0.4, 0.03, 0.02, pick(-0.1, 0.1, 0), 0.19, 0.1, { paint: "lime", part: G })
					.box(0.12, 0.1, 0.12, -0.22, 0.03, 0.3, { paint: "copper" })
					.box(0.1, 0.07, 0.1, -0.06, 0.03, 0.34, { paint: "lime" });
			return;
		}
		if (level === 2) {
			k.rise(round(0.86, 0.44, 0.03, 0), 0, -0.2, 0.03, 0.34, { paint: shell, part: C, top: "graphite" });
			saw(0.86, 0.44, 0, -0.2, 0.34, 4);
			tank(-0.28, 0.24, 0.15, 0.36);
			tank(0.04, 0.26, 0.12, 0.28, "titanium");
			stack(pick(0.32, 0.34, 0.3), 0.22, 0.85);
			if (!far)
				k.box(0.6, 0.03, 0.03, -0.1, 0.4, 0.05, { paint: "copper" }).box(0.7, 0.03, 0.02, 0, 0.24, 0.03, { paint: "lime", part: G });
			return;
		}
		if (level === 3) {
			k.rise(round(0.56, 0.86, 0.04, 0), -0.17, 0, 0.03, 0.5, { paint: shell, part: C, top: "graphite" });
			k.rise(round(0.4, 0.4, 0.03, 0), -0.17, pick(-0.2, 0.2, 0), 0.5, 0.78, { paint: "graphite", part: W, top: "slate" });
			stack(0.25, -0.3, 1.35);
			stack(0.38, -0.1, 1.15);
			tank(0.28, 0.24, 0.17, 0.5, "titanium");
			k.rise(round(0.07, 0.6, 0, 0), 0.1, 0.02, 0.62, 0.69, { paint: "lime" }, { bottom: true });
			if (!far) {
				k.box(0.03, 0.5, 0.6, 0.12, 0.1, 0, { paint: "copper" })
					.box(0.02, 0.03, 0.8, 0.115, 0.4, 0, { paint: "lime", part: G })
					.box(0.16, 0.1, 0.16, -0.3, 0.5, 0.26, { paint: "titanium" });
				k.parapet(round(0.56, 0.86, 0.04, 0), -0.17, 0, 0.5, "slate");
				k.fan(-0.08, 0.3, 0.5).fan(-0.3, pick(0.1, -0.34, -0.3), 0.5, 0.11);
				k.box(0.05, 0.05, 0.24, 0.03, 0.51, -0.28, { paint: "mist" });
				k.parapet(round(0.4, 0.4, 0.03, 0), -0.17, pick(-0.2, 0.2, 0), 0.78, "titanium", 0.025, 0.02);
				k.fan(-0.2, pick(-0.2, 0.2, 0), 0.78, 0.12);
			}
			return;
		}
		if (level === 4) {
			k.rise(round(0.9, 0.56, 0.05, 1), 0, -0.15, 0.03, 0.62, { paint: shell, part: W, top: "graphite" });
			for (const x of [-0.27, 0.05]) {
				// Cooling drums, pinched at the waist.
				k.rise(ring(0.19, far ? 7 : 14), x, -0.15, 0.62, 0.98, { paint: "pearl", top: null }, { grow: 0.72, soft: true });
				k.rise(
					ring(0.137, far ? 7 : 14),
					x,
					-0.15,
					0.98,
					1.24,
					{ paint: "pearl", top: far ? "graphite" : null },
					{ grow: 1.22, soft: true },
				);
				if (!far) k.mouth(0.167, x, -0.15, 1.245, 0.2, 14, "pearl");
				k.hoop(0.172, 0.028, x, -0.15, 1.22, "lime", G, far ? 7 : 14);
			}
			stack(0.35, -0.2, 1.75);
			tank(-0.3, 0.3, 0.13, 0.4, "titanium");
			tank(0, 0.31, 0.13, 0.4, "titanium");
			if (far) return;
			k.parapet(round(0.9, 0.56, 0.05, 1), 0, -0.15, 0.62, "titanium");
			k.fan(0.22, 0.02, 0.62, 0.11).box(0.5, 0.04, 0.05, -0.12, 0.63, 0.06, { paint: "mist" });
			for (const x of [0.2, 0.42]) k.box(0.03, 0.8, 0.03, x, 0.03, 0.34, { paint: "lime" });
			k.box(0.3, 0.05, 0.06, 0.31, 0.8, 0.34, { paint: "lime" })
				.box(0.08, 0.12, 0.08, 0.3, 0.56, 0.34, { paint: "copper" })
				.box(0.86, 0.03, 0.02, 0, 0.44, 0.14, { paint: "lime", part: G });
			return;
		}
		if (look === 3) {
			// A great dome in a frame, humming away.
			k.rise(round(0.92, 0.92, 0.16, bend), 0, 0, 0.03, 0.42, { paint: "graphite", part: W, top: "slate" });
			k.dome(0.4, 0, 0, 0.42, { paint: "teal", part: PART.glass }, far ? 8 : 14, far ? 2 : 4, 1.25);
			k.rise(ring(0.13, far ? 6 : 10), 0, 0, 0.42, 1.12, { paint: "lime", part: G, top: "pearl" }, { soft: true });
			for (let i = 0; i < 4; i++) {
				const a = i * 1.571 + 0.785;
				k.rise(ring(0.05, 6), Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.03, 1.3, { paint: "pearl", top: "lime", topPart: G }, { grow: 0.6 });
			}
			k.hoop(0.44, 0.05, 0, 0, 0.44, "lime", G, far ? 8 : 20).hoop(0.3, 0.03, 0, 0, 0.8, "pearl", PART.solid, far ? 8 : 18);
			return;
		}
		if (look === 4) {
			// Halls in steps, with clean air vents along every one.
			for (const [w, d, lo, hi] of [
				[0.92, 0.9, 0.03, 0.5],
				[0.74, 0.66, 0.5, 1.05],
				[0.5, 0.44, 1.05, 1.6],
			] as const) {
				k.rise(round(w, d, 0.05, far ? 0 : 1), 0, -0.02, lo, hi, { paint: lo > 1 ? "graphite" : "mist", part: W, top: "slate" });
				k.band(round(w, d, 0.05, far ? 0 : 1), 0, -0.02, hi - 0.05, 0.035, "lime", G, 1.02);
				if (!far) k.parapet(round(w, d, 0.05, 1), 0, -0.02, hi, "titanium", 0.03, 0.025);
				if (!far) for (const x of [-0.3, -0.1, 0.1, 0.3]) if (Math.abs(x) < w / 2 - 0.08) k.fan(x, d / 2 - 0.09, hi, 0.09);
			}
			stack(0.12, -0.05, 2.25);
			stack(-0.12, -0.05, 2.0);
			return;
		}
		// The clean one: stacked robot halls round a glowing core.
		const h = 2.5 + look * 0.25;
		k.rise(ring(0.17, far ? 6 : 12), 0, 0, 0.03, h + 0.12, { paint: "lime", part: G, top: "pearl" }, { soft: true });
		const n = 4;
		for (let i = 0; i < n; i++) {
			const y = 0.03 + (h / n) * i;
			const s = round(i % 2 ? 0.62 : 0.86, i % 2 ? 0.86 : 0.62, 0.1, far ? 0 : 1);
			k.rise(s, 0, 0, y, y + h / n - 0.13, { paint: i % 2 ? "mist" : "pearl", part: W, top: "graphite" }, { bottom: true });
			if (far) continue;
			k.band(s, 0, 0, y + h / n - 0.17, 0.03, "graphite", PART.solid, 1.03);
			const top = y + h / n - 0.13;
			k.parapet(s, 0, 0, top, "titanium", 0.028, 0.025);
			k.fan(i % 2 ? 0.1 : 0.32, i % 2 ? 0.32 : 0.1, top, 0.11).fan(i % 2 ? -0.12 : -0.33, i % 2 ? -0.33 : -0.1, top, 0.1);
			k.box(i % 2 ? 0.2 : 0.045, 0.04, i % 2 ? 0.045 : 0.2, i % 2 ? -0.1 : 0.32, top, i % 2 ? 0.34 : -0.12, { paint: "mist" });
		}
		k.dome(0.26, 0, 0, h + 0.03, { paint: "teal", part: PART.glass }, far ? 6 : 12, 3, 0.8);
		if (!far)
			k.hoop(0.33, 0.03, 0, 0, h + 0.02, "lime")
				.bush(0.08, 0.36, 0.36, 0.03)
				.bush(0.08, -0.36, -0.36, 0.03, "fern");
	}
}

/** Small civic things made from the kit: the generated models are the big ones. */
export function civic(type: "wind" | "park" | "solar" | "grove", far: boolean) {
	const k = new Kit();
	if (type === "wind") {
		k.rise(round(0.9, 0.9, 0.1, 1), 0, 0, 0, 0.03, { paint: "fern" });
		k.rise(ring(0.22, 10), 0, 0, 0.03, 0.1, { paint: "pearl" }, { grow: 0.8 });
		k.rise(ring(0.065, far ? 5 : 10), 0, 0, 0.08, 1.5, { paint: "pearl" }, { grow: 0.55, soft: true });
		k.rise(round(0.12, 0.26, 0.05, 2), 0, 0.02, 1.46, 1.58, { paint: "pearl" }, { soft: true, bottom: true });
		k.hoop(0.085, 0.02, 0, 0, 1.2, "mint", PART.glow, 10);
		k.rise(ring(0.05, 8), 0, 0.17, 1.47, 1.57, { paint: "mint", part: PART.glow }, { bottom: true });
		// Blades turn about (0, 1.52) in the shader.
		for (let i = 0; i < 3; i++) {
			const a = (i / 3) * Math.PI * 2;
			for (let s = 0; s < 3; s++) {
				const r0 = 0.05 + s * 0.2;
				blade(k, a, r0, r0 + 0.2, 0.075 - s * 0.018, 0.075 - (s + 1) * 0.018);
			}
		}
		return k.build();
	}
	if (type === "park") {
		k.rise(round(0.96, 0.96, 0.14, 2), 0, 0, 0, 0.04, { paint: "leaf", top: "fern" });
		k.rise(ring(0.2, far ? 7 : 14), 0.1, 0.12, 0.04, 0.055, { paint: "pearl", top: "water", topPart: PART.glass });
		k.hoop(0.23, 0.035, 0.1, 0.12, 0.04, "pearl", PART.solid, far ? 7 : 14);
		k.box(0.9, 0.008, 0.09, 0, 0.04, -0.2, { paint: "cream" });
		for (const [x, z, r, p] of [
			[-0.3, 0.28, 0.17, "leaf"],
			[-0.33, -0.34, 0.14, "moss"],
			[0.34, -0.35, 0.15, "leaf"],
			[-0.12, 0.38, 0.1, "fern"],
			[0.38, 0.36, 0.1, "moss"],
		] as const) {
			k.rise(ring(0.022, 5), x, z, 0.04, 0.16, { paint: "bark" });
			k.bush(r, x, z, 0.14, p, far ? 5 : 7);
		}
		if (!far)
			k.rise(ring(0.03, 6), 0.1, 0.12, 0.05, 0.16, { paint: "pearl", top: "mint", topPart: PART.glow })
				.box(0.02, 0.2, 0.02, 0.38, 0.04, -0.1, { paint: "titanium" })
				.box(0.05, 0.03, 0.05, 0.38, 0.24, -0.1, { paint: "white", part: PART.glow });
		return k.build();
	}
	if (type === "solar") {
		k.rise(round(1.92, 1.92, 0.12, 2), 0, 0, 0, 0.04, { paint: "fern" });
		for (let r = 0; r < 4; r++)
			for (let c = 0; c < 3; c++) {
				const [x, z] = [(c - 1) * 0.6, -0.66 + r * 0.45];
				k.plate(0.54, 0.36, x, 0.12, z + 0.12, "deep", PART.windows, { tilt: 0.95 });
				if (!far) k.box(0.03, 0.2, 0.03, x, 0.04, z, { paint: "titanium" }).box(0.54, 0.02, 0.02, x, 0.11, z + 0.13, { paint: "pearl" });
			}
		k.rise(round(0.3, 0.24, 0.05, 1), 0.7, 0.84, 0.04, 0.2, { paint: "pearl", top: "mint", topPart: PART.glow });
		return k.build();
	}
	k.rise(round(1.94, 1.94, 0.4, 3), 0, 0, 0, 0.05, { paint: "leaf", top: "fern" });
	k.rise(ring(0.78, far ? 10 : 20), 0, 0, 0.05, 0.14, { paint: "pearl", top: "moss" });
	k.dome(0.74, 0, 0, 0.14, { paint: "teal", part: PART.glass }, far ? 8 : 16, far ? 2 : 4, 0.85);
	k.hoop(0.79, 0.03, 0, 0, 0.14, "mint", PART.glow, far ? 10 : 24);
	for (let i = 0; i < 7; i++) {
		const a = (i / 7) * Math.PI * 2 + 0.3;
		const s = i % 4 === 3 ? 0.86 : 0.84;
		k.rise(ring(0.022, 5), Math.cos(a) * s * 0.98, Math.sin(a) * s * 0.98, 0.05, 0.2, { paint: "bark" });
		k.bush(0.13 + (i % 3) * 0.02, Math.cos(a) * s, Math.sin(a) * s, 0.16, i % 2 ? "leaf" : "fern", far ? 5 : 7);
	}
	if (!far)
		for (let i = 0; i < 4; i++) {
			const a = i * 1.57;
			k.rise(ring(0.03, 5), Math.cos(a) * 0.74, Math.sin(a) * 0.74, 0.14, 0.2, { paint: "titanium" });
		}
	return k.build();
}

function blade(k: Kit, a: number, r0: number, r1: number, w0: number, w1: number) {
	const mid = (r0 + r1) / 2;
	// A thin plate laid along its angle. Two halves give it a taper.
	const w = (w0 + w1) / 2;
	const [c, s] = [Math.cos(a), Math.sin(a)];
	k.slab(
		[
			[c * r0 - s * w0, s * r0 + c * w0],
			[c * r0 + s * w0, s * r0 - c * w0],
			[c * r1 + s * w1, s * r1 - c * w1],
			[c * r1 - s * w1, s * r1 + c * w1],
		],
		1.52,
		0.2,
		mid + w > 0.45 ? "mint" : "pearl",
	);
}

/** A hover car: a smooth shell, a dark canopy, white lamps ahead and pink ones behind. Points along +z. */
export function car(kind: 0 | 1 | 2) {
	const k = new Kit();
	const body: Paint = (["pearl", "violet", "mint"] as const)[kind];
	const long = kind === 1 ? 0.26 : 0.17;
	k.rise(round(0.085, long, 0.035, 1), 0, 0, 0, 0.035, { paint: body, top: body }, { grow: 0.86, bottom: true });
	k.rise(
		round(0.06, long * 0.55, 0.02, 1),
		0,
		-0.005,
		0.034,
		0.058,
		{ paint: "graphite", part: PART.glass, top: "graphite" },
		{ grow: 0.7 },
	);
	k.box(0.06, 0.012, 0.01, 0, 0.012, long / 2, { paint: "white", part: PART.glow });
	k.box(0.066, 0.012, 0.01, 0, 0.014, -long / 2, { paint: "pink", part: PART.glow });
	k.box(0.05, 0.006, long * 0.7, 0, -0.008, 0, { paint: "mint", part: PART.glow });
	return k.build();
}

/** A bay ferry. */
export function ferry() {
	const k = new Kit();
	k.rise(round(0.5, 1.5, 0.24, 3), 0, 0, -0.06, 0.16, { paint: "pearl", top: "titanium" }, { grow: 1.12, soft: true });
	k.rise(round(0.4, 1, 0.14, 2), 0, -0.1, 0.16, 0.34, { paint: "pearl", part: PART.windows, top: "pearl" });
	k.rise(round(0.3, 0.5, 0.1, 2), 0, 0.05, 0.34, 0.48, { paint: "teal", part: PART.glass, top: "pearl" });
	k.band(round(0.5, 1.5, 0.24, 3), 0, 0, 0.1, 0.02, "mint", PART.glow, 1.1);
	return k.build();
}

/** A rescue drone: a white shell on four rotors, with a pink lamp. */
export function drone() {
	const k = new Kit();
	k.rise(ring(0.07, 10), 0, 0, 0, 0.05, { paint: "pearl", top: "pink", topPart: PART.glow }, { grow: 0.7, soft: true, bottom: true });
	for (const [x, z] of [
		[1, 1],
		[1, -1],
		[-1, 1],
		[-1, -1],
	] as const) {
		k.box(0.07, 0.012, 0.07, x * 0.06, 0.02, z * 0.06, { paint: "graphite" });
		k.hoop(0.055, 0.012, x * 0.11, z * 0.11, 0.03, "pink", PART.glow, 10);
	}
	return k.build();
}

/** A wild tree: 0 is round, 1 is a fir. */
export function tree(kind: 0 | 1) {
	const k = new Kit();
	k.rise(ring(0.03, 5), 0, 0, 0, 0.18, { paint: "bark", top: null });
	if (kind === 0) return k.bush(0.2, 0, 0, 0.14, "leaf", 7).build();
	k.rise(ring(0.19, 7), 0, 0, 0.12, 0.4, { paint: "moss", part: PART.leaf, top: null }, { grow: 0.3, soft: true });
	return k.rise(ring(0.14, 7, 0.4), 0, 0, 0.3, 0.66, { paint: "moss", part: PART.leaf, top: null }, { grow: 0.02, soft: true }).build();
}
