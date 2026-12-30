import { FINISH } from "@jade/gloss";
import {
	type Baked,
	bake,
	ball,
	bend,
	box,
	cone,
	cut,
	cyl,
	dome,
	gearShape,
	group,
	type Piece,
	part,
	pill,
	ring,
	round,
	star,
	turned,
	type V3,
} from "./sculpt.ts";

/**
 * What every thing in the sky city looks like. Each stands on y = 0, about as big as a fist to the people there, and
 * faces +z. Food that has been bitten is drawn smaller rather than re-modelled (`Thing3D`).
 */

const { wet, vinyl, satin, matte } = FINISH;
const CREAM = "#fff4e3";
const CORAL = "#f58f82";
const MINT = "#8fdcc4";
const BUTTER = "#ffdf92";
const LILAC = "#b9a2ec";
const BRASS = "#dba94f";
const PEARL = "#fbf6f0";
const TEAL = "#5fe3dc";
const LEAF = "#58b368";
const INK = "#3c3450";

const eyes = (y: number, z: number, gap: number, r = 0.022): Piece[] => [
	part(ball(r, 10), INK, { p: [-gap, y, z] }, wet),
	part(ball(r, 10), INK, { p: [gap, y, z] }, wet),
];
const leafAt = (p: V3, r: V3, s = 1): Piece => part(ball(0.07, 10), LEAF, { p, r, s: [0.55 * s, 0.18 * s, 1.1 * s] }, satin);

/** A tall glass with a drink in it, a foam top and a straw. */
function glassOf(low: string, high: string, extra: Piece[] = [], glow = false): Piece[] {
	const layer = glow ? "glow" : "solid";
	return [
		part(cyl(0.125, 0.095, 0.2), low, { p: [0, 0.13, 0] }, wet, layer),
		part(cyl(0.142, 0.126, 0.13), high, { p: [0, 0.29, 0] }, wet, layer),
		part(
			turned([
				[0.1, 0],
				[0.115, 0.02],
				[0.16, 0.42],
				[0.168, 0.43],
			]),
			"#e9fbff",
			{},
			wet,
			"glass",
		),
		part(cyl(0.125, 0.13, 0.03), PEARL, { p: [0, 0.015, 0] }, wet),
		part(ball(0.12, 14), CREAM, { p: [0, 0.36, 0], s: [1.12, 0.5, 1.12] }, satin),
		part(
			bend(
				[
					[0.02, 0.2, 0],
					[0.05, 0.48, 0],
					[0.13, 0.57, 0],
				],
				0.017,
				10,
			),
			CORAL,
			{},
			wet,
		),
		...extra,
	];
}

const SPRINKLES = [CORAL, MINT, BUTTER, LILAC, PEARL];

const BUILD: Record<string, () => Piece[]> = {
	// ── Café ──
	strawberry: () => [
		part(
			turned([
				[0, 0],
				[0.05, 0.02],
				[0.13, 0.16],
				[0.145, 0.24],
				[0.1, 0.31],
				[0, 0.32],
			]),
			"#f2545f",
			{},
			wet,
		),
		...round(7, (a, i) =>
			part(ball(0.012, 6), "#ffe08a", {
				p: [Math.cos(a) * (i % 2 ? 0.137 : 0.105), i % 2 ? 0.22 : 0.12, Math.sin(a) * (i % 2 ? 0.137 : 0.105)],
			}),
		),
		...round(5, (a) => leafAt([Math.cos(a) * 0.07, 0.325, Math.sin(a) * 0.07], [0.35, Math.PI / 2 - a, 0])),
		part(cyl(0.012, 0.016, 0.07, 8), LEAF, { p: [0, 0.35, 0] }, satin),
	],
	blueberry: () =>
		(
			[
				[0, 0.11, 0, 0.11],
				[0.15, 0.09, 0.05, 0.09],
				[-0.12, 0.085, 0.09, 0.085],
			] as const
		).flatMap(([x, y, z, r]) => [
			part(ball(r), "#6d6fe0", { p: [x, y, z] }, vinyl),
			part(ring(r * 0.34, r * 0.13, Math.PI * 2, 10), "#9ea2ff", { p: [x, y + r * 0.93, z], r: [Math.PI / 2, 0, 0] }, vinyl),
		]),
	banana: () => [
		part(
			bend(
				[
					[-0.24, 0.2, 0],
					[-0.13, 0.08, 0],
					[0.04, 0.07, 0],
					[0.19, 0.16, 0],
					[0.24, 0.27, 0],
				],
				0.074,
				20,
				true,
			),
			"#ffd84f",
			{},
			vinyl,
		),
		part(cyl(0.018, 0.026, 0.07, 8), "#8a6a3a", { p: [0.25, 0.3, 0], r: [0, 0, -0.3] }, satin),
		part(ball(0.022, 8), "#8a6a3a", { p: [-0.245, 0.205, 0] }, satin),
	],
	orange: () => [
		part(ball(0.155, 22), "#ff9d45", { p: [0, 0.15, 0], s: [1, 0.96, 1] }, vinyl),
		part(cyl(0.02, 0.03, 0.02, 6), "#5b8f45", { p: [0, 0.302, 0] }, satin),
		leafAt([0.06, 0.32, 0.01], [0, 1.4, 0.3], 1.1),
	],
	kiwi: () => [
		part(dome(0.15), "#a07a4c", { p: [0, 0.15, 0], r: [Math.PI, 0, 0] }, matte),
		part(cyl(0.147, 0.15, 0.02), "#93d15a", { p: [0, 0.155, 0] }, wet),
		part(cyl(0.05, 0.05, 0.012), "#f2f7cf", { p: [0, 0.17, 0] }, wet),
		...round(10, (a) => part(ball(0.011, 6), INK, { p: [Math.cos(a) * 0.078, 0.168, Math.sin(a) * 0.078] }, wet)),
	],
	donut: () => [
		part(ring(0.13, 0.075), "#e0aa6a", { p: [0, 0.075, 0], r: [Math.PI / 2, 0, 0] }, satin),
		part(ring(0.13, 0.071), "#ff9ec1", { p: [0, 0.098, 0], r: [Math.PI / 2, 0, 0], s: [1.02, 1.02, 0.85] }, wet),
		...round(14, (a, i) =>
			part(
				pill(0.009, 0.026),
				SPRINKLES[i % 5]!,
				{
					p: [Math.cos(a) * (0.1 + (i % 3) * 0.03), 0.163 - (i % 3 === 1 ? 0 : 0.006), Math.sin(a) * (0.1 + (i % 3) * 0.03)],
					r: [Math.PI / 2, 0, a * 3.1],
				},
				wet,
			),
		),
	],
	cupcake: () => [
		part(cyl(0.135, 0.095, 0.15, 16), CORAL, { p: [0, 0.075, 0] }, satin),
		...round(16, (a) =>
			part(
				cyl(0.009, 0.007, 0.15, 5),
				"#ffb3a6",
				{ p: [Math.cos(a) * 0.117, 0.075, Math.sin(a) * 0.117], r: [Math.sin(a) * 0.26, 0, -Math.cos(a) * 0.26] },
				satin,
			),
		),
		...(
			[
				[0.15, 0.17, 0.05],
				[0.115, 0.23, 0.048],
				[0.072, 0.285, 0.044],
			] as const
		).map(([r, y, t]) => part(ring(r - t * 0.6, t), CREAM, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }, satin)),
		part(ball(0.07, 12), CREAM, { p: [0, 0.3, 0] }, satin),
		part(ball(0.045, 12), "#f2545f", { p: [0, 0.38, 0] }, wet),
	],
	cookie: () => [
		part(cut(star(5, 0.19, 0.115), 0.05, 0.022), "#dfa463", { p: [0, 0.045, 0], r: [-Math.PI / 2, 0, 0] }, matte),
		part(cut(star(5, 0.15, 0.09), 0.016, 0.012), BUTTER, { p: [0, 0.092, 0], r: [-Math.PI / 2, 0, 0] }, wet),
		...round(5, (a) => part(ball(0.017, 8), LILAC, { p: [Math.cos(a + 0.94) * 0.075, 0.112, Math.sin(a + 0.94) * 0.075] }, wet)),
	],
	icecream: () => [
		part(
			turned([
				[0, 0],
				[0.06, 0.012],
				[0.09, 0.03],
				[0.03, 0.05],
				[0.035, 0.09],
				[0.15, 0.16],
				[0.17, 0.2],
				[0.15, 0.2],
				[0.02, 0.12],
			]),
			MINT,
			{},
			wet,
		),
		part(ball(0.12), "#fbe9ff", { p: [-0.055, 0.25, 0] }, satin),
		part(ball(0.11), "#ffd6e2", { p: [0.075, 0.245, 0.02] }, satin),
		part(ball(0.1), CREAM, { p: [0.005, 0.345, 0] }, satin),
		part(cut(star(5, 0.055, 0.026), 0.015, 0.008), BUTTER, { p: [0, 0.47, 0] }, wet),
	],
	milk: () => [
		part(cyl(0.105, 0.115, 0.24, 20), "#fffdf8", { p: [0, 0.125, 0] }, satin),
		part(
			turned([
				[0.12, 0],
				[0.13, 0.02],
				[0.125, 0.26],
				[0.065, 0.36],
				[0.065, 0.42],
				[0.075, 0.43],
			]),
			"#e9fbff",
			{},
			wet,
			"glass",
		),
		part(cyl(0.075, 0.075, 0.05), LILAC, { p: [0, 0.445, 0] }, vinyl),
		part(cut(star(5, 0.055, 0.03), 0.01, 0.005), LILAC, { p: [0, 0.15, 0.128] }, vinyl),
	],
	"smoothie-berry": () => glassOf("#c04fd6", "#ff6fae", [part(ball(0.045, 10), "#7f83ff", { p: [-0.08, 0.43, 0.05] }, wet, "glow")], true),
	"smoothie-sun": () =>
		glassOf("#ff8f3d", "#ffd84f", [part(ring(0.06, 0.018, Math.PI * 2, 14), "#ffb45a", { p: [-0.15, 0.43, 0] }, wet)], true),
	"smoothie-leaf": () =>
		glassOf(
			"#4fc06d",
			"#b7ec7a",
			[leafAt([-0.06, 0.45, 0.04], [0.5, 0.6, 0.4], 1.2), leafAt([-0.1, 0.44, -0.02], [0.4, 2.2, 0.2], 1)],
			true,
		),
	"smoothie-galaxy": () =>
		glassOf(
			"#3a3f9e",
			"#8f6bf0",
			[
				...round(6, (a, i) =>
					part(ball(0.013, 6), "#fff6cf", { p: [Math.cos(a) * 0.139, 0.12 + i * 0.035, Math.sin(a) * 0.139] }, wet, "glow"),
				),
				part(ball(0.05, 12), BUTTER, { p: [-0.07, 0.45, 0.03] }, wet, "glow"),
				part(ring(0.075, 0.009), CORAL, { p: [-0.07, 0.45, 0.03], r: [1.2, 0.3, 0] }, wet),
			],
			true,
		),
	shake: () =>
		glassOf("#ffd3e0", "#fff0f4", [
			part(ball(0.09, 12), CREAM, { p: [0, 0.44, 0] }, satin),
			part(ball(0.04, 10), "#f2545f", { p: [0, 0.54, 0] }, wet),
		]),
	sundae: () => [
		part(
			turned([
				[0, 0],
				[0.09, 0.01],
				[0.1, 0.03],
				[0.03, 0.06],
				[0.03, 0.12],
				[0.16, 0.2],
				[0.2, 0.3],
				[0.18, 0.3],
				[0.03, 0.16],
			]),
			"#dff7ff",
			{},
			wet,
			"glass",
		),
		part(ball(0.13), "#a9d9ff", { p: [-0.07, 0.32, 0] }, satin),
		part(ball(0.13), "#ffd6e2", { p: [0.08, 0.32, 0.01] }, satin),
		part(
			turned([
				[0.05, 0],
				[0.075, 0.06],
				[0.07, 0.17],
				[0, 0.28],
			]),
			PEARL,
			{ p: [0, 0.4, 0] },
			wet,
		),
		part(cone(0.06, 0.09), CORAL, { p: [0, 0.66, 0] }, wet),
		...round(3, (a) => part(box(0.02, 0.09, 0.07), CORAL, { p: [Math.cos(a) * 0.08, 0.44, Math.sin(a) * 0.08], r: [0, -a, 0] }, wet)),
		part(ball(0.026, 10), TEAL, { p: [0, 0.54, 0.062] }, wet, "glow"),
	],
	cake: () => [
		part(cyl(0.27, 0.27, 0.03, 28), PEARL, { p: [0, 0.015, 0] }, wet),
		...(["#f58f82", "#ffc46b", "#ffe88a", "#8fdcc4", "#9db8ff", "#b9a2ec"] as const).map((c, i) =>
			part(cyl(0.215, 0.215, 0.05, 26), c, { p: [0, 0.055 + i * 0.05, 0] }, satin),
		),
		part(cyl(0.222, 0.222, 0.035, 26), CREAM, { p: [0, 0.345, 0] }, satin),
		...round(8, (a) => part(ball(0.04, 10), CREAM, { p: [Math.cos(a) * 0.17, 0.385, Math.sin(a) * 0.17] }, satin)),
		part(cyl(0.013, 0.013, 0.13, 8), CORAL, { p: [0, 0.43, 0] }, wet),
		part(ball(0.026, 10), "#ffd76a", { p: [0, 0.52, 0], s: [0.8, 1.5, 0.8] }, wet, "glow"),
	],
	// ── Park ──
	ball: () => [
		part(ball(0.2, 24), CORAL, { p: [0, 0.2, 0] }, wet),
		part(ring(0.196, 0.022), CREAM, { p: [0, 0.2, 0], r: [Math.PI / 2 - 0.4, 0, 0] }, wet),
		part(ring(0.196, 0.022), BUTTER, { p: [0, 0.2, 0], r: [0.9, 0.7, 0] }, wet),
	],
	kite: () => [
		part(cut(star(2, 0.3, 0.2), 0.012, 0.006), LILAC, { p: [0, 0.42, 0], r: [-0.25, 0, 0] }, satin),
		part(cyl(0.01, 0.01, 0.6, 6), CREAM, { p: [0, 0.42, 0.02], r: [-0.25, 0, 0] }, satin),
		part(
			bend(
				[
					[0, 0.13, 0.06],
					[0.08, 0.06, 0.1],
					[-0.05, 0.03, 0.16],
					[0.09, 0.02, 0.24],
				],
				0.012,
				20,
			),
			CORAL,
			{},
			satin,
		),
		...(
			[
				[0.06, 0.07, 0.1],
				[-0.03, 0.035, 0.16],
				[0.08, 0.025, 0.23],
			] as V3[]
		).map((p, i) => part(ball(0.04, 8), SPRINKLES[i]!, { p, s: [1.4, 0.5, 0.7] }, satin)),
	],
	flower: () => [
		part(cyl(0.08, 0.06, 0.1, 16), CORAL, { p: [0, 0.05, 0] }, satin),
		part(cyl(0.012, 0.015, 0.28, 8), LEAF, { p: [0, 0.22, 0] }, matte),
		leafAt([0.06, 0.18, 0], [0, 1.57, 0.5], 1.2),
		...round(6, (a) =>
			part(ball(0.06, 10), "#ffa9d2", { p: [Math.cos(a) * 0.085, 0.39 + Math.sin(a) * 0.085, 0.01], s: [1, 1, 0.45] }, satin),
		),
		part(ball(0.052, 12), "#ffe88a", { p: [0, 0.39, 0.03] }, wet, "glow"),
	],
	flowercrown: () => [
		part(ring(0.3, 0.028), LEAF, { p: [0, 0.06, 0], r: [Math.PI / 2, 0, 0] }, matte),
		...round(9, (a, i) =>
			group(
				[
					...round(5, (b) =>
						part(
							ball(0.036, 8),
							[CORAL, LILAC, CREAM][i % 3]!,
							{ p: [Math.cos(b) * 0.042, Math.sin(b) * 0.042, 0], s: [1, 1, 0.5] },
							satin,
						),
					),
					part(ball(0.026, 8), BUTTER, { p: [0, 0, 0.018] }, satin),
				],
				{ p: [Math.sin(a) * 0.32, 0.08, Math.cos(a) * 0.32], r: [-0.3, a, 0] },
			),
		),
	],
	bubble: () => [
		part(ball(0.24, 26), "#d9f4ff", { p: [0, 0.3, 0] }, wet, "glass"),
		part(ball(0.03, 10), "#ffffff", { p: [-0.09, 0.42, 0.15], s: [1.3, 0.8, 0.5] }, wet, "glow"),
	],
	// ── Pet shop ──
	bone: () => [
		part(pill(0.05, 0.22), CREAM, { p: [0, 0.075, 0], r: [0, 0, Math.PI / 2] }, satin),
		...(
			[
				[-0.15, 0.04],
				[-0.15, -0.04],
				[0.15, 0.04],
				[0.15, -0.04],
			] as const
		).map(([x, z]) => part(ball(0.068, 12), CREAM, { p: [x, 0.075, z] }, satin)),
	],
	yarn: () => [
		part(ball(0.16, 20), "#ff9ec1", { p: [0, 0.16, 0] }, matte),
		...[0, 0.5, 1, 1.6, 2.2, 2.7].map((a, i) =>
			part(ring(0.158, 0.014), i % 2 ? "#ffb9d3" : "#f283ad", { p: [0, 0.16, 0], r: [a, a * 1.7, 0] }, matte),
		),
		part(
			bend(
				[
					[0.1, 0.03, 0.1],
					[0.2, 0.015, 0.14],
					[0.24, 0.015, 0.03],
					[0.33, 0.015, 0.06],
				],
				0.013,
				14,
			),
			"#f283ad",
			{},
			matte,
		),
	],
	gear: () => [
		part(cut(gearShape(9, 0.19, 0.145), 0.06, 0.014), BRASS, { p: [0, 0.05, 0], r: [-Math.PI / 2, 0, 0] }, wet),
		part(ring(0.1, 0.014), CREAM, { p: [0, 0.088, 0], r: [Math.PI / 2, 0, 0] }, wet),
	],
	bolt: () => [
		part(cyl(0.09, 0.09, 0.05), PEARL, { p: [0, 0.025, 0] }, wet),
		part(cyl(0.07, 0.07, 0.2), "#a4f3ff", { p: [0, 0.15, 0] }, wet, "glow"),
		part(cyl(0.085, 0.085, 0.22), "#e9fbff", { p: [0, 0.15, 0] }, wet, "glass"),
		part(cyl(0.09, 0.09, 0.05), BRASS, { p: [0, 0.28, 0] }, wet),
		part(cyl(0.035, 0.035, 0.03), BRASS, { p: [0, 0.32, 0] }, wet),
	],
	robopup: () => [
		part(box(0.24, 0.2, 0.34, 0.4), PEARL, { p: [0, 0.2, -0.04] }, wet),
		part(box(0.28, 0.25, 0.24, 0.4), PEARL, { p: [0, 0.4, 0.15] }, wet),
		part(box(0.2, 0.12, 0.04, 0.4), "#36505c", { p: [0, 0.42, 0.268] }, wet),
		part(ball(0.021, 8), TEAL, { p: [-0.045, 0.425, 0.292] }, wet, "glow"),
		part(ball(0.021, 8), TEAL, { p: [0.045, 0.425, 0.292] }, wet, "glow"),
		part(ball(0.03, 10), CORAL, { p: [0, 0.335, 0.28] }, wet),
		...[-1, 1].flatMap((s) => [
			part(box(0.05, 0.16, 0.1, 0.45), CORAL, { p: [s * 0.16, 0.43, 0.13], r: [0, 0, s * 0.25] }, wet),
			part(pill(0.04, 0.06), MINT, { p: [s * 0.08, 0.06, 0.09] }, wet),
			part(pill(0.04, 0.06), MINT, { p: [s * 0.08, 0.06, -0.15] }, wet),
		]),
		part(
			bend(
				[
					[0, 0.26, -0.2],
					[0, 0.36, -0.27],
					[0, 0.42, -0.24],
				],
				0.02,
				8,
			),
			BRASS,
			{},
			wet,
		),
		part(ball(0.03, 8), CORAL, { p: [0, 0.44, -0.235] }, wet, "glow"),
	],
	robochick: () => [
		part(ball(0.17, 20), BUTTER, { p: [0, 0.21, 0], s: [1, 1.05, 1] }, wet),
		part(ring(0.166, 0.013), BRASS, { p: [0, 0.18, 0], r: [Math.PI / 2, 0, 0] }, wet),
		...eyes(0.27, 0.15, 0.055),
		part(cone(0.035, 0.07, 10), CORAL, { p: [0, 0.225, 0.19], r: [Math.PI / 2, 0, 0] }, wet),
		...[-1, 1].flatMap((s) => [
			part(ball(0.07, 10), "#ffd06b", { p: [s * 0.17, 0.2, -0.01], s: [0.35, 0.9, 1.1] }, wet),
			part(cyl(0.012, 0.03, 0.06, 8), CORAL, { p: [s * 0.06, 0.03, 0.02] }, wet),
		]),
		part(cyl(0.008, 0.008, 0.08, 6), BRASS, { p: [0, 0.42, 0] }, wet),
		part(ball(0.026, 8), TEAL, { p: [0, 0.47, 0] }, wet, "glow"),
	],
	// ── School ──
	book: () => [
		part(box(0.3, 0.02, 0.38, 0.3), "#5b6fd6", { p: [0, 0.012, 0] }, satin),
		part(box(0.27, 0.07, 0.35, 0.1), CREAM, { p: [0.008, 0.055, 0] }, matte),
		part(box(0.3, 0.02, 0.38, 0.3), "#5b6fd6", { p: [0, 0.1, 0] }, satin),
		part(box(0.03, 0.105, 0.38, 0.4), "#4a5cbd", { p: [-0.145, 0.056, 0] }, satin),
		part(cut(star(5, 0.075, 0.035), 0.008, 0.005), BUTTER, { p: [0.01, 0.118, 0], r: [-Math.PI / 2, 0, 0] }, wet),
	],
	crayon: () => [
		part(cyl(0.055, 0.055, 0.3, 16), CORAL, { p: [0, 0.055, 0], r: [0, 0, Math.PI / 2] }, satin),
		part(cone(0.05, 0.09, 16), "#ff7d6e", { p: [0.195, 0.055, 0], r: [0, 0, -Math.PI / 2] }, satin),
		part(cyl(0.057, 0.057, 0.2, 16), CREAM, { p: [-0.01, 0.055, 0], r: [0, 0, Math.PI / 2] }, matte),
	],
	flask: () => [
		part(cone(0.15, 0.2, 20), "#7ff0c8", { p: [0, 0.115, 0] }, wet, "glow"),
		part(
			turned([
				[0, 0],
				[0.16, 0.01],
				[0.175, 0.04],
				[0.055, 0.27],
				[0.05, 0.38],
				[0.065, 0.39],
			]),
			"#e9fbff",
			{},
			wet,
			"glass",
		),
		part(cyl(0.05, 0.045, 0.06), "#c98f5a", { p: [0, 0.4, 0] }, matte),
		...(
			[
				[0.03, 0.1, 0.09],
				[-0.05, 0.14, 0.05],
				[0.02, 0.2, 0.03],
			] as V3[]
		).map((p) => part(ball(0.017, 8), "#ffffff", { p }, wet, "glow")),
	],
	rocket: () => [
		part(
			turned([
				[0.07, 0.07],
				[0.115, 0.14],
				[0.125, 0.26],
				[0.085, 0.41],
				[0, 0.52],
			]),
			PEARL,
			{},
			wet,
		),
		part(
			turned([
				[0.09, 0.4],
				[0.06, 0.46],
				[0, 0.53],
			]),
			CORAL,
			{ s: [1.03, 1.005, 1.03] },
			wet,
		),
		part(ring(0.121, 0.012), BRASS, { p: [0, 0.18, 0], r: [Math.PI / 2, 0, 0] }, wet),
		part(ball(0.047, 12), "#8ff1ff", { p: [0, 0.3, 0.095], s: [1, 1, 0.5] }, wet, "glow"),
		part(ring(0.048, 0.012, Math.PI * 2, 16), BRASS, { p: [0, 0.3, 0.108] }, wet),
		...round(3, (a) =>
			part(box(0.03, 0.19, 0.12, 0.45), CORAL, { p: [Math.sin(a + 1) * 0.135, 0.1, Math.cos(a + 1) * 0.135], r: [0, a + 1, 0] }, wet),
		),
		part(cyl(0.06, 0.045, 0.05), "#59506d", { p: [0, 0.055, 0] }, vinyl),
	],
	planet: () => [
		part(cyl(0.09, 0.12, 0.04), PEARL, { p: [0, 0.02, 0] }, wet),
		part(ball(0.16, 22), "#ff9a7a", { p: [0, 0.29, 0] }, vinyl),
		part(ring(0.157, 0.02), "#ffc39a", { p: [0, 0.32, 0], r: [Math.PI / 2, 0, 0], s: [0.98, 0.98, 1] }, vinyl),
		part(ring(0.25, 0.02), "#ffe6a3", { p: [0, 0.29, 0], r: [1.25, 0.25, 0], s: [1, 1, 0.5] }, wet, "glow"),
		part(ball(0.04, 10), LILAC, { p: [0.25, 0.42, 0.05] }, wet),
	],
	helmet: () => [
		part(
			turned([
				[0.2, 0],
				[0.3, 0.02],
				[0.31, 0.06],
				[0.28, 0.09],
			]),
			CORAL,
			{},
			wet,
		),
		part(ball(0.42, 26), "#e2f8ff", { p: [0, 0.42, 0] }, wet, "glass"),
		...[-1, 1].map((s) => part(cyl(0.09, 0.09, 0.07), PEARL, { p: [s * 0.42, 0.4, 0], r: [0, 0, Math.PI / 2] }, wet)),
		part(cyl(0.009, 0.009, 0.16, 6), BRASS, { p: [0.42, 0.56, 0] }, wet),
		part(ball(0.03, 10), TEAL, { p: [0.42, 0.65, 0] }, wet, "glow"),
	],
	// ── Loft ──
	teddy: () => [
		part(ball(0.14, 16), "#c9935f", { p: [0, 0.15, 0], s: [1, 1.05, 0.9] }, matte),
		part(ball(0.085, 12), "#f0d2a4", { p: [0, 0.14, 0.075], s: [1, 1.1, 0.7] }, matte),
		part(ball(0.13, 16), "#c9935f", { p: [0, 0.37, 0] }, matte),
		part(ball(0.055, 12), "#f0d2a4", { p: [0, 0.345, 0.105] }, matte),
		part(ball(0.02, 8), INK, { p: [0, 0.365, 0.155] }, wet),
		...eyes(0.4, 0.115, 0.05, 0.016),
		...[-1, 1].flatMap((s) => [
			part(ball(0.05, 10), "#c9935f", { p: [s * 0.1, 0.475, 0] }, matte),
			part(pill(0.045, 0.08), "#c9935f", { p: [s * 0.15, 0.2, 0.04], r: [0.5, 0, s * 0.7] }, matte),
			part(pill(0.052, 0.07), "#c9935f", { p: [s * 0.09, 0.05, 0.13], r: [Math.PI / 2, 0, 0] }, matte),
		]),
		part(ball(0.035, 8), CORAL, { p: [-0.035, 0.26, 0.1], s: [1.2, 0.9, 0.6] }, satin),
		part(ball(0.035, 8), CORAL, { p: [0.035, 0.26, 0.1], s: [1.2, 0.9, 0.6] }, satin),
	],
	lantern: () => [
		part(cyl(0.12, 0.13, 0.04), BRASS, { p: [0, 0.02, 0] }, wet),
		part(ball(0.1, 16), "#ffe3a0", { p: [0, 0.17, 0] }, wet, "glow"),
		part(cyl(0.12, 0.12, 0.24), "#fff6e0", { p: [0, 0.16, 0] }, wet, "glass"),
		...round(4, (a) => part(cyl(0.009, 0.009, 0.25, 6), BRASS, { p: [Math.cos(a + 0.8) * 0.12, 0.16, Math.sin(a + 0.8) * 0.12] }, wet)),
		part(cone(0.14, 0.09), BRASS, { p: [0, 0.325, 0] }, wet),
		part(ring(0.05, 0.01), BRASS, { p: [0, 0.4, 0] }, wet),
	],
	crown: () => [
		part(cyl(0.27, 0.27, 0.09, 26), BUTTER, { p: [0, 0.05, 0] }, wet),
		...round(8, (a, i) => [
			part(
				cone(0.1, 0.17, 4),
				BUTTER,
				{ p: [Math.sin(a) * 0.245, 0.155, Math.cos(a) * 0.245], r: [0, a + Math.PI / 4, 0], s: [1, 1, 0.7] },
				wet,
			),
			part(ball(0.03, 8), i % 2 ? CORAL : MINT, { p: [Math.sin(a) * 0.25, 0.25, Math.cos(a) * 0.25] }, wet),
		]),
	],
	cushion: () => [
		part(cut(star(5, 0.27, 0.17), 0.07, 0.055), LILAC, { p: [0, 0.09, 0], r: [-Math.PI / 2, 0, 0] }, matte),
		part(ball(0.03, 10), CREAM, { p: [0, 0.18, 0], s: [1, 0.5, 1] }, satin),
	],
	moonlamp: () => [
		part(cyl(0.11, 0.14, 0.05), "#c98f5a", { p: [0, 0.025, 0] }, satin),
		part(ball(0.19, 24), "#ffeec2", { p: [0, 0.24, 0] }, wet, "glow"),
		...(
			[
				[0.07, 0.3, 0.165, 0.035],
				[-0.08, 0.2, 0.17, 0.045],
				[0.03, 0.14, 0.16, 0.025],
				[-0.05, 0.36, 0.13, 0.028],
			] as const
		).map(([x, y, z, r]) => part(ball(r, 10), "#f6d793", { p: [x, y, z], s: [1, 1, 0.35] }, wet, "glow")),
	],
	// ── Tram station ──
	suitcase: () => [
		part(box(0.42, 0.34, 0.18, 0.3), MINT, { p: [0, 0.21, 0] }, wet),
		...[-0.1, 0.1].map((x) => part(box(0.03, 0.35, 0.19, 0.3), "#6fc4ab", { p: [x, 0.21, 0] }, wet)),
		part(
			bend(
				[
					[-0.08, 0.38, 0],
					[-0.07, 0.45, 0],
					[0.07, 0.45, 0],
					[0.08, 0.38, 0],
				],
				0.018,
				14,
			),
			BRASS,
			{},
			wet,
		),
		...(
			[
				[-0.15, 0.06],
				[0.15, 0.06],
				[-0.15, -0.06],
				[0.15, -0.06],
			] as const
		).map(([x, z]) => part(ball(0.03, 8), INK, { p: [x, 0.03, z] }, wet)),
		part(cut(star(5, 0.06, 0.028), 0.006, 0.004), BUTTER, { p: [0, 0.23, 0.098] }, wet),
	],
	parcel: () => [
		part(box(0.34, 0.26, 0.3, 0.1), "#e2b57f", { p: [0, 0.13, 0] }, matte),
		part(box(0.06, 0.266, 0.306, 0.05), CORAL, { p: [0, 0.13, 0] }, satin),
		part(box(0.346, 0.266, 0.06, 0.05), CORAL, { p: [0, 0.13, 0] }, satin),
		...[-1, 1].map((s) =>
			part(ring(0.05, 0.02, Math.PI * 2, 14), CORAL, { p: [s * 0.055, 0.29, 0], r: [0, 0, 0], s: [1.2, 0.7, 1] }, satin),
		),
	],
	cap: () => [
		part(dome(0.33, 24), "#4f63c9", { p: [0, 0.06, 0], s: [1.04, 0.62, 1.04] }, satin),
		part(cyl(0.335, 0.33, 0.08, 26), "#3f4fa8", { p: [0, 0.05, 0] }, satin),
		part(cyl(0.3, 0.3, 0.025, 24), "#2f3b80", { p: [0, 0.02, 0.17], r: [0.16, 0, 0], s: [0.9, 1, 0.85] }, wet),
		part(cut(star(5, 0.065, 0.03), 0.012, 0.008), BUTTER, { p: [0, 0.13, 0.335], r: [-0.3, 0, 0] }, wet),
	],
	snowglobe: () => [
		part(cyl(0.15, 0.18, 0.1), CORAL, { p: [0, 0.05, 0] }, wet),
		part(cyl(0.13, 0.13, 0.02), "#ffffff", { p: [0, 0.105, 0] }, satin),
		...(
			[
				[0, 0.2, 0.2],
				[-0.07, 0.15, 0.12],
				[0.07, 0.17, 0.15],
			] as const
		).flatMap(([x, y, h], i) => [
			part(cyl(0.03, 0.035, h, 12), PEARL, { p: [x, y, i ? 0.03 : 0] }, wet),
			part(dome(0.038, 12), [CORAL, MINT, LILAC][i]!, { p: [x, y + h / 2, i ? 0.03 : 0] }, wet),
		]),
		part(ball(0.19, 24), "#e2f8ff", { p: [0, 0.24, 0] }, wet, "glass"),
		...round(7, (a, i) =>
			part(ball(0.009, 6), "#ffffff", { p: [Math.cos(a) * 0.1, 0.17 + ((i * 3) % 7) * 0.028, Math.sin(a) * 0.1] }, wet, "glow"),
		),
	],
	trophycup: () => [
		part(cyl(0.12, 0.14, 0.07), "#59506d", { p: [0, 0.035, 0] }, wet),
		part(
			turned([
				[0.06, 0.07],
				[0.03, 0.12],
				[0.03, 0.17],
				[0.13, 0.24],
				[0.16, 0.42],
				[0.145, 0.42],
				[0.1, 0.26],
			]),
			"#ffc94a",
			{},
			wet,
		),
		...[-1, 1].map((s) => part(ring(0.07, 0.017), "#ffc94a", { p: [s * 0.17, 0.34, 0], s: [0.8, 1, 1] }, wet)),
		part(cut(star(5, 0.06, 0.028), 0.012, 0.008), CREAM, { p: [0, 0.33, 0.155], r: [-0.12, 0, 0] }, wet),
	],
};

const made = new Map<string, Baked>();
/** A thing's shape, built the first time it's needed and shared after. */
export function modelOf(kind: string): Baked | null {
	const have = made.get(kind);
	if (have) return have;
	const build = BUILD[kind];
	if (!build) return null;
	const baked = bake(build());
	made.set(kind, baked);
	return baked;
}
export const hasModel = (kind: string) => kind in BUILD;
