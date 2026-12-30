import { FINISH } from "@jade/gloss";
import { CatmullRomCurve3, ExtrudeGeometry, Path, Shape, TubeGeometry, Vector3 } from "three";
import { ball, box, cyl, group, type Piece, part, ring, type V3 } from "./sculpt.ts";

/**
 * The room every place in the sky city is built in: a rounded platform that floats, two walls with real arched windows
 * (the sky shows through them), and the secret alcove behind the left wall. All one bake.
 */

export const WALL_H = 4.3;
const THICK = 0.32;
export type Palette = { wall: string; side: string; trim: string; base: string; hull: string; accent: string; nook: string; panel: string };
/** An arched opening: how far along the wall, how wide, and from what height to what height. */
export type Arch = { at: number; w: number; y0: number; y1: number };

/** The way into the secret alcove, along the left wall (measured from the back). */
export const DOOR: Arch = { at: 4.1, w: 2, y0: 0, y1: 2.95 };

function arch<T extends Path>(path: T, a: Arch, grow = 0): T {
	const r = a.w / 2 + grow;
	const top = a.y1 + grow - r;
	path.moveTo(a.at - r, a.y0 - grow);
	path.lineTo(a.at + r, a.y0 - grow);
	path.lineTo(a.at + r, top);
	path.absarc(a.at, top, r, 0, Math.PI, false);
	path.closePath();
	return path;
}

const flat = { bevelEnabled: false, curveSegments: 20 } as const;
function wall(length: number, openings: readonly Arch[]) {
	const s = new Shape();
	s.moveTo(-THICK, 0);
	s.lineTo(length, 0);
	s.lineTo(length, WALL_H - 0.25);
	s.quadraticCurveTo(length, WALL_H, length - 0.25, WALL_H);
	s.lineTo(-THICK, WALL_H);
	s.closePath();
	for (const o of openings) s.holes.push(arch(new Path(), o));
	return new ExtrudeGeometry(s, { depth: THICK, ...flat });
}
/** A rounded frame round an opening. */
function frame(a: Arch, r: number) {
	const w = a.w / 2;
	const top = a.y1 - w;
	const pts: Vector3[] = [];
	const add = (x: number, y: number) => pts.push(new Vector3(x, y, 0));
	const steps = 5;
	for (let i = 0; i <= steps; i++) add(a.at - w, a.y0 + ((top - a.y0) * i) / steps);
	for (let i = 1; i < 16; i++) add(a.at - Math.cos((i / 16) * Math.PI) * w, top + Math.sin((i / 16) * Math.PI) * w);
	for (let i = steps; i >= 0; i--) add(a.at + w, a.y0 + ((top - a.y0) * i) / steps);
	const open = a.y0 <= 0.01;
	if (!open) for (let i = 1; i < 5; i++) add(a.at + w - (a.w * i) / 5, a.y0);
	return new TubeGeometry(new CatmullRomCurve3(pts, !open, "centripetal"), 80, r, 8, !open);
}

/** A slab with rounded corners, lying flat with its top at y = 0. */
export function plate(x0: number, z0: number, x1: number, z1: number, r: number, depth: number, bevel = 0.08) {
	const s = new Shape();
	s.moveTo(x0 + r, z0);
	s.lineTo(x1 - r, z0);
	s.absarc(x1 - r, z0 + r, r, -Math.PI / 2, 0, false);
	s.lineTo(x1, z1 - r);
	s.absarc(x1 - r, z1 - r, r, 0, Math.PI / 2, false);
	s.lineTo(x0 + r, z1);
	s.absarc(x0 + r, z1 - r, r, Math.PI / 2, Math.PI, false);
	s.lineTo(x0, z0 + r);
	s.absarc(x0 + r, z0 + r, r, Math.PI, Math.PI * 1.5, false);
	const g = new ExtrudeGeometry(s, {
		depth: depth - bevel * 2,
		bevelEnabled: true,
		bevelSize: bevel,
		bevelThickness: bevel,
		bevelSegments: 3,
		curveSegments: 10,
	});
	g.rotateX(Math.PI / 2);
	g.translate(0, -bevel, 0);
	return g;
}

/** The left wall is drawn along its own length, then turned: along it is z. */
const SIDE_ON: Put = { r: [0, -Math.PI / 2, 0] };

function walls(p: Palette, back: readonly Arch[], left: readonly Arch[], papered: boolean): Piece[] {
	const { matte, satin } = FINISH;
	return [
		// ── Walls ──
		part(wall(10, back), p.wall, { p: [0, 0, -THICK] }, matte),
		part(wall(8, [...left, DOOR]), p.side, SIDE_ON, matte),
		part(box(10.35, 0.2, 0.46, 0.45), p.trim, { p: [4.86, WALL_H + 0.02, -0.16] }, satin),
		part(box(0.46, 0.2, 8.4, 0.45), p.trim, { p: [-0.16, WALL_H + 0.02, 3.84] }, satin),
		part(box(10, 0.2, 0.1, 0.35), p.trim, { p: [5, 0.1, 0.05] }, satin),
		part(box(0.1, 0.2, DOOR.at - DOOR.w / 2, 0.35), p.trim, { p: [0.05, 0.1, (DOOR.at - DOOR.w / 2) / 2] }, satin),
		part(box(0.1, 0.2, 8 - DOOR.at - DOOR.w / 2, 0.35), p.trim, { p: [0.05, 0.1, (8 + DOOR.at + DOOR.w / 2) / 2] }, satin),
		// Panelling to waist height, in the place's second colour (a papered room keeps its walls clear).
		...(papered ? [] : panels(p)),
		// A picture rail, so tall walls have a second line.
		part(box(10, 0.07, 0.06, 0.4), p.trim, { p: [5, WALL_H - 0.42, 0.03] }, matte),
		part(box(0.06, 0.07, 8, 0.4), p.trim, { p: [0.03, WALL_H - 0.42, 4] }, matte),
	];
}

export function shell(p: Palette, back: readonly Arch[], left: readonly Arch[], look: { papered?: boolean; open?: boolean } = {}): Piece[] {
	const { matte, satin, vinyl, wet } = FINISH;
	const out: Piece[] = [
		// ── Platform ──
		part(plate(-0.55, -0.55, 10.35, 8.35, 0.9, 0.2), p.base, { p: [0, -0.03, 0] }, satin),
		part(plate(-0.75, -0.75, 10.55, 8.55, 1.05, 0.72, 0.16), p.hull, { p: [0, -0.2, 0] }, vinyl),
		part(plate(-0.62, -0.62, 10.42, 8.42, 0.95, 0.07, 0.02), "#7df0e4", { p: [0, -0.9, 0] }, wet, "glow"),
		part(plate(-0.45, -0.45, 10.25, 8.25, 0.9, 0.5, 0.2), p.trim, { p: [0, -0.96, 0] }, satin),
		part(plate(0.9, 0.9, 8.9, 6.9, 1.6, 0.6, 0.25), p.hull, { p: [0, -1.44, 0] }, vinyl),
		...(look.open ? [] : walls(p, back, left, !!look.papered)),
		// ── The alcove ──
		part(box(1.75, 0.12, 2.3, 0.1), p.base, { p: [-1.12, -0.07, DOOR.at] }, satin),
		part(box(0.14, 3.2, 2.5, 0.2), p.nook, { p: [-2, 1.55, DOOR.at] }, matte),
		part(box(1.75, 3.2, 0.14, 0.2), p.nook, { p: [-1.15, 1.55, DOOR.at - 1.2] }, matte),
		part(box(1.75, 3.2, 0.14, 0.2), p.nook, { p: [-1.15, 1.55, DOOR.at + 1.2] }, matte),
		part(box(1.9, 0.14, 2.6, 0.4), p.trim, { p: [-1.15, 3.18, DOOR.at] }, satin),
		part(box(1.95, 0.9, 2.7, 0.35), p.hull, { p: [-1.15, -0.6, DOOR.at] }, vinyl),
	];
	for (const [y, z, r] of [
		[2.3, -0.6, 0.07],
		[1.7, 0.1, 0.1],
		[2.5, 0.55, 0.06],
		[1.3, 0.7, 0.05],
		[1.1, -0.75, 0.05],
	] as const)
		out.push(part(ball(r, 10), "#fff1bd", { p: [-1.93, y, DOOR.at + z], s: [0.4, 1, 1] }, wet, "glow"));
	for (const a of back) {
		out.push(part(frame(a, 0.1), p.trim, { p: [0, 0, 0.02] }, satin));
		out.push(part(box(a.w + 0.42, 0.1, 0.34, 0.4), p.trim, { p: [a.at, a.y0 - 0.02, 0.06] }, satin));
	}
	for (const a of [...left, DOOR]) out.push(part(frame(a, 0.1), p.trim, { p: [0.02, 0, 0], ...SIDE_ON }, vinyl));
	// Portholes and vents along the platform's two near sides, and what holds it up.
	for (const x of [1.4, 2.15])
		out.push(
			part(ring(0.17, 0.045), "#dba94f", { p: [x, -0.55, 8.58] }, wet),
			part(ball(0.15, 14), "#8ff1ff", { p: [x, -0.55, 8.55], s: [1, 1, 0.4] }, wet, "glow"),
		);
	for (const x of [6.9, 7.15, 7.4, 7.65]) out.push(part(box(0.09, 0.32, 0.06, 0.45), p.accent, { p: [x, -0.55, 8.57] }, vinyl));
	for (const z of [2, 2.75])
		out.push(
			part(ring(0.17, 0.045), "#dba94f", { p: [10.58, -0.55, z], r: [0, Math.PI / 2, 0] }, wet),
			part(ball(0.15, 14), "#8ff1ff", { p: [10.55, -0.55, z], s: [0.4, 1, 1] }, wet, "glow"),
		);
	for (const [x, z] of THRUSTERS) out.push(...thruster(x, z, p));
	return out;
}
/** Rounded panels along both walls, either side of the secret door. */
function panels(p: Palette): Piece[] {
	const out: Piece[] = [];
	const h = 0.86;
	for (let i = 0; i < 8; i++) out.push(part(box(1.12, h, 0.05, 0.3), p.panel, { p: [0.68 + i * 1.235, 0.72, 0.025] }, FINISH.satin));
	for (const z of [0.68, 1.95, 2.55 + 3.2, 3.8 + 3.2])
		out.push(part(box(0.05, h, 1.12, 0.3), p.panel, { p: [0.025, 0.72, z] }, FINISH.satin));
	out.push(part(box(10, 0.08, 0.09, 0.4), p.trim, { p: [5, 1.24, 0.045] }, FINISH.matte));
	for (const [a, b] of [
		[0, DOOR.at - DOOR.w / 2],
		[DOOR.at + DOOR.w / 2, 8],
	] as const)
		out.push(part(box(0.09, 0.08, b - a, 0.4), p.trim, { p: [0.045, 1.24, (a + b) / 2] }, FINISH.matte));
	return out;
}
type Put = { p?: V3; r?: V3 };

/** Where the engines are: their light is drawn by the scene, so it can breathe. */
export const THRUSTERS = [
	[2.6, 6.6],
	[7.6, 6.6],
	[7.6, 2.2],
] as const;
const thruster = (x: number, z: number, p: Palette) =>
	group(
		[
			part(cyl(0.62, 0.5, 0.35, 24), p.trim, { p: [0, -0.18, 0] }, FINISH.vinyl),
			part(ring(0.5, 0.07), "#dba94f", { p: [0, -0.36, 0], r: [Math.PI / 2, 0, 0] }, FINISH.wet),
			part(cyl(0.4, 0.4, 0.06, 20), "#a9fff5", { p: [0, -0.38, 0] }, FINISH.wet, "glow"),
		],
		{ p: [x, -2.02, z] },
	);

/** A wall inside its corners, for wallpaper: the left one, less the secret door, drawn from its front end; or the back. */
export function papered(left = true) {
	const s = new Shape();
	s.moveTo(0, 0.2);
	const w = left ? 8 : 10;
	s.lineTo(w, 0.2);
	s.lineTo(w, WALL_H - 0.08);
	s.lineTo(0, WALL_H - 0.08);
	s.closePath();
	if (left) s.holes.push(arch(new Path(), { ...DOOR, at: 8 - DOOR.at, y0: 0.201 }));
	return s;
}

/** The secret door: the same arch, a little bigger than the hole it hides behind. */
export function doorPieces(p: Palette): Piece[] {
	const s = arch(new Shape(), { ...DOOR, at: 0, y0: 0 }, 0.12);
	const g = new ExtrudeGeometry(s, { depth: 0.08, ...flat });
	return [
		part(g, p.accent, { r: [0, -Math.PI / 2, 0] }, FINISH.vinyl),
		part(ring(0.34, 0.035), p.trim, { p: [0.02, 1.5, 0], r: [0, Math.PI / 2, 0] }, FINISH.wet),
		part(ball(0.13, 14), "#fff1bd", { p: [0.02, 1.5, 0], s: [0.4, 1, 1] }, FINISH.wet, "glow"),
		...[-0.55, 0.55].map((z) => part(box(0.05, 1.9, 0.06, 0.4), p.trim, { p: [0.02, 1, z] }, FINISH.vinyl)),
	];
}
