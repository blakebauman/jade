import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from "three";

/**
 * How Roxy's shapes are modelled: a surface is a function from (u, v) to a point, and everything here is a way of
 * writing one. `tube` runs along a path (locks of hair, drawstrings, laces, piping), `pad` lies on another surface (a
 * pocket, a collar, a toe cap), `ring` goes round one (a cuff, a hem), and `sole` follows an outline. Normals come
 * from the shape itself, and texture coordinates run round (u) and along (v), so knit, denim and hair run the way
 * they would on the real thing.
 */

export type P3 = [number, number, number];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
	const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
export const bump = (x: number, at: number, w: number) => Math.exp(-(((x - at) / w) ** 2));

const kept = new Map<string, BufferGeometry>();
/** Shapes are kept by name: the same cuff on both arms, or an outfit put back on, is built once. */
export function keep(key: string, make: () => BufferGeometry) {
	let g = kept.get(key);
	if (!g) {
		g = make();
		kept.set(key, g);
		// A long dressing-up session tries on a lot; the oldest are let go (they were never on the graphics chip).
		if (kept.size > 600) kept.delete(kept.keys().next().value!);
	}
	return g;
}

type GridOpts = {
	/** The left and right edges meet. */
	closed?: boolean;
	/** How far across each column is, and how far up each row, if they aren't even: more where it turns quickly. */
	us?: number[];
	vs?: number[];
	/** Turned inside out. */
	flip?: boolean;
	/** 0 (dark) to 1, a crease or an underside in its own shade. */
	shade?: (u: number, v: number) => number;
	weave?: (u: number, v: number) => [number, number];
	/** Where a print lies on it, if not evenly from edge to edge. */
	print?: (u: number, v: number) => [number, number];
};

/** A surface from (u, v), each 0 to 1. It faces the way u turned towards v does: u to the right and v up faces you. */
export function grid(nu: number, nv: number, at: (u: number, v: number) => P3, opts: GridOpts = {}) {
	const us = opts.us ?? Array.from({ length: nu + 1 }, (_, i) => i / nu);
	const vs = opts.vs ?? Array.from({ length: nv + 1 }, (_, i) => i / nv);
	const w = us.length;
	const h = vs.length;
	const pos = new Float32Array(w * h * 3);
	const uv = new Float32Array(w * h * 2);
	const shade = opts.shade && new Float32Array(w * h);
	const weave = opts.weave && new Float32Array(w * h * 2);
	for (let j = 0; j < h; j++)
		for (let i = 0; i < w; i++) {
			const k = j * w + i;
			pos.set(at(us[i]!, vs[j]!), k * 3);
			uv[k * 2] = us[i]!;
			uv[k * 2 + 1] = vs[j]!;
			if (opts.print) uv.set(opts.print(us[i]!, vs[j]!), k * 2);
			if (shade) shade[k] = opts.shade!(us[i]!, vs[j]!);
			if (weave) weave.set(opts.weave!(us[i]!, vs[j]!), k * 2);
		}
	const index: number[] = [];
	for (let j = 0; j < h - 1; j++)
		for (let i = 0; i < w - 1; i++) {
			const a = j * w + i;
			const [b, c, d] = [a + 1, a + w + 1, a + w];
			if (opts.flip) index.push(a, c, b, a, d, c);
			else index.push(a, b, c, a, c, d);
		}
	const g = new BufferGeometry();
	g.setIndex(index);
	g.setAttribute("position", new BufferAttribute(pos, 3));
	g.setAttribute("uv", new BufferAttribute(uv, 2));
	if (shade) g.setAttribute("shade", new BufferAttribute(shade, 1));
	if (weave) g.setAttribute("weave", new BufferAttribute(weave, 2));
	g.computeVertexNormals();
	const n = g.attributes.normal!.array as Float32Array;
	const share = (ks: number[]) => {
		const s = [0, 0, 0];
		for (const k of ks) for (let c = 0; c < 3; c++) s[c]! += n[k * 3 + c]!;
		const l = Math.hypot(...s) || 1;
		for (const k of ks) for (let c = 0; c < 3; c++) n[k * 3 + c] = s[c]! / l;
	};
	if (opts.closed) for (let j = 0; j < h; j++) share([j * w, j * w + w - 1]);
	// A row that comes to a point has one normal.
	for (const j of [0, h - 1]) {
		const far = Math.floor(w / 2);
		if (Math.hypot(...[0, 1, 2].map((c) => pos[(j * w + far) * 3 + c]! - pos[j * w * 3 + c]!)) < 1e-4)
			share(Array.from({ length: w }, (_, i) => j * w + i));
	}
	return g;
}

type TubeOpts = {
	/** Half its width at t (0 to 1 along it). */
	r: number | ((t: number) => number);
	/** Half its thickness, along `up`; round if left out. */
	h?: number | ((t: number) => number);
	/** Which way its flat side faces, at each point. */
	up?: (t: number, p: Vector3) => Vector3;
	sides?: number;
	steps?: number;
	/** Grooves down its length: how many and how deep (0 to 1). */
	grooves?: [number, number];
	/** Turns it makes along its length. */
	twist?: number;
	closed?: boolean;
};
/** A tube along a smooth path through `path`. Let `r` run to nothing at an end to close it. */
export function tube(path: P3[], o: TubeOpts) {
	const curve = new CatmullRomCurve3(
		path.map((p) => new Vector3(...p)),
		o.closed ?? false,
		"centripetal",
	);
	const sides = o.sides ?? 10;
	const steps = o.steps ?? 16;
	const r = typeof o.r === "number" ? () => o.r as number : o.r;
	const h = o.h === undefined ? r : typeof o.h === "number" ? () => o.h as number : o.h;
	const frames = new Map<number, { c: Vector3; side: Vector3; up: Vector3 }>();
	let last: Vector3 | undefined;
	const frame = (t: number) => {
		let f = frames.get(t);
		if (!f) {
			const c = curve.getPoint(t);
			const along = curve.getTangent(t);
			const up = (o.up?.(t, c) ?? last ?? (Math.abs(along.y) > 0.9 ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0))).clone();
			up.addScaledVector(along, -up.dot(along)).normalize();
			last = up;
			f = { c, up, side: new Vector3().crossVectors(up, along) };
			frames.set(t, f);
		}
		return f;
	};
	return grid(
		sides,
		steps,
		(u, v) => {
			const { c, side, up } = frame(v);
			const a = u * Math.PI * 2 + (o.twist ?? 0) * v * Math.PI * 2;
			const g = o.grooves ? 1 - o.grooves[1] * (0.5 + 0.5 * Math.cos(u * Math.PI * 2 * o.grooves[0])) : 1;
			const x = Math.cos(a) * r(v) * g;
			const y = Math.sin(a) * h(v) * g;
			return [c.x + side.x * x + up.x * y, c.y + side.y * x + up.y * y, c.z + side.z * x + up.z * y];
		},
		{ closed: true },
	);
}

/** How locks of hair and tails narrow: full from the root, then to a soft point. */
export const taper =
	(r: number, root = 0.6, from = 0.35, tip = 0.04) =>
	(t: number) =>
		r *
		(t < 0.12 ? lerp(root, 1, Math.sin((t / 0.12) * (Math.PI / 2))) : 1) *
		(t > from ? 1 - (1 - tip) * ((t - from) / (1 - from)) ** 2.1 : 1);

/** A point on a surface and the way out from it. */
export type Surface = (s: number, t: number) => P3;

const EDGE = [0, 0.02, 0.09, 0.27, 0.5, 0.73, 0.91, 0.98, 1];
/**
 * A soft slab lying on a surface, with a rounded edge all round. `on` takes s and t from -1 to 1 (t up) and gives the
 * point on the surface under it; `thick` is how far the middle stands out. `round` pulls in the corners.
 */
export function pad(on: Surface, thick: number, o: { round?: number; puff?: number; sunk?: number } = {}) {
	const round = o.round ?? 0.18;
	const at = (u: number, v: number): P3 => {
		const s = u * 2 - 1;
		const t = v * 2 - 1;
		const sc = s * (1 - round * Math.abs(t) ** 8 * Math.abs(s) ** 2);
		const tc = t * (1 - round * Math.abs(s) ** 8 * Math.abs(t) ** 2);
		const e = 0.01;
		const p = on(sc, tc);
		const a = on(sc + e, tc);
		const a2 = on(sc - e, tc);
		const b = on(sc, tc + e);
		const b2 = on(sc, tc - e);
		const n = new Vector3(a[0] - a2[0], a[1] - a2[1], a[2] - a2[2])
			.cross(new Vector3(b[0] - b2[0], b[1] - b2[1], b[2] - b2[2]))
			.normalize();
		const wall = (x: number) => Math.min(1, Math.sqrt(Math.max(0, 1 - ((Math.abs(x) - 0.88) / 0.12) ** 2 * (Math.abs(x) > 0.88 ? 1 : 0))));
		const lift =
			-(o.sunk ?? 0.008) + (thick + (o.sunk ?? 0.008)) * Math.min(wall(s), wall(t)) * (1 + (o.puff ?? 0.25) * (1 - s * s) * (1 - t * t));
		return [p[0] + n.x * lift, p[1] + n.y * lift, p[2] + n.z * lift];
	};
	return grid(0, 0, at, { us: EDGE, vs: EDGE });
}

/** A line of stitching on a surface: a narrow strip a hair above it, `at` from 0 to 1 along the seam. */
export function stitches(at: (t: number) => { p: P3; n: P3 }, length: number, o: { w?: number; steps?: number; gap?: number } = {}) {
	const w = o.w ?? 0.009;
	const steps = o.steps ?? 20;
	const v0 = new Vector3();
	return grid(
		1,
		steps,
		(u, v) => {
			const { p, n } = at(v);
			const a = at(Math.max(0, v - 0.01)).p;
			const b = at(Math.min(1, v + 0.01)).p;
			const along = v0.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
			const side = new Vector3(...n).cross(along).normalize();
			const x = (1 - u * 2) * w;
			return [p[0] + side.x * x + n[0] * 0.003, p[1] + side.y * x + n[1] * 0.003, p[2] + side.z * x + n[2] * 0.003];
		},
		{ weave: (u, v) => [v * Math.round(length / (o.gap ?? 0.036)), u] },
	);
}

/** A round cord or piping that goes all the way round, through the points `at` gives for each angle. */
export const hoop = (at: (a: number) => P3, r: number, o: { n?: number; sides?: number; steps?: number } = {}) => {
	const n = o.n ?? 18;
	return tube(
		Array.from({ length: n }, (_, i) => at((i / n) * Math.PI * 2)),
		{ r, sides: o.sides ?? 6, steps: o.steps ?? 36, closed: true },
	);
};

/**
 * A raised shape on a surface (a star on a tee, a heart). `edge` runs round its outline from 0 to 1, anticlockwise;
 * `on` gives the surface at a point beside the middle.
 */
export const emblem = (edge: (u: number) => [number, number], on: (x: number, y: number) => { p: P3; n: P3 }, thick: number, sides = 40) =>
	grid(
		0,
		0,
		(u, v) => {
			const [x, y] = edge(u);
			const k = 1 - v;
			const { p, n } = on(x * k, y * k);
			const up = v < 0.04 ? -0.004 : v < 0.1 ? thick * 0.75 : thick;
			return [p[0] + n[0] * up, p[1] + n[1] * up, p[2] + n[2] * up];
		},
		{ closed: true, us: Array.from({ length: sides + 1 }, (_, i) => i / sides), vs: [0, 0.05, 0.13, 0.55, 1] },
	);
export const starEdge =
	(r: number, inner = 0.48, points = 5) =>
	(u: number): [number, number] => {
		const f = (u * points) % 1;
		const [a, b] = [Math.floor(u * points) / points, (Math.floor(u * points) + 0.5) / points].map((x) => x * Math.PI * 2 + Math.PI / 2) as [
			number,
			number,
		];
		const [tip, dip, k] = f < 0.5 ? [a, b, f * 2] : [a + (Math.PI * 2) / points, b, 2 - f * 2];
		return [lerp(Math.cos(tip) * r, Math.cos(dip) * r * inner, k), lerp(Math.sin(tip) * r, Math.sin(dip) * r * inner, k)];
	};
export const heartEdge =
	(r: number) =>
	(u: number): [number, number] => {
		const t = Math.PI * 2 * u;
		return [
			-r * Math.sin(t) ** 3,
			r * (0.8125 * Math.cos(t) - 0.3125 * Math.cos(2 * t) - 0.125 * Math.cos(3 * t) - 0.0625 * Math.cos(4 * t) + 0.12),
		];
	};
export const roundEdge =
	(rx: number, ry = rx) =>
	(u: number): [number, number] => [Math.cos(u * Math.PI * 2) * rx, Math.sin(u * Math.PI * 2) * ry];

/** Closed outlines seen from above, for soles: `heel` to `toe` in z, and how wide at the heel, waist and ball. */
export function outline(heel: number, toe: number, w: [number, number, number], lean = 0) {
	return (a: number): [number, number] => {
		// a: 0 at the toe, a quarter turn at +x.
		const c = Math.cos(a);
		const s = Math.sin(a);
		const mid = (heel + toe) / 2;
		const half = (toe - heel) / 2;
		const k = 1 / (Math.abs(c) ** 2.5 + Math.abs(s) ** 2.5) ** (1 / 2.5);
		const f = c * k;
		const width = f < 0 ? lerp(w[1], w[0], smooth(0, 0.7, -f)) : lerp(w[1], w[2], smooth(0, 0.55, f));
		return [s * k * width + lean * f, mid + f * half];
	};
}

/** Walls that follow an outline: each row is how far in from it and how high. The last row can close to a middle. */
export function wall(line: (a: number) => [number, number], rows: [number, number][], sides = 32, middle?: [number, number]) {
	const n = rows.length - 1 + (middle ? 1 : 0);
	return grid(
		sides,
		n,
		(u, v) => {
			// Round from the back, so it closes at the heel.
			const a = (u - 0.5) * Math.PI * 2;
			const [x, z] = line(a);
			const i = Math.round(v * n);
			if (middle && i === n) return [middle[0], rows[i - 1]![1], middle[1]];
			const [inset, y] = rows[i]!;
			const e = 0.02;
			const [ax, az] = line(a - e);
			const [bx, bz] = line(a + e);
			const l = Math.hypot(bx - ax, bz - az) || 1;
			return [x + ((bz - az) / l) * inset, y, z - ((bx - ax) / l) * inset];
		},
		{ closed: true },
	);
}
