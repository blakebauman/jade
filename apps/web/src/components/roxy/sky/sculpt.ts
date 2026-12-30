import { FINISH } from "@jade/gloss";
import {
	BoxGeometry,
	type BufferGeometry,
	CapsuleGeometry,
	CatmullRomCurve3,
	Color,
	ConeGeometry,
	CylinderGeometry,
	Euler,
	ExtrudeGeometry,
	Float32BufferAttribute,
	LatheGeometry,
	Matrix4,
	Quaternion,
	Shape,
	SphereGeometry,
	TorusGeometry,
	TubeGeometry,
	Vector2,
	Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Small toys sculpted in code and baked to one mesh each: every part is painted and finished per vertex, so a thing
 * with thirty parts is one draw call and its geometry is shared by every copy.
 */

export type V3 = [number, number, number];
/** Where a part goes: its middle, its turn and its stretch. */
export type Put = { p?: V3; r?: V3; s?: V3 | number };
/** `solid` is painted vinyl; `glass` is see-through; `glow` is lit from inside. */
export type Layer = "solid" | "glass" | "glow";
export type Piece = { g: BufferGeometry; layer: Layer };

const m = new Matrix4();
const q = new Quaternion();
const e = new Euler();

/** Paints a shape and puts it in place. */
export function part(g: BufferGeometry, colour: string, put: Put = {}, gloss: number = FINISH.vinyl, layer: Layer = "solid"): Piece {
	const geo = g.index ? g.toNonIndexed() : g.clone();
	g.dispose();
	for (const name of Object.keys(geo.attributes)) if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
	const s = put.s ?? 1;
	m.compose(
		new Vector3(...(put.p ?? [0, 0, 0])),
		q.setFromEuler(e.set(...(put.r ?? [0, 0, 0]))),
		typeof s === "number" ? new Vector3(s, s, s) : new Vector3(...s),
	);
	geo.applyMatrix4(m);
	const n = geo.attributes.position!.count;
	const c = new Color(colour);
	const paint = new Float32Array(n * 3);
	const finish = new Float32Array(n * 2);
	for (let i = 0; i < n; i++) {
		paint[i * 3] = c.r;
		paint[i * 3 + 1] = c.g;
		paint[i * 3 + 2] = c.b;
		finish[i * 2] = gloss;
	}
	geo.setAttribute("color", new Float32BufferAttribute(paint, 3));
	geo.setAttribute("finish", new Float32BufferAttribute(finish, 2));
	return { g: geo, layer };
}

/** Moves a whole group of pieces together. */
export function group(pieces: readonly Piece[], put: Put): Piece[] {
	const s = put.s ?? 1;
	m.compose(
		new Vector3(...(put.p ?? [0, 0, 0])),
		q.setFromEuler(e.set(...(put.r ?? [0, 0, 0]))),
		typeof s === "number" ? new Vector3(s, s, s) : new Vector3(...s),
	);
	for (const p of pieces) p.g.applyMatrix4(m);
	return [...pieces];
}

export type Baked = Partial<Record<Layer, BufferGeometry>>;
export function bake(pieces: readonly Piece[]): Baked {
	const out: Baked = {};
	for (const layer of ["solid", "glass", "glow"] as const) {
		const parts = pieces.filter((p) => p.layer === layer).map((p) => p.g);
		if (!parts.length) continue;
		const g = mergeGeometries(parts);
		for (const p of parts) p.dispose();
		g.computeBoundingSphere();
		g.computeBoundingBox();
		out[layer] = g;
	}
	return out;
}

// ── Shapes ──

export const ball = (r: number, seg = 18) => new SphereGeometry(r, seg, Math.round(seg * 0.7));
export const dome = (r: number, seg = 20) => new SphereGeometry(r, seg, 8, 0, Math.PI * 2, 0, Math.PI / 2);
export const cyl = (top: number, bottom: number, h: number, seg = 20) => new CylinderGeometry(top, bottom, h, seg);
export const cone = (r: number, h: number, seg = 18) => new ConeGeometry(r, h, seg);
export const ring = (r: number, tube: number, arc = Math.PI * 2, seg = 24) => new TorusGeometry(r, tube, 9, seg, arc);
export const pill = (r: number, len: number) => new CapsuleGeometry(r, len, 5, 12);
export const box = (w: number, h: number, d: number, r = 0.22) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * r);
export const slab = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
/** Turned on a lathe from its outline, bottom to top. */
export const turned = (outline: readonly [number, number][], seg = 22) =>
	new LatheGeometry(
		outline.map(([x, y]) => new Vector2(x, y)),
		seg,
	);
/** A tube through some points, thinner at the ends when `taper`. */
export function bend(points: readonly V3[], r: number, seg = 18, taper = false) {
	const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
	const g = new TubeGeometry(curve, seg, r, 9);
	if (taper) {
		const pos = g.attributes.position!;
		const mid = new Vector3();
		const v = new Vector3();
		for (let i = 0; i <= seg; i++) {
			const u = i / seg;
			curve.getPointAt(u, mid);
			const k = Math.min(1, Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, u))) * 1.6);
			for (let j = 0; j <= 9; j++) {
				const n = i * 10 + j;
				v.fromBufferAttribute(pos, n).sub(mid).multiplyScalar(k).add(mid);
				pos.setXYZ(n, v.x, v.y, v.z);
			}
		}
		g.computeVertexNormals();
	}
	return g;
}
/** A star, a heart or any outline, cut from a slab with soft edges. */
export function cut(shape: Shape, depth: number, bevel = 0.02) {
	const g = new ExtrudeGeometry(shape, {
		depth,
		bevelEnabled: true,
		bevelSize: bevel,
		bevelThickness: bevel,
		bevelSegments: 2,
		curveSegments: 10,
	});
	g.translate(0, 0, -depth / 2);
	return g;
}
export function star(points: number, r: number, inner: number) {
	const s = new Shape();
	for (let i = 0; i < points * 2; i++) {
		const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
		const k = i % 2 ? inner : r;
		if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k);
		else s.moveTo(Math.cos(a) * k, Math.sin(a) * k);
	}
	s.closePath();
	return s;
}
export function gearShape(teeth: number, r: number, inner: number) {
	const s = new Shape();
	const n = teeth * 4;
	for (let i = 0; i <= n; i++) {
		const a = (i / n) * Math.PI * 2;
		const k = i % 4 < 2 ? r : inner;
		if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k);
		else s.moveTo(Math.cos(a) * k, Math.sin(a) * k);
	}
	const hole = new Shape();
	hole.absarc(0, 0, inner * 0.4, 0, Math.PI * 2, true);
	s.holes.push(hole);
	return s;
}
/** `n` copies round a circle. */
export const round = (n: number, f: (a: number, i: number) => Piece | Piece[]) =>
	Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i)).flat();
