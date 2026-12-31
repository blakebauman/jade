import { FINISH } from "@jade/gloss";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { useWake } from "../../world/pace.tsx";
import { modelOf } from "../models.ts";
import { Built, Toy } from "../paint.tsx";
import { type Arch, type Palette, plate, shell } from "../room.ts";
import { ball, bend, box, cyl, group, type Piece, part, ring, round, turned, type V3 } from "../sculpt.ts";
import { Floor } from "./Floor.tsx";
import { Bot, BRASS, CORAL, CREAM, Holo, LILAC, lamp, lowUnit, MINT, PEARL, plant, print, secretShelves } from "./kit.tsx";
import type { MachineState, SkyPlace } from "./types.ts";

/** The sky station: a tram with its side open to climb into, a ticket kiosk, and a tube that whisks parcels away. */

const { wet, vinyl, satin, matte } = FINISH;
const palette: Palette = {
	wall: "#fff4e6",
	side: "#fbebd8",
	trim: "#6fc3bd",
	base: "#f2cfae",
	hull: "#f6efe6",
	accent: "#f3a394",
	nook: "#d98fb0",
	panel: "#ffdccb",
};
const TEAL = "#7fd3cb";
const LEFT: Arch[] = [{ at: 1.55, w: 1.4, y0: 1.5, y1: 3.65 }];
const BACK: Arch[] = [{ at: 7.9, w: 1.7, y0: 1.7, y1: 3.7 }];

const seat = (x: number): Piece[] =>
	group(
		[
			part(box(0.82, 0.2, 0.62, 0.45), CORAL, { p: [0, 0.65, 0.02] }, satin),
			part(box(0.82, 0.78, 0.17, 0.45), CORAL, { p: [0, 1.08, -0.32], r: [-0.08, 0, 0] }, satin),
			part(box(0.5, 0.2, 0.4, 0.2), PEARL, { p: [0, 0.48, 0] }, wet),
			part(cyl(0.03, 0.03, 0.84, 10), BRASS, { p: [0, 1.48, -0.33], r: [0, 0, Math.PI / 2] }, wet),
		],
		{ p: [x, 0, 1.88] },
	);

/** The tram, open along the platform side like a doll's house. */
function carriage(): Piece[] {
	const out: Piece[] = [];
	const [x0, x1] = [1.55, 6.25];
	const mid = (x0 + x1) / 2;
	out.push(
		// The floor and its skirt, with a brass line and two hover pads under it.
		part(plate(x0, 1.05, x1, 2.7, 0.66, 0.1, 0.03), CREAM, { p: [0, 0.38, 0] }, satin),
		part(plate(x0 - 0.06, 1, x1 + 0.06, 2.76, 0.7, 0.2, 0.05), TEAL, { p: [0, 0.31, 0] }, wet),
		part(plate(x0 - 0.02, 1.03, x1 + 0.02, 2.79, 0.7, 0.04, 0.015), BRASS, { p: [0, 0.35, 0] }, wet),
		...[2.6, 5.2].flatMap((x) => [
			part(cyl(0.52, 0.42, 0.1, 30), PEARL, { p: [x, 0.09, 1.9] }, wet),
			part(cyl(0.46, 0.46, 0.03, 30), "#8ff1ff", { p: [x, 0.035, 1.9] }, wet, "glow"),
		]),
		// The back wall, and rounded ends with portholes.
		part(box(x1 - x0 - 1, 0.86, 0.12, 0.3), TEAL, { p: [mid, 0.78, 1.1] }, vinyl),
		part(box(x1 - x0 - 1, 0.1, 0.16, 0.4), BRASS, { p: [mid, 1.24, 1.1] }, wet),
		part(box(x1 - x0 - 1, 0.95, 0.04, 0.1), "#dff6fb", { p: [mid, 1.74, 1.1] }, wet, "glass"),
	);
	for (const x of [2.1, 3.27, 4.53, 5.7]) out.push(part(cyl(0.05, 0.05, 1.05, 12), PEARL, { p: [x, 1.75, 1.1] }, wet));
	for (const [x, a] of [
		[x0 + 0.62, Math.PI],
		[x1 - 0.62, 0],
	] as const) {
		const side = Math.cos(a);
		// Each end is half a drum: pearl over teal.
		for (const [y, h, c] of [
			[0.78, 0.86, TEAL],
			[2.13, 0.22, PEARL],
		] as const)
			for (let i = 0; i <= 6; i++) {
				const t = -Math.PI / 2 + (i / 6) * Math.PI * 0.82;
				out.push(
					part(
						box(0.1, h, 0.44, 0.3),
						c,
						{ p: [x + side * Math.cos(t) * 0.64, y, 1.88 + Math.sin(t) * 0.78], r: [0, -t * side, 0] },
						c === TEAL ? vinyl : wet,
					),
				);
			}
		for (const t of [-1.2, -0.4, 0.45, 1])
			out.push(part(cyl(0.045, 0.045, 1.0, 12), PEARL, { p: [x + side * Math.cos(t) * 0.64, 1.7, 1.88 + Math.sin(t) * 0.78] }, wet));
		out.push(
			part(ball(0.16, 18), "#fff1bd", { p: [x + side * 0.69, 0.78, 1.9], s: [0.45, 1, 1] }, wet, "glow"),
			part(ring(0.17, 0.035), BRASS, { p: [x + side * 0.7, 0.78, 1.9], r: [0, Math.PI / 2, 0] }, wet),
			part(cyl(0.05, 0.05, 1.86, 14), BRASS, { p: [x + side * 0.5, 1.32, 1.95] }, wet),
		);
	}
	// The roof: a pearl loaf with coral bands, a lamp and a little pantograph.
	out.push(
		part(plate(x0 - 0.06, 1, x1 + 0.06, 2.02, 0.5, 0.16, 0.06), PEARL, { p: [0, 2.42, 0] }, wet),
		part(plate(x0 + 0.2, 1.14, x1 - 0.2, 1.88, 0.36, 0.26, 0.11), PEARL, { p: [0, 2.6, 0] }, wet),
		...[2.35, 5.45].map((x) => part(box(0.36, 0.06, 0.86, 0.45), CORAL, { p: [x, 2.6, 1.51] }, wet)),
		part(plate(x0 - 0.09, 0.97, x1 + 0.09, 2.05, 0.52, 0.05, 0.02), BRASS, { p: [0, 2.32, 0] }, wet),
		part(
			bend(
				[
					[3.6, 2.6, 1.5],
					[3.5, 2.95, 1.5],
					[3.9, 3.2, 1.5],
					[4.3, 2.95, 1.5],
					[4.2, 2.6, 1.5],
				],
				0.035,
				28,
			),
			BRASS,
			{},
			wet,
		),
		part(ball(0.09, 14), "#8ff1ff", { p: [3.9, 3.23, 1.5] }, wet, "glow"),
		...[2.6, 3.9, 5.2].map((x) => part(cyl(0.12, 0.12, 0.03, 20), "#fff1bd", { p: [x, 2.28, 1.55] }, wet, "glow")),
	);
	for (const x of [2.6, 3.9, 5.2]) out.push(...seat(x));
	return out;
}

/** A brass luggage trolley with a hooped handle. */
const trolley = (): Piece[] => [
	part(box(1.5, 0.12, 0.92, 0.4), CORAL, { p: [3.55, 0.36, 6.7] }, wet),
	part(box(1.36, 0.03, 0.78, 0.3), CREAM, { p: [3.55, 0.41, 6.7] }, satin),
	...[2.98, 4.12].flatMap((x) =>
		[6.32, 7.08].map((z) => part(cyl(0.15, 0.15, 0.09, 20), "#5a4668", { p: [x, 0.15, z], r: [Math.PI / 2, 0, 0] }, satin)),
	),
	part(
		bend(
			[
				[2.84, 0.4, 6.32],
				[2.78, 1.1, 6.34],
				[2.76, 1.28, 6.7],
				[2.78, 1.1, 7.06],
				[2.84, 0.4, 7.08],
			],
			0.04,
			26,
		),
		BRASS,
		{},
		wet,
	),
];

function room(): Piece[] {
	const out = shell(palette, BACK, LEFT);
	out.push(...carriage());
	// ── The platform's edge, a waiting bench ──
	out.push(
		part(box(5.6, 0.03, 0.16, 0.4), "#ffd76a", { p: [3.95, 0.015, 3.1] }, satin),
		...Array.from({ length: 11 }, (_, i) => part(cyl(0.055, 0.055, 0.03, 12), "#fff6d8", { p: [1.4 + i * 0.51, 0.03, 3.1] }, satin)),
		part(box(0.62, 0.14, 2.2, 0.4), CORAL, { p: [7.5, 0.43, 5.55] }, satin),
		part(box(0.14, 0.66, 2.2, 0.4), CORAL, { p: [7.17, 0.84, 5.55], r: [0, 0, 0.12] }, satin),
		...[4.62, 5.55, 6.48].map((z) => part(box(0.56, 0.06, 0.08, 0.4), BRASS, { p: [7.54, 0.64, z] }, wet)),
		...[4.85, 6.25].flatMap((z) => [part(cyl(0.06, 0.13, 0.36, 14), BRASS, { p: [7.55, 0.18, z] }, wet)]),
	);
	// ── Left luggage along the wall, and a trolley to push it about on ──
	out.push(...lowUnit(6.13, 7.93, 1.1, TEAL, CREAM, CORAL), ...trolley());
	// ── The ticket kiosk ──
	out.push(
		part(plate(7.3, 1.3, 9.3, 2.2, 0.38, 0.86, 0.03), CORAL, { p: [0, 0.9, 0] }, vinyl),
		part(plate(7.26, 1.26, 9.34, 2.24, 0.4, 0.12, 0.03), TEAL, { p: [0, 0.15, 0] }, wet),
		part(plate(7.2, 1.2, 9.4, 2.3, 0.44, 0.11, 0.035), CREAM, { p: [0, 1, 0] }, wet),
		...[7.42, 9.18].map((x) => part(cyl(0.05, 0.05, 1.75, 12), BRASS, { p: [x, 1.85, 1.36] }, wet)),
	);
	// A striped awning: seven rounded slats.
	for (let i = 0; i < 7; i++)
		out.push(
			part(box(0.33, 0.1, 1.16, 0.45), i % 2 ? PEARL : CORAL, { p: [7.34 + i * 0.32, 2.78, 1.72], r: [0.22, 0, 0] }, satin),
			part(ball(0.165, 14), i % 2 ? PEARL : CORAL, { p: [7.34 + i * 0.32, 2.64, 2.27], s: [1, 0.72, 0.45] }, satin),
		);
	for (let i = 0; i < 3; i++)
		out.push(
			part(box(0.36, 0.3, 0.05, 0.3), ["#ffd76a", MINT, LILAC][i]!, { p: [7.85 + i * 0.45, 0.52, 2.2] }, satin),
			part(ball(0.06, 12), "#ffffff", { p: [7.85 + i * 0.45, 0.52, 2.235], s: [1, 1, 0.3] }, satin),
		);
	out.push(...plant([7.55, 1, 1.5], LILAC, 0.9));
	// ── The parcel drop: a pearly hopper under a glass tube that climbs out over the wall ──
	const [dx, dz] = DROP;
	out.push(
		...group(
			[
				part(cyl(0.56, 0.62, 0.2, 36), TEAL, { p: [0, 0.1, 0] }, vinyl),
				part(cyl(0.48, 0.52, 0.9, 36), PEARL, { p: [0, 0.62, 0] }, wet),
				part(cyl(0.525, 0.525, 0.16, 36), CORAL, { p: [0, 0.55, 0] }, vinyl),
				part(
					turned(
						[
							[0.34, 1.05],
							[0.42, 1.1],
							[0.6, 1.42],
							[0.64, 1.46],
							[0.6, 1.5],
							[0.36, 1.18],
						],
						40,
					),
					BRASS,
					{},
					wet,
				),
				part(cyl(0.38, 0.38, 0.04, 30), "#5b4a63", { p: [0, 1.13, 0] }, matte),
				...round(5, (a) => part(ball(0.05, 10), "#8ff1ff", { p: [Math.cos(a) * 0.535, 0.55, Math.sin(a) * 0.535] }, wet, "glow")),
			],
			{ p: [dx, 0, dz] },
		),
		part(bend(TUBE, 0.3, 46), "#dff6fb", {}, wet, "glass"),
		...[0, 1, 2].map((i) => part(ring(0.32, 0.04), CORAL, { p: [dx, 2 + i * 0.62, dz], r: [Math.PI / 2, 0, 0] }, wet)),
		part(ring(0.33, 0.045), BRASS, { p: [dx, 3.98, 0.2] }, wet),
	);
	// ── A station clock and a print of the line ──
	out.push(
		part(ring(0.42, 0.06), BRASS, { p: [0.06, 2.95, 7], r: [0, Math.PI / 2, 0] }, wet),
		part(cyl(0.4, 0.4, 0.05, 30), CREAM, { p: [0.05, 2.95, 7], r: [0, 0, Math.PI / 2] }, satin),
		part(box(0.03, 0.26, 0.04, 0.4), "#5a4668", { p: [0.095, 3.05, 7] }, wet),
		part(box(0.03, 0.04, 0.2, 0.4), CORAL, { p: [0.095, 2.95, 7.09] }, wet),
		...print(7, 1.98, CORAL, [
			part(box(0.02, 0.03, 0.34, 0.4), "#7f9cf0", { p: [0, 0.06, 0] }, satin),
			part(box(0.02, 0.3, 0.03, 0.4), "#ffb079", {}, satin),
			...[-0.14, 0, 0.14].map((z) => part(ball(0.035, 10), "#ffffff", { p: [0.01, 0.06, z], s: [0.4, 1, 1] }, satin)),
		]),
	);
	out.push(...lamp(6.75, 1.2, 0.5, 0.2));
	out.push(...secretShelves("#eab0c8", ["#ffe08a", "#8ff1ff", "#ffffff", "#ff9ec1", "#9ff5c4"]));
	return out;
}
const DROP = [9, 3.6] as const;
const TUBE: V3[] = [
	[9, 1.6, 3.6],
	[9, 2.5, 3.6],
	[9, 3.35, 3.5],
	[9, 3.85, 2.7],
	[9, 3.98, 1.4],
	[9, 3.98, 0.1],
];
/** Along the tube, 0 at the hopper to 1 at the wall. */
function along(k: number): V3 {
	const n = Math.min(0.9999, Math.max(0, k)) * (TUBE.length - 1);
	const i = Math.floor(n);
	const f = n - i;
	const a = TUBE[i]!;
	const b = TUBE[i + 1]!;
	return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/** What's been dropped in bobs in the tube, then shoots off along it. */
function Parcels({ inside, busy }: MachineState) {
	const all = useRef<Group>(null);
	const at = useRef(0);
	const reduced = useMemo(prefersReducedMotion, []);
	const wake = useWake();
	useFrame(({ clock }, raw) => {
		const t = clock.elapsedTime;
		at.current = busy && !reduced ? at.current + Math.min(raw, 0.05) * 0.75 : 0;
		all.current?.children.forEach((c, i) => {
			const k = Math.max(0, at.current - i * 0.14);
			const p = along(k);
			c.position.set(p[0], p[1] + (k ? 0 : 0.02 + i * 0.42 + (reduced ? 0 : Math.sin(t * 2 + i) * 0.04)), p[2]);
			c.rotation.y = reduced ? 0 : t * (busy ? 7 : 0.8) + i;
			c.visible = k < 0.98;
		});
		if (busy) wake();
		else if (inside.length && !reduced) wake("ambient");
	});
	return (
		<group ref={all} userData={{ noCast: true }}>
			{inside.map((kind, i) => {
				const m = modelOf(kind);
				return (
					<group key={`${i}${kind}`} scale={0.85}>
						{m && <Toy baked={m} />}
					</group>
				);
			})}
		</group>
	);
}

/** The line: three stops and a tram on its way. */
function line(x: CanvasRenderingContext2D, w: number, h: number) {
	x.lineWidth = 8;
	x.beginPath();
	x.moveTo(w * 0.1, h * 0.68);
	x.bezierCurveTo(w * 0.35, h * 0.68, w * 0.4, h * 0.42, w * 0.55, h * 0.42);
	x.lineTo(w * 0.9, h * 0.42);
	x.stroke();
	for (const [sx, sy] of [
		[0.12, 0.68],
		[0.58, 0.42],
		[0.88, 0.42],
	] as const) {
		x.beginPath();
		x.arc(w * sx, h * sy, 15, 0, 7);
		x.fill();
	}
	x.beginPath();
	x.roundRect(w * 0.28, h * 0.2, 96, 44, 18);
	x.fill();
	x.globalCompositeOperation = "destination-out";
	for (let i = 0; i < 3; i++) {
		x.beginPath();
		x.roundRect(w * 0.28 + 10 + i * 28, h * 0.2 + 9, 20, 17, 5);
		x.fill();
	}
	x.globalCompositeOperation = "source-over";
}

const PORTER: V3 = [8.3, 0.75, 0.85];
function Room({ machine }: { machine: MachineState; open: boolean }) {
	return (
		<>
			<Floor kind="terrazzo" base="#fbe9d6" />
			<Built make={room} />
			<Parcels {...machine} />
			<Bot at={PORTER} face={0.3} height={1.35} />
			<Holo draw={line} at={[3.9, 3.75, 2.3]} size={[2.7, 0.95]} turn={[-0.1, 0.1, 0]} />
		</>
	);
}

export const tram: SkyPlace = {
	palette,
	near: 1.28,
	Room,
	friend: { at: { x: PORTER[0], y: 1.5, z: PORTER[2] }, r: 0.6 },
};
