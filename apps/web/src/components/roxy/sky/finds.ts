import { FINISH } from "@jade/gloss";
import { Shape } from "three";
import { modelOf } from "./models.ts";
import { type Baked, bake, ball, bend, box, cone, cut, cyl, group, type Piece, part, ring, star } from "./sculpt.ts";

/** What the fifteen finds look like, standing on y = 0. Bigger than life, so a small finger can hit one. */

const { wet, satin } = FINISH;
const GOLD = "#ecbb4a";
const LEAF = "#6cc27a";
const INK = "#3c3450";

const kiteShape = () => {
	const s = new Shape();
	s.moveTo(0, 0.4);
	s.lineTo(0.27, 0.06);
	s.lineTo(0, -0.38);
	s.lineTo(-0.27, 0.06);
	s.closePath();
	return s;
};
const vane = () => {
	const s = new Shape();
	s.moveTo(0, 0);
	s.quadraticCurveTo(0.11, 0.16, 0.05, 0.5);
	s.quadraticCurveTo(0, 0.57, -0.03, 0.5);
	s.quadraticCurveTo(-0.1, 0.18, 0, 0);
	return s;
};

const BUILD: Record<string, () => Piece[]> = {
	"park-acorn": () => [
		part(ball(0.13), GOLD, { p: [0, 0.14, 0], s: [1, 1.2, 1] }, wet),
		part(ball(0.145), "#a8762e", { p: [0, 0.24, 0], s: [1, 0.6, 1] }, satin),
		part(cyl(0.015, 0.02, 0.09, 7), "#7a4e2c", { p: [0.01, 0.36, 0], r: [0, 0, -0.3] }, satin),
	],
	"park-shell": () => [
		...[-2, -1, 0, 1, 2].map((i) =>
			part(
				ball(0.06, 12),
				i % 2 ? "#f6b6c8" : "#fbd6e0",
				{ p: [Math.sin(i * 0.34) * 0.14, 0.07, Math.cos(i * 0.34) * 0.14 - 0.06], r: [0, i * 0.34, 0], s: [0.85, 0.7, 2.4] },
				wet,
			),
		),
		part(box(0.14, 0.06, 0.07, 0.4), "#f0a3b6", { p: [0, 0.05, -0.08] }, wet),
	],
	"park-kite": () => [
		part(cut(kiteShape(), 0.02, 0.008), "#ff7f9b", {}, satin),
		part(cyl(0.012, 0.012, 0.76, 6), "#fff1cf", { p: [0, 0.01, 0.035] }, satin),
		part(cyl(0.012, 0.012, 0.52, 6), "#fff1cf", { p: [0, 0.06, 0.035], r: [0, 0, Math.PI / 2] }, satin),
		...[0, 1, 2].flatMap((i) => [
			part(
				ball(0.045, 10),
				["#8ec5f2", "#9bdc7e", "#b9a2ec"][i]!,
				{ p: [Math.sin(i * 1.4) * 0.06, -0.48 - i * 0.15, 0], s: [1.6, 0.7, 0.5] },
				satin,
			),
		]),
	],
	"park-ladybug": () => [
		part(ball(0.12), "#e5524a", { p: [0, 0.07, 0], s: [1, 0.72, 1.2] }, wet),
		part(ball(0.062, 12), INK, { p: [0, 0.07, 0.14] }, wet),
		...[
			[0.055, 0.045],
			[-0.055, 0.045],
			[0.065, -0.055],
			[-0.065, -0.055],
		].map(([x, z]) => part(ball(0.026, 8), INK, { p: [x!, 0.137, z!], s: [1, 0.4, 1] }, wet)),
	],
	"park-feather": () => [
		part(cut(vane(), 0.015, 0.006), "#5b93e6", { p: [0, 0.03, 0.2], r: [-Math.PI / 2 + 0.12, 0, 0.5] }, satin),
		part(cyl(0.01, 0.01, 0.6, 6), "#ffffff", { p: [-0.12, 0.09, -0.03], r: [-Math.PI / 2 + 0.12, 0, 0.5] }, satin),
	],
	"petshop-carrot": () => [
		part(cone(0.09, 0.4, 16), "#f79a4b", { p: [0.05, 0.09, 0], r: [0, 0, -Math.PI / 2] }, satin),
		...[-0.5, 0, 0.5].map((a) =>
			part(ball(0.05, 10), LEAF, { p: [-0.22, 0.1 + Math.cos(a) * 0.03, Math.sin(a) * 0.07], s: [2.1, 0.6, 0.7], r: [0, a, 0] }, satin),
		),
	],
	"petshop-fishfood": () => [
		part(cyl(0.13, 0.13, 0.25, 22), "#4fb98a", { p: [0, 0.125, 0] }, satin),
		part(cyl(0.14, 0.14, 0.06, 22), "#ffd76a", { p: [0, 0.28, 0] }, wet),
		part(ball(0.055, 12), "#ff9d5c", { p: [0.01, 0.13, 0.12], s: [1.4, 0.9, 0.4] }, wet),
		part(cone(0.045, 0.07, 8), "#ff9d5c", { p: [-0.09, 0.13, 0.115], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.4] }, wet),
	],
	"petshop-collar": () => [
		part(ring(0.16, 0.035), "#7a9cf0", { p: [0, 0.05, 0], r: [Math.PI / 2, 0, 0] }, satin),
		...[0, 1.05, 2.1, 3.14, 4.2, 5.24].map((a) =>
			part(ball(0.028, 8), "#fff6cf", { p: [Math.cos(a) * 0.16, 0.085, Math.sin(a) * 0.16] }, wet),
		),
		part(cyl(0.06, 0.06, 0.02, 18), GOLD, { p: [0, 0.04, 0.23], r: [Math.PI / 2 - 0.5, 0, 0] }, wet),
	],
	"school-pencil": () =>
		group(
			[
				part(cyl(0.05, 0.05, 0.36, 6), "#ffd35e", { r: [0, 0, Math.PI / 2] }, satin),
				part(cone(0.05, 0.11, 6), "#f7dcae", { p: [0.235, 0, 0], r: [0, 0, -Math.PI / 2] }, satin),
				part(cone(0.018, 0.04, 6), INK, { p: [0.275, 0, 0], r: [0, 0, -Math.PI / 2] }, satin),
				part(cyl(0.054, 0.054, 0.05, 14), "#cfd3dc", { p: [-0.2, 0, 0], r: [0, 0, Math.PI / 2] }, wet),
				part(cyl(0.05, 0.05, 0.07, 14), "#f6b6c8", { p: [-0.26, 0, 0], r: [0, 0, Math.PI / 2] }, satin),
			],
			{ p: [0, 0.05, 0], r: [0, 0.5, 0] },
		),
	"school-star": () => [part(cut(star(5, 0.2, 0.095), 0.05, 0.02), GOLD, { p: [0, 0.2, 0], r: [0, 0, 0.2] }, wet)],
	"school-apple": () => [
		part(ball(0.15), "#e4544c", { p: [0, 0.14, 0], s: [1.05, 0.93, 1.05] }, wet),
		part(cyl(0.014, 0.018, 0.1, 6), "#7a4e2c", { p: [0.01, 0.31, 0], r: [0, 0, -0.2] }, satin),
		part(ball(0.05, 10), LEAF, { p: [0.08, 0.31, 0], s: [1.5, 0.45, 0.8] }, satin),
	],
	"school-book": () => [
		part(box(0.38, 0.1, 0.3, 0.2), "#9b7ae0", { p: [0, 0.05, 0] }, satin),
		part(box(0.35, 0.07, 0.28, 0.1), "#fff6e0", { p: [0.02, 0.05, 0.015] }, satin),
		part(ball(0.05, 12), GOLD, { p: [-0.05, 0.1, 0], s: [1, 0.3, 1] }, wet),
	],
	"school-globe": () => [
		part(cyl(0.11, 0.13, 0.05, 20), "#a8764a", { p: [0, 0.025, 0] }, satin),
		part(cyl(0.02, 0.02, 0.1, 8), GOLD, { p: [0, 0.09, 0] }, wet),
		part(
			bend(
				[
					[0.1, 0.12, 0],
					[0.24, 0.3, 0],
					[0.06, 0.52, 0],
				],
				0.016,
				14,
			),
			GOLD,
			{},
			wet,
		),
		part(ball(0.19), "#5b93e6", { p: [0, 0.32, 0] }, wet),
		...[
			[0.11, 0.39, 0.11],
			[-0.12, 0.27, 0.11],
			[0.02, 0.46, -0.1],
		].map((p) => part(ball(0.08, 10), "#93d67c", { p: p as [number, number, number], s: [1.1, 0.9, 0.7] }, wet)),
	],
};
/** Two finds are the same as things already in the city. */
const SAME: Record<string, string> = { "petshop-bone": "bone", "petshop-yarn": "yarn" };

const made = new Map<string, Baked>();
export function findModel(id: string): Baked | null {
	if (SAME[id]) return modelOf(SAME[id]);
	const build = BUILD[id];
	if (!build) return null;
	let b = made.get(id);
	if (!b) {
		b = bake(build());
		made.set(id, b);
	}
	return b;
}
