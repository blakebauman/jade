import { BufferAttribute, BufferGeometry, Color } from "three";

/** What a surface is, for the city shader: it draws windows and lights by this. */
export const PART = {
	solid: 0,
	/** Rows of windows, lit at night. */
	windows: 1,
	/** Always glowing: trims, signs, beacons. */
	glow: 2,
	/** Smooth glass with no rows. */
	glass: 3,
	/** Leaves: they sway a little. */
	leaf: 4,
	/** Turns round the hub (turbine blades). */
	spin: 5,
} as const;
type Part = (typeof PART)[keyof typeof PART];

/** The city's paints. Mint is homes, violet is shops, lime is works. */
export const PAINT = {
	pearl: 0xf2efe8,
	cream: 0xe8dfce,
	blush: 0xe9cfc6,
	mist: 0xc9d6dc,
	titanium: 0xb3a99b,
	graphite: 0x3d4450,
	slate: 0x5d6775,
	copper: 0x9c6a4c,
	teal: 0x2b7f86,
	deep: 0x24506b,
	plum: 0x4c3a78,
	mint: 0x57efbf,
	violet: 0xa98bff,
	pink: 0xff7fc4,
	lime: 0xcdf24e,
	white: 0xfff6e4,
	leaf: 0x5f9d58,
	moss: 0x47824e,
	fern: 0x86b85e,
	bark: 0x6d5444,
	paving: 0xc3c4c0,
	water: 0x3d9fb0,
} as const;
export type Paint = keyof typeof PAINT;

type Shape = readonly (readonly [number, number])[];
type Look = { paint: Paint; part?: Part; top?: Paint | null; topPart?: Part };
const color = new Color();

/** A rounded rectangle, or any regular shape, as corners going round. */
export function round(w: number, d: number, r: number, steps = 2): Shape {
	const pts: [number, number][] = [];
	const k = Math.min(r, w / 2, d / 2);
	for (const [cx, cz, a] of [
		[w / 2 - k, d / 2 - k, 0],
		[-w / 2 + k, d / 2 - k, 1],
		[-w / 2 + k, -d / 2 + k, 2],
		[w / 2 - k, -d / 2 + k, 3],
	] as const)
		for (let s = 0; s <= (k > 0 ? steps : 0); s++) {
			const t = ((a + (steps ? s / steps : 0.5)) * Math.PI) / 2;
			pts.push([cx + Math.cos(t) * k, cz + Math.sin(t) * k]);
		}
	return pts;
}
export const ring = (r: number, sides: number, turn = 0): Shape =>
	Array.from({ length: sides }, (_, i) => {
		const a = (i / sides) * Math.PI * 2 + turn;
		return [Math.cos(a) * r, Math.sin(a) * r] as const;
	});

/** Builds one mesh out of extruded shapes, with the colours and surfaces kept in its corners. */
export class Kit {
	private pos: number[] = [];
	private nor: number[] = [];
	private col: number[] = [];
	private part: number[] = [];
	private at: number[] = [];

	private tri(p: number[][], n: number[][], paint: Paint, part: Part, uv: number[][]) {
		color.setHex(PAINT[paint]);
		for (let i = 0; i < 3; i++) {
			this.pos.push(...p[i]!);
			this.nor.push(...n[i]!);
			this.col.push(color.r, color.g, color.b);
			this.part.push(part);
			this.at.push(...uv[i]!);
		}
	}

	/**
	 * Pulls a shape up from y0 to y1. `grow` scales the top, `twist` turns it, and `soft` rounds the light across its
	 * sides. The top takes its own paint, or none.
	 */
	rise(
		shape: Shape,
		x: number,
		z: number,
		y0: number,
		y1: number,
		look: Look,
		o: { grow?: number; twist?: number; soft?: boolean; lean?: [number, number]; bottom?: boolean } = {},
	) {
		const { grow = 1, twist = 0, soft = false, lean = [0, 0] } = o;
		const [c, s] = [Math.cos(twist) * grow, Math.sin(twist) * grow];
		const n = shape.length;
		const low = shape.map(([a, b]) => [x + a, y0, z + b]);
		const high = shape.map(([a, b]) => [x + a * c - b * s + lean[0], y1, z + a * s + b * c + lean[1]]);
		const part = look.part ?? PART.solid;
		const out = (i: number) => {
			const [ax, az] = shape[(i + n) % n]!;
			const [bx, bz] = shape[(i + 1) % n]!;
			const l = Math.hypot(bx - ax, bz - az) || 1;
			const slope = ((1 - grow) * Math.hypot(ax, az)) / Math.max(0.001, y1 - y0);
			return [(bz - az) / l, slope, -(bx - ax) / l];
		};
		const unit = (v: number[]) => {
			const l = Math.hypot(v[0]!, v[1]!, v[2]!) || 1;
			return v.map((k) => k / l);
		};
		let along = 0;
		for (let i = 0; i < n; i++) {
			const j = (i + 1) % n;
			const f = unit(out(i));
			const before = soft ? unit(f.map((v, k) => v + unit(out(i - 1))[k]!)) : f;
			const after = soft ? unit(f.map((v, k) => v + unit(out(j))[k]!)) : f;
			const w = Math.hypot(shape[j]![0] - shape[i]![0], shape[j]![1] - shape[i]![1]);
			const [u0, u1] = [along, along + w];
			along = u1;
			this.tri([low[i]!, high[i]!, high[j]!], [before, before, after], look.paint, part, [
				[u0, y0],
				[u0, y1],
				[u1, y1],
			]);
			this.tri([low[i]!, high[j]!, low[j]!], [before, after, after], look.paint, part, [
				[u0, y0],
				[u1, y1],
				[u1, y0],
			]);
		}
		if (look.top !== null && grow > 0) this.lid(high, look.top ?? look.paint, look.topPart ?? PART.solid, 1);
		if (o.bottom) this.lid(low, look.paint, PART.solid, -1);
		return this;
	}

	private lid(edge: number[][], paint: Paint, part: Part, up: 1 | -1) {
		const n = [0, up, 0];
		for (let i = 1; i < edge.length - 1; i++) {
			const [a, b, c] = up > 0 ? [edge[0]!, edge[i + 1]!, edge[i]!] : [edge[0]!, edge[i]!, edge[i + 1]!];
			this.tri(
				[a, b, c],
				[n, n, n],
				paint,
				part,
				[a, b, c].map((p) => [p[0]!, p[2]!]),
			);
		}
	}

	/** A box, for anything too small to need rounding. */
	box(w: number, h: number, d: number, x: number, y: number, z: number, look: Look) {
		return this.rise(round(w, d, 0, 0), x, z, y, y + h, look);
	}

	/** A thin ledge or band that sticks out of a wall. */
	band(shape: Shape, x: number, z: number, y: number, h: number, paint: Paint, part: Part = PART.solid, wide = 1.05) {
		return this.rise(
			shape.map(([a, b]) => [a * wide, b * wide] as const),
			x,
			z,
			y,
			y + h,
			{ paint, part },
			{ bottom: true },
		);
	}

	dome(r: number, x: number, z: number, y: number, look: Look, sides = 10, rows = 3, tall = 1) {
		for (let k = 0; k < rows; k++) {
			const [a, b] = [(k / rows) * (Math.PI / 2), ((k + 1) / rows) * (Math.PI / 2)];
			const [ra, rb] = [Math.cos(a) * r, Math.cos(b) * r];
			this.rise(
				ring(ra, sides),
				x,
				z,
				y + Math.sin(a) * r * tall,
				y + Math.sin(b) * r * tall,
				{ ...look, top: null },
				{ grow: Math.max(0, rb / ra), soft: true },
			);
		}
		return this;
	}

	/** A ball of leaves. */
	bush(r: number, x: number, z: number, y: number, paint: Paint = "leaf", sides = 6) {
		this.rise(ring(r * 0.62, sides, x * 9), x, z, y, y + r * 0.75, { paint, part: PART.leaf, top: null }, { grow: 1.6, soft: true });
		return this.rise(ring(r, sides, x * 9), x, z, y + r * 0.75, y + r * 1.7, { paint, part: PART.leaf }, { grow: 0.34, soft: true });
	}

	/** A round bar bent into a ring, lying flat. */
	hoop(r: number, thick: number, x: number, z: number, y: number, paint: Paint, part: Part = PART.glow, sides = 18) {
		const inner = ring(r - thick, sides);
		const outer = ring(r, sides);
		this.rise(outer, x, z, y, y + thick, { paint, part, top: null }, { soft: true });
		for (let i = 0; i < sides; i++) {
			const j = (i + 1) % sides;
			const p = (q: readonly [number, number]) => [x + q[0], y + thick, z + q[1]];
			const up = [0, 1, 0];
			const [a, b, c, d] = [p(outer[i]!), p(outer[j]!), p(inner[j]!), p(inner[i]!)];
			const uv = [
				[0, 0],
				[1, 0],
				[1, 1],
			];
			this.tri([a, c, b], [up, up, up], paint, part, uv);
			this.tri([a, d, c], [up, up, up], paint, part, uv);
		}
		return this;
	}

	/** A flat plate standing up, facing both ways: signs, panels, blades. `tilt` leans it back. */
	plate(w: number, h: number, x: number, y: number, z: number, paint: Paint, part: Part, o: { turn?: number; tilt?: number } = {}) {
		const { turn = 0, tilt = 0 } = o;
		const [ct, st] = [Math.cos(turn), Math.sin(turn)];
		const p = (a: number, b: number) => {
			const [ry, rz] = [b * Math.cos(tilt), -b * Math.sin(tilt)];
			return [x + a * ct + rz * st, y + ry, z - a * st + rz * ct];
		};
		const n = [Math.cos(tilt) * st, Math.sin(tilt), Math.cos(tilt) * ct];
		const back = n.map((v) => -v);
		const [a, b, c, d] = [p(-w / 2, 0), p(w / 2, 0), p(w / 2, h), p(-w / 2, h)];
		const uv = [
			[0, 0],
			[w, 0],
			[w, h],
			[0, h],
		];
		this.tri([a, b, c], [n, n, n], paint, part, [uv[0]!, uv[1]!, uv[2]!]);
		this.tri([a, c, d], [n, n, n], paint, part, [uv[0]!, uv[2]!, uv[3]!]);
		this.tri([a, c, b], [back, back, back], paint, part, [uv[0]!, uv[2]!, uv[1]!]);
		this.tri([a, d, c], [back, back, back], paint, part, [uv[0]!, uv[3]!, uv[2]!]);
		return this;
	}

	/** A thin shape standing up at depth z, its corners measured from (0, y): a turbine blade. It turns in the shader. */
	slab(shape: Shape, y: number, z: number, paint: Paint) {
		const p = shape.map(([a, b]) => [a, y + b, z]);
		for (const [front, order] of [
			[1, [0, 1, 2, 3]],
			[-1, [3, 2, 1, 0]],
		] as const) {
			const n = [0, 0, front];
			const [a, b, c, d] = order.map((i) => p[i]!) as [number[], number[], number[], number[]];
			const uv = [
				[0, 0],
				[0, 0],
				[0, 0],
			];
			this.tri([a, b, c], [n, n, n], paint, PART.spin, uv);
			this.tri([a, c, d], [n, n, n], paint, PART.spin, uv);
		}
		return this;
	}

	get triangles() {
		return this.part.length / 3;
	}

	build() {
		const g = new BufferGeometry();
		g.setAttribute("position", new BufferAttribute(new Float32Array(this.pos), 3));
		g.setAttribute("normal", new BufferAttribute(new Float32Array(this.nor), 3));
		g.setAttribute("color", new BufferAttribute(new Float32Array(this.col), 3));
		g.setAttribute("part", new BufferAttribute(new Float32Array(this.part), 1));
		g.setAttribute("wall", new BufferAttribute(new Float32Array(this.at), 2));
		g.computeBoundingSphere();
		return g;
	}
}
