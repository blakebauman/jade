import { FINISH } from "@jade/gloss";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type Group, MeshBasicMaterial } from "three";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { Model } from "../../world/Model.tsx";
import { useWake } from "../../world/pace.tsx";
import { Built } from "../paint.tsx";
import { type Arch, type Palette, plate, shell } from "../room.ts";
import { ball, bend, box, cone, cut, cyl, group, type Piece, part, ring, round, star, turned, type V3 } from "../sculpt.ts";
import { Floor } from "./Floor.tsx";
import { Bot, BRASS, BUTTER, CORAL, CREAM, Holo, LILAC, MINT, PEARL, plant, print, rug, secretShelves, stool, wallShelf } from "./kit.tsx";
import type { MachineState, SkyPlace } from "./types.ts";

/** The star school: desks under a hanging solar system, a big glowing board, and a lab that makes planets. */

const { wet, vinyl, satin, matte } = FINISH;
const palette: Palette = {
	wall: "#e9f1ff",
	side: "#dfe9fb",
	trim: "#8fa9e6",
	base: "#c6d5f5",
	hull: "#f6efe6",
	accent: "#ffd27d",
	nook: "#5a5fae",
	panel: "#fdeecb",
};
const SKY_BLUE = "#a9c4f7";
const LEFT: Arch[] = [{ at: 1.55, w: 1.4, y0: 1.7, y1: 3.65 }];

const desk = (x: number, c: string): Piece[] =>
	group(
		[
			part(plate(-0.76, -0.45, 0.76, 0.45, 0.2, 0.1, 0.03), CREAM, { p: [0, 0.78, 0] }, wet),
			part(plate(-0.66, -0.36, 0.66, 0.36, 0.16, 0.16, 0.03), c, { p: [0, 0.68, 0] }, vinyl),
			part(cyl(0.1, 0.16, 0.5, 18), PEARL, { p: [0, 0.27, 0] }, wet),
			part(cyl(0.34, 0.38, 0.06, 28), c, { p: [0, 0.03, 0] }, vinyl),
			part(ring(0.12, 0.025), BRASS, { p: [0, 0.5, 0], r: [Math.PI / 2, 0, 0] }, wet),
		],
		{ p: [x, 0, 4.4] },
	);

/** A planet with a ring round it, hung on a thread. */
const planet = (p: V3, r: number, c: string, band?: string): Piece[] => [
	part(cyl(0.008, 0.008, 4.35 - p[1], 4), "#fffdf6", { p: [p[0], (4.35 + p[1]) / 2, p[2]] }, satin),
	part(ball(r, 24), c, { p }, wet),
	...(band ? [part(ring(r * 1.55, r * 0.13, Math.PI * 2, 36), band, { p, r: [1.25, 0.25, 0], s: [1, 1, 0.35] }, wet)] : []),
];

function room(): Piece[] {
	const out = shell(palette, [], LEFT);
	// ── The board's frame: a wide rounded screen between two brass posts ──
	out.push(
		part(box(4.7, 2.05, 0.14, 0.45), SKY_BLUE, { p: [4.5, 2.55, 0.06] }, vinyl),
		part(box(4.4, 1.76, 0.06, 0.45), "#2f3f7c", { p: [4.5, 2.55, 0.14] }, satin),
		part(box(3, 0.09, 0.26, 0.45), BRASS, { p: [4.5, 1.46, 0.2] }, wet),
		...["#ffd76a", "#ff9ec1", "#8ff1ff"].map((c, i) =>
			part(cyl(0.03, 0.03, 0.22, 10), c, { p: [3.8 + i * 0.4, 1.53, 0.22], r: [0, 0, Math.PI / 2] }, satin),
		),
	);
	// ── The big desk ──
	out.push(
		part(plate(3.7, 1.42, 5.9, 2.48, 0.38, 0.12, 0.035), CREAM, { p: [0, 0.9, 0] }, wet),
		part(plate(3.86, 1.56, 5.74, 2.34, 0.32, 0.72, 0.03), SKY_BLUE, { p: [0, 0.8, 0] }, vinyl),
		part(plate(3.82, 1.52, 5.78, 2.38, 0.34, 0.1, 0.03), BRASS, { p: [0, 0.12, 0] }, wet),
		part(cut(star(5, 0.24, 0.11), 0.05), BUTTER, { p: [4.8, 0.45, 2.35] }, wet),
		part(cut(star(5, 0.12, 0.055), 0.05), "#ffffff", { p: [5.2, 0.55, 2.35] }, wet),
		part(cut(star(5, 0.12, 0.055), 0.05), "#ffffff", { p: [4.4, 0.36, 2.35] }, wet),
		// A pot of pencils.
		part(cyl(0.09, 0.08, 0.2, 18), CORAL, { p: [4.1, 1, 1.65] }, satin),
		...["#ffd76a", "#9bdc7e", "#b9a2ec"].map((c, i) =>
			part(cyl(0.018, 0.018, 0.26, 6), c, { p: [4.07 + i * 0.035, 1.17, 1.65], r: [0.1, 0, 0.18 - i * 0.18] }, satin),
		),
	);
	// ── Two desks and their stools, on rugs like craters ──
	out.push(
		...desk(2.8, MINT),
		...desk(6.8, "#ffc0a8"),
		...stool(2.8, 5.3, 0.5, MINT),
		...stool(6.8, 5.3, 0.5, "#ffb79c"),
		...rug(2.8, 4.85, 1.3, "#b7cdf9", "#cfdefc"),
		...rug(6.8, 4.85, 1.3, "#ffd9b8", "#ffe8d3"),
	);
	// ── A low bookcase along the left wall ──
	const books = [CORAL, "#7f9cf0", BUTTER, "#7ccf9d", LILAC, "#ffb079"];
	out.push(
		part(box(0.6, 0.08, 2.3, 0.4), CREAM, { p: [0.36, 0.96, 1.6] }, wet),
		part(box(0.56, 0.92, 2.2, 0.08), SKY_BLUE, { p: [0.32, 0.46, 1.6] }, vinyl),
		part(box(0.06, 0.66, 1.98, 0.2), "#5e74b8", { p: [0.585, 0.5, 1.6] }, matte),
	);
	for (let i = 0; i < 12; i++) {
		const h = 0.46 - (i % 3) * 0.05;
		out.push(part(box(0.1, h, 0.11, 0.2), books[i % books.length]!, { p: [0.62, 0.2 + h / 2, 0.76 + i * 0.152] }, satin));
	}
	out.push(...wallShelf(SKY_BLUE, "#fff8e6"), ...plant([8.05, 2.695, 0.36], CORAL));
	// A model rocket on top of the shelf.
	out.push(
		...group(
			[
				part(
					turned(
						[
							[0, 0.62],
							[0.05, 0.56],
							[0.12, 0.36],
							[0.13, 0.2],
							[0.09, 0.06],
							[0, 0.06],
						],
						24,
					),
					PEARL,
					{},
					wet,
				),
				part(cone(0.075, 0.17, 20), CORAL, { p: [0, 0.57, 0] }, wet),
				part(ball(0.05, 12), "#8ff1ff", { p: [0, 0.34, 0.1], s: [1, 1, 0.5] }, wet, "glow"),
				...round(3, (a) => part(box(0.03, 0.2, 0.14, 0.4), CORAL, { p: [Math.sin(a) * 0.14, 0.1, Math.cos(a) * 0.14], r: [0, a, 0] }, wet)),
			],
			{ p: [9.2, 2.69, 0.36] },
		),
	);
	// ── The solar system overhead ──
	out.push(
		...planet([2.1, 3.62, 2.9], 0.24, "#ffb079", "#ffe3a8"),
		...planet([3.4, 3.85, 2.2], 0.15, "#8fdcc4"),
		...planet([6.9, 3.72, 1.7], 0.2, LILAC, "#ffd3e4"),
		...planet([5.7, 3.98, 2.8], 0.12, "#ff9ec1"),
	);
	// ── The lab's console: a round pearl drum with dials ──
	out.push(
		...group(
			[
				part(cyl(0.72, 0.8, 0.26, 40), CORAL, { p: [0, 0.13, 0] }, vinyl),
				part(cyl(0.7, 0.72, 0.42, 40), PEARL, { p: [0, 0.46, 0] }, wet),
				part(cyl(0.725, 0.725, 0.16, 40), MINT, { p: [0, 0.48, 0] }, vinyl),
				part(
					turned(
						[
							[0, 0.82],
							[0.3, 0.81],
							[0.62, 0.74],
							[0.7, 0.66],
						],
						40,
					),
					PEARL,
					{},
					wet,
				),
				part(cyl(0.2, 0.3, 0.12, 26), BRASS, { p: [0, 0.86, 0] }, wet),
				part(cyl(0.05, 0.07, 0.36, 14), BRASS, { p: [0, 1.05, 0] }, wet),
				...[-0.5, -0.17, 0.17, 0.5].flatMap((a, i) => [
					part(cyl(0.075, 0.075, 0.05, 18), BRASS, { p: [Math.sin(a) * 0.73, 0.48, Math.cos(a) * 0.73], r: [Math.PI / 2, 0, -a] }, wet),
					part(
						ball(0.045, 10),
						["#8ff1ff", "#ffd76a", "#ff9ec1", "#9ff5c4"][i]!,
						{ p: [Math.sin(a) * 0.76, 0.48, Math.cos(a) * 0.76] },
						wet,
						"glow",
					),
				]),
			],
			{ p: [LAB[0], 0, LAB[1]] },
		),
		// Its power line, along the floor to the wall.
		part(
			bend(
				[
					[8.9, 0.05, 2.1],
					[9.3, 0.05, 1.5],
					[9.4, 0.05, 0.6],
					[9.5, 0.4, 0.08],
				],
				0.05,
				26,
			),
			LILAC,
			{},
			satin,
		),
	);
	// A telescope by the front edge and a print by the door.
	out.push(
		...round(3, (a) =>
			part(
				cyl(0.025, 0.03, 1.05, 8),
				BRASS,
				{ p: [0.9 + Math.cos(a) * 0.2, 0.5, 6.9 + Math.sin(a) * 0.2], r: [Math.sin(a) * 0.36, 0, -Math.cos(a) * -0.36] },
				wet,
			),
		),
		part(cyl(0.13, 0.17, 0.95, 24), PEARL, { p: [0.92, 1.25, 6.9], r: [0, 0, -0.95] }, wet),
		part(cyl(0.18, 0.18, 0.09, 24), CORAL, { p: [0.55, 1.51, 6.9], r: [0, 0, -0.95] }, wet),
		part(cyl(0.08, 0.08, 0.2, 18), BRASS, { p: [1.36, 0.94, 6.9], r: [0, 0, -0.95] }, wet),
		...print(6.05, 2.25, CORAL, [
			part(ball(0.13, 16), "#ffd76a", { s: [0.25, 1, 1] }, satin),
			part(ring(0.19, 0.02), "#7f9cf0", { r: [0, Math.PI / 2 - 0.2, 0], s: [1, 0.4, 1] }, satin),
		]),
	);
	out.push(...secretShelves("#8f93dc", ["#ffe08a", "#8ff1ff", "#ff9ec1", "#ffffff", "#c9b8ff"]));
	return out;
}
const LAB = [8.4, 2.6] as const;

const sun = () => [part(ball(0.2, 24), CORAL, {}, wet)];
const band = (r: number) => () => [part(ring(r, 0.026, Math.PI * 2, 52), BRASS, {}, wet)];
const outer = band(0.62);
const middle = band(0.52);
const inner = band(0.42);
const moon = (r: number, at: number, c: string) => () => [
	part(cyl(0.014, 0.014, at, 6), BRASS, { p: [at / 2, 0, 0], r: [0, 0, Math.PI / 2] }, wet),
	part(ball(r, 18), c, { p: [at, 0, 0] }, wet),
];
const moonA = moon(0.1, 0.82, BUTTER);
const moonB = moon(0.075, 0.7, "#8fdcc4");
const GLOWS: Record<string, string> = { book: "#c9b8ff", crayon: "#ffd76a", flask: "#8ff1ff", rocket: "#ff9ec1", orange: "#ffb079" };

/** The star lab: brass rings turning round a little sun, faster and faster while it makes a planet. */
function Orrery({ inside, busy }: MachineState) {
	const rings = useRef<Group>(null);
	const core = useRef<Group>(null);
	const at = useRef(0);
	const speed = useRef(0.3);
	const reduced = useMemo(prefersReducedMotion, []);
	const wake = useWake();
	const halo = useMemo(() => new MeshBasicMaterial({ color: "#8ff1ff", transparent: true, opacity: 0, depthWrite: false }), []);
	useEffect(() => () => halo.dispose(), [halo]);
	useEffect(() => void halo.color.set(GLOWS[inside.at(-1) ?? ""] ?? "#8ff1ff"), [inside, halo]);
	useFrame((_, raw) => {
		const dt = Math.min(raw, 0.05);
		speed.current += ((busy ? 6 : 0.35 + inside.length * 0.5) - speed.current) * Math.min(1, dt * 3);
		if (!reduced) at.current += dt * speed.current;
		const t = at.current;
		const [a, b, c, m, n] = rings.current?.children ?? [];
		a?.rotation.set(1.2, t * 0.7, 0.2);
		b?.rotation.set(t * 0.9, 0.7, 0.5);
		c?.rotation.set(0.4, 0.3, t * 1.2 + 1);
		m?.rotation.set(0.18, t, 0.12);
		n?.rotation.set(-0.3, -t * 1.5, 0.25);
		core.current?.scale.setScalar(1 + (busy && !reduced ? Math.sin(t * 5) * 0.12 : 0) + inside.length * 0.12);
		const want = busy ? 0.45 : inside.length * 0.16;
		halo.opacity += (want - halo.opacity) * Math.min(1, dt * 5);
		if (busy) wake();
		else if (!reduced) wake("ambient");
	});
	return (
		<group position={[LAB[0], 1.72, LAB[1]]} userData={{ noCast: true }}>
			<group ref={rings}>
				{[outer, middle, inner, moonA, moonB].map((make, i) => (
					<group key={i}>
						<Built make={make} cast={false} />
					</group>
				))}
			</group>
			<group ref={core}>
				<Built make={sun} cast={false} />
				<mesh material={halo} renderOrder={3} userData={{ noShadow: true }}>
					<sphereGeometry args={[0.33, 20, 14]} />
				</mesh>
			</group>
		</group>
	);
}

/** On the board: a rocket's path from one planet to another, past some stars. */
function flight(x: CanvasRenderingContext2D, w: number, h: number) {
	x.lineWidth = 5;
	x.beginPath();
	x.arc(w * 0.17, h * 0.66, 34, 0, 7);
	x.stroke();
	x.beginPath();
	x.ellipse(w * 0.17, h * 0.66, 58, 14, -0.35, 0, 7);
	x.stroke();
	x.beginPath();
	x.arc(w * 0.84, h * 0.36, 24, 0, 7);
	x.fill();
	x.setLineDash([4, 15]);
	x.beginPath();
	x.moveTo(w * 0.28, h * 0.52);
	x.bezierCurveTo(w * 0.42, h * 0.06, w * 0.6, h * 0.98, w * 0.76, h * 0.45);
	x.stroke();
	x.setLineDash([]);
	x.save();
	x.translate(w * 0.5, h * 0.5);
	x.rotate(0.95);
	x.beginPath();
	x.moveTo(0, -36);
	x.quadraticCurveTo(20, -12, 14, 22);
	x.lineTo(-14, 22);
	x.quadraticCurveTo(-20, -12, 0, -36);
	x.fill();
	x.restore();
	for (const [sx, sy, r] of [
		[0.36, 0.76, 9],
		[0.66, 0.2, 11],
		[0.22, 0.24, 8],
		[0.9, 0.76, 10],
	] as const) {
		x.beginPath();
		for (let i = 0; i < 8; i++) {
			const a = (i / 8) * Math.PI * 2;
			const rr = i % 2 ? r * 0.4 : r * 1.5;
			x.lineTo(sx * w + Math.cos(a) * rr, sy * h + Math.sin(a) * rr);
		}
		x.closePath();
		x.fill();
	}
}

const podStandIn = () => [part(ball(0.7, 20), MINT, { p: [0, 0.8, 0] }, wet), part(cyl(0.4, 0.45, 0.1), PEARL, { p: [0, 0.05, 0] }, wet)];
const TEACHER: V3 = [6.75, 0.45, 2.55];

function Room({ machine }: { machine: MachineState; open: boolean }) {
	return (
		<>
			<Floor kind="hex" base="#dfe8fb" second="#f7faff" />
			<Built make={room} />
			<Orrery {...machine} />
			<Holo draw={flight} at={[4.5, 2.55, 0.2]} size={[4.1, 1.52]} colour="#a9f3ff" />
			<Bot at={TEACHER} height={1.6} />
			<Model
				id="sky-orbitchair"
				height={1.85}
				at={[9, 0, 6.4]}
				rot={-Math.PI / 2}
				fallback={
					<group position={[9, 0, 6.4]}>
						<Built make={podStandIn} />
					</group>
				}
			/>
		</>
	);
}

export const school: SkyPlace = {
	palette,
	Room,
	spots: [{ id: "board", at: { x: 4.5, y: 2.6, z: 0.2 }, r: 1.1 }],
	friend: { at: { x: TEACHER[0], y: 1.2, z: TEACHER[2] }, r: 0.65 },
	finds: {
		"school-pencil": { x: 4.8, y: 0, z: 5.9 },
		"school-star": { x: 7.15, y: 3.05, z: 0.1, turn: 0 },
		"school-apple": { x: 5.5, y: 0.9, z: 1.7 },
		"school-book": { x: 1.05, y: 0, z: 2.75 },
		"school-globe": { x: 0.38, y: 1, z: 0.85 },
	},
};
