import type { ReactNode } from "react";
import { Vector3 } from "three";
import { HEAD_R, HEAD_SCALE } from "./body.tsx";
import { bump, grid, keep, type P3, smooth, taper, tube } from "./sculpt.ts";
import { darker, G, type V3 } from "./shapes.tsx";

/**
 * Hair in 3D, in head coordinates (origin at the head's centre, facing +z). It's built the way it grows: a cap whose
 * strands run from a parting or to a tie (`combed`), its hairline cut to the style (`cut`), then thick locks laid over it
 * and hanging from it (`clump`, `fringe`, `Mane`), or coils, ropes and plaits for textured hair. Every style shares one
 * surface, so the light runs along the strands and rings the crown.
 *
 * A style has fixed hair and, for ponytails and pigtails, pieces that swing: each hangs from its own pivot so the
 * model can sway it as Roxy walks or turns.
 */

const R = HEAD_R;
const FRONT = Math.PI / 2;
const TAU = Math.PI * 2;

/** How a hairline runs: theta (0 at the crown) at u, from 0 to 1 round the head (0 her right ear, 0.25 the front). */
type Edge = (u: number) => number;
/**
 * A hairline, by where it is at the forehead, the temples, the ears and the nape. The nape is hair down to the neck
 * between the ears, so no style shows bare scalp from behind.
 */
const cut =
	(front: number, temple: number, ear: number, nape = 2.25): Edge =>
	(u) => {
		const d = Math.abs(Math.atan2(Math.sin((u - 0.25) * TAU), Math.cos((u - 0.25) * TAU)));
		const stops: [number, number][] = [
			[0, front],
			[0.62, front + 0.05],
			[1.12, temple],
			[1.55, ear],
			[1.95, (ear + nape) / 2 + 0.12],
			[2.35, nape],
			[Math.PI, nape],
		];
		const i = Math.max(
			1,
			stops.findIndex(([x]) => x >= d),
		);
		const [x0, y0] = stops[i - 1]!;
		const [x1, y1] = stops[i]!;
		return y0 + (y1 - y0) * smooth(x0, x1, d);
	};

// ── Combed hair ──

/** Heads are a little taller than round. */
const CROWN_UP = 0.045;
/** A point on the head at theta and phi, `r` heads out. */
const onSkull = (theta: number, phi: number, r: number): P3 => [
	-Math.cos(phi) * Math.sin(theta) * R * r,
	Math.cos(theta) * R * r + CROWN_UP * smooth(0.95, 0.1, Math.abs(theta)),
	Math.sin(phi) * Math.sin(theta) * R * r,
];

type Comb = {
	/** How many locks it's combed into. */
	locks?: number;
	/** How far the locks stand up from the head, and how thick the hair is over it. */
	deep?: number;
	thick?: number;
	/** Combed to a tie on each side, with a parting between them. */
	two?: boolean;
	/** Plaited flat to the head in rows. */
	rows?: boolean;
};
/**
 * Hair combed to one place, `to` (a direction from the head's middle): a cap whose locks all run there, thick at its
 * edge and turned under, so it sits on the head as hair does rather than as a shell. With `to` at a parting or the
 * crown, it's hair falling from it.
 */
function combed(key: string, to: P3, edge: Edge, o: Comb = {}) {
	const { locks = 15, deep = 0.05, thick = 0.035, two, rows } = o;
	return keep(`combed${key}`, () => {
		const l = Math.hypot(...to);
		const t: P3 = [to[0] / l, to[1] / l, to[2] / l];
		// Two directions across the tie. The first points at the nearest edge, where the seam in the strands is hidden.
		const flat = Math.abs(t[1]) > 0.98;
		const down: P3 = flat ? [0, 0, 1] : [t[0] * t[1], t[1] * t[1] - 1, t[2] * t[1]];
		const dl = Math.hypot(...down);
		const a: P3 = [-down[0] / dl, -down[1] / dl, -down[2] / dl];
		const b: P3 = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]];
		const around = (theta: number, phi: number) => {
			const p = onSkull(theta, phi, 1 / R);
			const x = two ? Math.abs(p[0]) : p[0];
			return {
				turn: Math.atan2(x * b[0] + p[1] * b[1] + p[2] * b[2], x * a[0] + p[1] * a[1] + p[2] * a[2]),
				far: Math.acos(Math.max(-1, Math.min(1, x * t[0] + p[1] * t[1] + p[2] * t[2]))),
				part: two ? Math.exp(-((p[0] / 0.05) ** 2)) : 0,
			};
		};
		const at = (u: number, v: number) => {
			const phi = u * TAU;
			// The last of it turns under the edge, back to the skin.
			const theta = Math.max(0.0001, edge(u) * Math.min(1, v / 0.9));
			const { turn, far, part } = around(theta, phi);
			const wide = Math.sin(far);
			// Uneven locks: every other one is broader and stands higher. Rows are even, and knotted along their length.
			const w = rows ? turn * (locks / 2) : turn * (locks / 2) + 0.5 * Math.sin(turn * 3 + 1);
			const lock = Math.abs(Math.sin(w)) ** (rows ? 0.8 : 0.55) * (rows ? 0.8 + 0.2 * Math.abs(Math.sin(far * 17)) : 1);
			const depth = deep * smooth(0.08, 0.5, wide);
			const under = v > 0.9 ? 1 - Math.sqrt(Math.max(0, 1 - ((v - 0.9) / 0.1) ** 2)) : 0;
			const r =
				1.045 +
				thick * Math.sin(Math.PI * Math.min(1, v / 0.9)) ** 0.7 +
				depth * (1 - 0.6 * smooth(0.6, 0.9, v)) * (lock - 0.5) -
				0.02 * smooth(0.25, 0, far) -
				0.035 * part -
				0.06 * under;
			return {
				p: onSkull(theta + (rows ? 0 : 0.05) * smooth(0.3, 0.9, v) * (lock - 0.6), phi, r),
				turn,
				far,
				lock: lock * (1 - 0.6 * part),
			};
		};
		return grid(rows ? 120 : 88, 18, (u, v) => at(u, v).p, {
			closed: true,
			flip: true,
			vs: [...Array.from({ length: 15 }, (_, i) => (i / 14) * 0.9), 0.93, 0.965, 0.988, 1],
			shade: (u, v) => (rows ? 0.36 : 0.55) + (rows ? 0.64 : 0.45) * smooth(0, 0.7, at(u, v).lock) - 0.15 * smooth(0.93, 1, v),
			weave: (u, v) => {
				const { turn, far } = at(u, v);
				return [(turn / TAU) * 9, far * 0.9];
			},
		});
	});
}

/** A thick lock lying where `path` takes it, flat side to the head (its middle is the origin unless `mid` says). */
function clump(key: string, path: P3[], r: number, o: { flat?: number; root?: number; tip?: number; steps?: number; mid?: P3 } = {}) {
	return keep(`clump${key}`, () => {
		const w = taper(r, o.root ?? 0.04, 0.3, o.tip ?? 0.03);
		return tube(path, {
			r: w,
			h: (t) => w(t) * (o.flat ?? 0.5),
			up: (_, p) => p.clone().sub(new Vector3(...(o.mid ?? [0, 0, 0]))),
			sides: 10,
			steps: o.steps ?? 13,
			grooves: [4, 0.13],
		});
	});
}

/** A scrunchie: gathered cloth, puckered all round. Its hole is along z. */
const scrunchie = () =>
	keep("scrunchie", () =>
		grid(
			36,
			8,
			(u, v) => {
				const a = u * TAU;
				const b = v * TAU;
				const k = 0.046 * (1 + 0.24 * Math.sin(a * 12 + Math.sin(b) * 0.8));
				const ring = 0.088 + Math.cos(b) * k;
				return [Math.cos(a) * ring, Math.sin(a) * ring, Math.sin(b) * k * 1.1];
			},
			{ closed: true },
		),
	);

/** Where the ponytail is tied: high on one side, a little behind. */
const TIE: P3 = [0.6, 0.68, -0.36];
/** How much of the drop to the nape an edge takes at u: all of it across the back, easing off before the ears. */
const napeAt = (u: number) => {
	const d = Math.abs(u - 0.75);
	return d < 0.1 ? 1 : d > 0.21 ? 0 : 0.5 + 0.5 * Math.cos((Math.PI * (d - 0.1)) / 0.11);
};
/** Its hairline: swept up over the forehead from one ear to the tie's side, and down to the nape behind. */
const sweptBack: Edge = (u) => {
	const phi = u * TAU;
	const front = Math.exp(-(((phi - FRONT - 0.12) / 0.78) ** 2));
	const side = phi < FRONT ? Math.exp(-(((phi - 0.42) / 0.5) ** 2)) : 0;
	return 1.48 - 0.58 * front + 0.05 * side + 0.72 * napeAt(u);
};

function Ponytail({ c }: { c: string }) {
	const out = 1.075;
	const t: P3 = [TIE[0] * R * out, TIE[1] * R * out, TIE[2] * R * out];
	// The fringe: broad locks from the parting, swept across the forehead and tucked back at the temple.
	const fringe: [string, [number, number][], number][] = [
		[
			"f1",
			[
				[0.5, 2.5],
				[0.62, 1.85],
				[0.86, 1.2],
				[1.12, 0.72],
				[1.4, 0.42],
			],
			0.105,
		],
		[
			"f2",
			[
				[0.4, 2.35],
				[0.52, 1.6],
				[0.78, 0.98],
				[1.1, 0.5],
				[1.52, 0.24],
			],
			0.12,
		],
	];
	return (
		<>
			<G g={combed("ponytail", TIE, sweptBack)} c={c} of="hair" />
			{fringe.map(([k, path, r], i) => (
				<G
					key={k}
					g={clump(
						`pony${k}`,
						path.map(([theta, phi], j) => onSkull(theta, phi, 1.075 + (j === 0 ? -0.05 : 0.012 * (i % 2)))),
						r,
						{ flat: 0.42 },
					)}
					c={i === 1 ? darker(c, 0.05) : c}
					of="hair"
				/>
			))}
			{/* Its edge, over the forehead: a rolled lock each side of the parting, running down to the ears. */}
			{[
				[1.95, 0.16],
				[1.72, 2.95],
			].map(([from, to]) => (
				<G
					key={to}
					g={clump(
						`pony-edge${to}`,
						Array.from({ length: 8 }, (_, i) => {
							const phi = from! + ((to! - from!) * i) / 7;
							return onSkull(sweptBack(phi / TAU) - 0.05, phi, 1.035);
						}),
						0.068,
						{ flat: 0.7, steps: 18 },
					)}
					c={c}
					of="hair"
				/>
			))}
			{/* Wisps in front of the ears. */}
			{[-1, 1].map((s) => (
				<G
					key={s}
					g={clump(
						`pony-wisp${s}`,
						[
							[s * 0.585, 0.12, 0.17],
							[s * 0.625, -0.04, 0.2],
							[s * 0.615, -0.2, 0.22],
							[s * 0.575, -0.31, 0.26],
						],
						0.042,
						{ flat: 0.6 },
					)}
					c={c}
					of="hair"
				/>
			))}
			<group position={t} rotation={[0.35, 0.95, 0]}>
				<G g={scrunchie()} c="#3cb6c9" of="satin" />
			</group>
		</>
	);
}

/** The tail itself, from the tie: it arcs up and out, then falls past her shoulder to her waist in a few thick locks. */
function PonyTail({ c }: { c: string }) {
	const main: P3[] = [
		[-0.03, -0.02, 0],
		[0.13, 0.075, -0.05],
		[0.29, -0.05, -0.08],
		[0.365, -0.36, -0.07],
		[0.36, -0.75, -0.02],
		[0.29, -1.1, 0.03],
		[0.2, -1.4, 0.04],
	];
	const strand = (k: string, dx: number, dz: number, r: number, end: number, curl: number) =>
		clump(
			`tail${k}`,
			main.map(([x, y, z], i): P3 => {
				const f = i / (main.length - 1);
				const spread = Math.min(1, f * 3.2) * (1 - f * 0.35);
				return [x + dx * spread + curl * f ** 3, y * (y < 0 ? end : 1), z + dz * spread];
			}),
			r,
			{ flat: 0.85, root: 0.42, tip: 0.02, steps: 22, mid: [0.1, -0.7, 0] },
		);
	return (
		<>
			<G g={strand("core", 0, 0, 0.145, 1, 0)} c={darker(c, 0.1)} of="hair" />
			<G g={strand("front", 0.02, 0.085, 0.1, 0.9, 0.05)} c={c} of="hair" />
			<G g={strand("out", 0.09, 0.02, 0.09, 0.8, 0.1)} c={darker(c, 0.04)} of="hair" />
			<G g={strand("in", -0.085, 0.02, 0.085, 0.84, -0.06)} c={darker(c, 0.06)} of="hair" />
			<G g={strand("back", 0.01, -0.09, 0.1, 0.92, 0.02)} c={darker(c, 0.08)} of="hair" />
		</>
	);
}

// ── Pieces ──

type Path = [theta: number, phi: number][];
/** Locks lying on the head: each a path from its root to its tip, and how thick it is. `tip` is how blunt they end. */
function Laid({ id, c, locks, tip = 0.03 }: { id: string; c: string; locks: [Path, number][]; tip?: number }) {
	return (
		<>
			{locks.map(([path, r], i) => (
				<G
					key={i}
					g={clump(
						`${id}${i}`,
						path.map(([theta, phi], j) => onSkull(theta, phi, 1.07 + (j === 0 ? -0.05 : 0.012 * (i % 2)))),
						r,
						{ flat: 0.42, tip },
					)}
					c={i % 2 ? darker(c, 0.05) : c}
					of="hair"
				/>
			))}
		</>
	);
}
/** A fringe parted in the middle (or at `at`), each side curving away over the temple. */
const parted = (id: string, c: string, at = 0) => (
	<Laid
		id={`parted${id}`}
		c={c}
		locks={[-1, 1].flatMap((s): [Path, number][] => {
			const p = FRONT + at;
			return [
				[
					[
						[0.3, p + s * 0.1],
						[0.62, p + s * 0.22],
						[0.92, p + s * 0.55],
						[1.2, p + s * 0.92],
						[1.5, p + s * (1.2 - s * at * 0.5)],
					],
					0.125,
				],
				[
					[
						[0.3, p + s * 0.3],
						[0.62, p + s * 0.6],
						[0.95, p + s * 0.95],
						[1.32, p + s * (1.25 - s * at * 0.5)],
						[1.72, p + s * (1.42 - s * at * 0.7)],
					],
					0.13,
				],
			];
		})}
	/>
);
/** A fringe swept across the forehead from a side parting. `s` is which way it's swept. */
const swept = (id: string, c: string, s: number, low = 0) => (
	<Laid
		id={`swept${id}`}
		c={c}
		locks={[
			[
				[
					[0.36, FRONT - s * 0.75],
					[0.62, FRONT - s * 0.5],
					[0.9, FRONT - s * 0.05],
					[1.12 + low, FRONT + s * 0.45],
					[1.36 + low, FRONT + s * 0.88],
				],
				0.115,
			],
			[
				[
					[0.3, FRONT - s * 0.6],
					[0.5, FRONT - s * 0.2],
					[0.78, FRONT + s * 0.3],
					[1.08 + low, FRONT + s * 0.78],
					[1.5 + low, FRONT + s * 1.14],
				],
				0.13,
			],
			[
				[
					[0.4, FRONT - s * 0.85],
					[0.66, FRONT - s * 0.9],
					[0.92, FRONT - s * 0.98],
					[1.18, FRONT - s * 1.1],
					[1.46, FRONT - s * 1.24],
				],
				0.1,
			],
		]}
	/>
);
/** A straight-cut fringe: locks side by side to just above the brows. */
const straight = (id: string, c: string) => (
	<Laid
		id={`straight${id}`}
		tip={0.55}
		c={c}
		locks={Array.from({ length: 9 }, (_, i): [Path, number] => {
			const x = (i - 4) / 4;
			const phi = FRONT + x * 0.92;
			return [
				[
					[0.25, FRONT + x * 1.1],
					[0.55, phi],
					[0.85, phi],
					[1.05 + 0.03 * Math.abs(x) + (i % 2) * 0.025, phi - x * 0.03],
				],
				0.1,
			];
		})}
	/>
);

type Fall = { to: number; n?: number; r?: number; wave?: number; freq?: number; from?: number; dark?: number };
/** Long hair down the back: thick locks that follow the head round, then hang clear of the shoulders to `to` below its middle. */
function Mane({ id, c, to, n = 11, r = 0.15, wave = 0, freq = 9, from = 0.06, dark = 0.06 }: Fall & { id: string; c: string }) {
	return (
		<>
			{Array.from({ length: n }, (_, i) => {
				const f = i / (n - 1);
				const phi = Math.PI + from + f * (Math.PI - 2 * from);
				const x = -Math.cos(phi);
				const z = Math.sin(phi);
				// Longest in the middle, and no two ends level.
				const end = to * (1 - 0.1 * Math.abs(x) ** 2) + 0.05 * Math.sin(i * 2.3);
				const drop = 5 + (wave ? Math.round(end * 4) : 0);
				const path: P3[] = [onSkull(0.6, phi, 1.0), onSkull(1.05, phi, 1.08), onSkull(1.55, phi, 1.12)];
				for (let k = 1; k <= drop; k++) {
					const y = -0.1 - (k / drop) * (end - 0.1);
					const s = smooth(-0.15, -0.8, y);
					const sway = wave * Math.sin(-y * freq + i * 0.5) * smooth(-0.1, -0.6, y);
					path.push([x * (0.66 - 0.08 * s) + sway, y, Math.min(z * 0.64, -0.5 * s - 0.05) - 0.02 * (i % 2) + sway * 0.4]);
				}
				return (
					<G
						key={i}
						g={clump(`mane${id}${i}`, path, r * (1 + 0.12 * Math.sin(i * 1.7)), {
							flat: 0.5,
							steps: wave ? 26 : 16,
							mid: [0, -0.6, 0.2],
							root: 0.4,
						})}
						c={darker(c, dark + (i % 2) * 0.05)}
						of="hair"
					/>
				);
			})}
		</>
	);
}
/** A lock in front of a shoulder, down to `to`. */
function FrontLock({
	id,
	c,
	s,
	to,
	r = 0.115,
	wave = 0,
	curl = 0,
}: {
	id: string;
	c: string;
	s: number;
	to: number;
	r?: number;
	wave?: number;
	curl?: number;
}) {
	const n = 9;
	const path = Array.from({ length: n }, (_, i): P3 => {
		const y = 0.32 - (i / (n - 1)) * (0.32 + to);
		const low = smooth(-0.3, -0.75, y);
		const sway = wave * Math.sin(-y * 9) * smooth(0, -0.4, y);
		const out = 0.585 + 0.075 * bump(y, -0.05, 0.3);
		return [s * (out - 0.13 * low + sway + curl * smooth(-to + 0.35, -to, y)), y, 0.2 + 0.22 * low + sway * 0.4];
	});
	return (
		<>
			<G
				g={clump(`front${id}${s}`, path, r, { flat: 0.62, steps: wave || curl ? 24 : 16, root: 0.3, mid: [0, -0.4, -0.2] })}
				c={c}
				of="hair"
			/>
			<G
				g={clump(
					`front2${id}${s}`,
					path.map(([x, y, z], i): P3 => [x + s * 0.055 * (i / n), y > 0 ? y : y * 0.84, z - 0.12]),
					r * 0.95,
					{ flat: 0.62, steps: wave || curl ? 22 : 14, root: 0.3, mid: [0, -0.4, -0.2] },
				)}
				c={darker(c, 0.06)}
				of="hair"
			/>
		</>
	);
}

/** Whether a point (head coordinates) is over the face: in front, between the cheeks, below the hairline. */
export const overFace = (p: V3) => p[2] > R * 0.2 && Math.abs(p[0]) < R * 0.75 && p[1] < R * 0.62;

/**
 * Where the balls of a cloud of curls or coils go. Any that would land over the face go up onto the crown instead,
 * so the curls frame the face rather than cover it.
 */
export function cloudPoints(n: number, rx: number, ry: number, cy: number, rz = rx): V3[] {
	return Array.from({ length: n }, (_, i) => {
		const a = (i / n) * Math.PI * 2;
		const t = ((i * 7) % n) / n;
		const p: V3 = [Math.cos(a) * rx, cy + Math.sin(a * 2) * ry * 0.3 + (t - 0.5) * ry, Math.sin(a) * rz - 0.1];
		return overFace(p) ? [p[0] * 0.8, R * 0.72 + t * 0.12, R * 0.38] : p;
	});
}
/** The curl clouds each style is built from: [count, rx, ry, cy, ball radius, rz]. */
export const CLOUDS: Record<string, [number, number, number, number, number, number][]> = {
	"hair-curly": [
		[38, R * 1.0, 0.8, 0.0, 0.135, R * 0.94],
		[14, R * 0.74, 0.2, 0.5, 0.125, R * 0.72],
	],
};
/** A curl wound round on itself: a ball with a spiral groove from end to end. */
const curl = () =>
	keep("curl", () =>
		grid(
			10,
			10,
			(u, v) => {
				const b = (v - 0.5) * Math.PI;
				const k = Math.cos(b) * (0.76 + 0.26 * Math.abs(Math.sin(v * Math.PI * 3.5 + u * Math.PI)));
				return [Math.sin(u * TAU) * k, Math.sin(b) * 1.05, Math.cos(u * TAU) * k];
			},
			{
				closed: true,
				shade: (u, v) => 0.5 + 0.5 * Math.abs(Math.sin(v * Math.PI * 3.5 + u * Math.PI)) ** 0.7,
				weave: (u, v) => [v * 2.5 + u * 0.7, u * 1.2],
			},
		),
	);
const clouds = (style: string, c: string) =>
	CLOUDS[style]!.map(([n, rx, ry, cy, br, rz], k) =>
		cloudPoints(n, rx, ry, cy, rz).map((p, i) => (
			<G
				key={`${k}-${i}`}
				g={curl()}
				s={br * (0.88 + 0.12 * ((i * 5) % 3))}
				p={p}
				r={[0.5 * Math.sin(i * 2.1), i * 1.3, 0.7 * Math.cos(i * 1.7)]}
				c={darker(c, (i % 3) * 0.05)}
				of="hair"
			/>
		)),
	);

/** A ringlet: a corkscrew of hair hanging from `p`. */
function Ringlet({ id, p, len, c, r = 0.05, wide = 0.055 }: { id: string; p: P3; len: number; c: string; r?: number; wide?: number }) {
	const turns = len / 0.17;
	const path = Array.from({ length: Math.ceil(turns * 5) + 1 }, (_, i, all = Math.ceil(turns * 5)): P3 => {
		const t = i / all;
		const a = t * turns * TAU;
		const k = wide * (1 - 0.45 * t);
		return [Math.sin(a) * k, -t * len, Math.cos(a) * k];
	});
	return (
		<group position={p}>
			<G
				g={keep(`ringlet${id}`, () => tube(path, { r: taper(r, 0.5, 0.6, 0.15), sides: 6, steps: Math.ceil(turns * 8) }))}
				c={c}
				of="hair"
			/>
		</group>
	);
}

/** A round puff of coils: bumpy all over, big or small. */
export const puff = (key: string) =>
	keep(`puff${key}`, () =>
		grid(
			34,
			22,
			(u, v) => {
				const a = u * TAU;
				const b = (v - 0.5) * Math.PI;
				const [x, y, z] = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
				const k = 1 + lumps(x, y, z, 7);
				return [x * k, y * k, z * k];
			},
			{ closed: true },
		),
	);
/** Soft lumps all over a ball of coils. */
const lumps = (x: number, y: number, z: number, f: number) =>
	0.032 * Math.sin(x * f * 1.7 + 1 + z * 3) * Math.sin(y * f * 1.9 + x * 2) +
	0.022 * Math.sin(z * f * 2.3 + y * 4) * Math.sin(x * f * 2.1 - z * 2);

/** A big round shape of coils, thick all over and thinning to nothing at the hairline. */
export function afro() {
	const edge = cut(0.92, 1.3, 1.95, 2.45);
	return keep("afro", () =>
		grid(
			84,
			34,
			(u, v) => {
				const phi = u * TAU;
				const theta = Math.max(0.0001, edge(u) * v ** 0.92);
				const n: P3 = [-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta)];
				const thick = (0.42 - 0.13 * Math.max(0, n[2]) ** 2) * Math.sqrt(Math.max(0, 1 - v ** 7));
				const k = R * (1.02 + thick * (1 + 3 * lumps(...n, 11)));
				// Round rather than head-shaped: it fills out below the ears too.
				return [n[0] * k * 1.04, n[1] * k + 0.04 * Math.sin(v * Math.PI), n[2] * k];
			},
			{ closed: true, flip: true, shade: (_, v) => 1 - 0.45 * smooth(0.85, 1, v) },
		),
	);
}

/** Hair wound into a bun: coiled round and round, sitting on a wrap of itself. Its foot is the origin; up is +y. */
export const coil = () =>
	keep("bun", () =>
		grid(
			40,
			16,
			(u, v) => {
				const b = (v - 0.5) * Math.PI;
				const coil = Math.abs(Math.sin(u * Math.PI * 3 + v * 7.5)) ** 0.6;
				const k = Math.cos(b) ** 0.85 * (0.93 + 0.1 * coil);
				return [Math.sin(u * TAU) * k, 0.72 + Math.sin(b) * 0.78 * (0.97 + 0.05 * coil), Math.cos(u * TAU) * k];
			},
			{
				closed: true,
				shade: (u, v) => 0.52 + 0.48 * smooth(0, 0.7, Math.abs(Math.sin(u * Math.PI * 3 + v * 7.5)) ** 0.6),
				weave: (u, v) => [v * 3 + u * 1.2, u * 1.6 - v * 0.4],
			},
		),
	);
function Bun({ at, r, c, tie }: { at: P3; r: number; c: string; tie?: string }) {
	const l = Math.hypot(...at);
	return (
		<group position={at} rotation={[Math.asin(at[2] / l), 0, -Math.asin(at[0] / l)]}>
			<G g={coil()} s={r} c={c} of="hair" />
			<group rotation={[Math.PI / 2, 0, 0]} position={[0, r * 0.08, 0]} scale={r * 6.4}>
				<G
					g={
						tie
							? scrunchie()
							: keep("bun-wrap", () =>
									tube(
										Array.from({ length: 12 }, (_, i): P3 => [Math.sin((i / 12) * TAU) * 0.1, Math.cos((i / 12) * TAU) * 0.1, 0]),
										{ r: 0.036, sides: 8, steps: 24, closed: true, grooves: [4, 0.15] },
									),
								)
					}
					c={tie ?? darker(c, 0.1)}
					of={tie ? "satin" : "hair"}
				/>
			</group>
		</group>
	);
}
/** Fine wisps in front of the ears, where hair's pulled back. */
const wisps = (c: string) =>
	[-1, 1].map((s) => (
		<G
			key={s}
			g={clump(
				`wisp${s}`,
				[
					[s * 0.5, 0.33, 0.24],
					[s * 0.575, 0.16, 0.24],
					[s * 0.605, 0.0, 0.25],
					[s * 0.6, -0.15, 0.26],
					[s * 0.565, -0.26, 0.3],
				],
				0.036,
				{ flat: 0.6 },
			)}
			c={c}
			of="hair"
		/>
	));

/** Where hanging ropes and plaits start, round the back of the head from ear to ear, with `front` more each side of the face. */
function hanging(n: number, front: number): { p: P3; q: P3; s: number }[] {
	const back = Array.from({ length: n }, (_, i) => {
		const phi = Math.PI + 0.02 + (i / (n - 1)) * (Math.PI - 0.04);
		const x = -Math.cos(phi);
		const z = Math.sin(phi);
		return { p: onSkull(1.3, phi, 1.03), q: [x * 0.6, -0.8, Math.min(z * 0.6, -0.42)] as P3, s: x };
	});
	const sides = [-1, 1].flatMap((s) =>
		Array.from({ length: front }, (_, i) => ({
			p: onSkull(1.1 + 0.1 * i, FRONT + s * (1.0 + i * 0.28), 1.03),
			q: [s * (0.44 + 0.1 * i), -0.8, 0.4 - 0.12 * i] as P3,
			s,
		})),
	);
	return [...back, ...sides];
}
/** A rope or a plait from the head (`p`), past `q`, down to `to`. */
function strandPath(p: P3, q: P3, to: number): P3[] {
	const bulge = Math.hypot(p[0], p[2]) || 1;
	return [
		p,
		[(p[0] / bulge) * R * 1.09, -0.12, (p[2] / bulge) * R * 1.09],
		[((p[0] / bulge) * R * 1.02 + q[0]) / 2, -0.45, ((p[2] / bulge) * R * 1.02 + q[2]) / 2],
		q,
		[q[0], -to, q[2]],
	];
}
const Loc = ({ i, p, q, to, c }: { i: number; p: P3; q: P3; to: number; c: string }) => (
	<G
		g={keep(`loc${i}${to}`, () =>
			tube(strandPath(p, q, to), {
				r: (t) =>
					0.05 *
					(1 + 0.1 * Math.sin(t * 46 + i) + 0.07 * Math.sin(t * 29 + i * 2)) *
					Math.sqrt(Math.max(0.12, 1 - Math.max(0, (t - 0.96) / 0.04) ** 2)),
				sides: 7,
				steps: 24,
			}),
		)}
		c={c}
		of="coils"
	/>
);
/** A plait: strands crossing over from side to side all the way down, with a bead at its end. */
function Plait({ i, p, q, to, c, r = 0.045, bead }: { i: number; p: P3; q: P3; to: number; c: string; r?: number; bead: string }) {
	const n = Math.round((to + 0.3) / 0.11);
	return (
		<>
			<G
				g={keep(`plait${i}${to}${r}`, () =>
					tube(
						Array.from({ length: n * 2 + 1 }, (_, k): P3 => {
							const path = strandPath(p, q, to);
							const f = (k / (n * 2)) * (path.length - 1);
							const j = Math.min(path.length - 2, Math.floor(f));
							const [a, b] = [path[j]!, path[j + 1]!];
							const side = (k % 2 ? 1 : -1) * r * 0.3;
							// Side to side across the way it faces.
							const l = Math.hypot(q[0], q[2]) || 1;
							return [
								a[0] + (b[0] - a[0]) * (f - j) + (q[2] / l) * side,
								a[1] + (b[1] - a[1]) * (f - j),
								a[2] + (b[2] - a[2]) * (f - j) - (q[0] / l) * side,
							];
						}),
						{ r: (t) => r * (0.78 + 0.42 * Math.abs(Math.sin(t * n * Math.PI))), sides: 5, steps: n * 3 },
					),
				)}
				c={c}
				of="hair"
			/>
			<G
				g={keep("bead", () =>
					grid(
						10,
						6,
						(u, v) => [
							Math.sin(u * TAU) * Math.cos((v - 0.5) * 3.1) ** 0.6,
							(v - 0.5) * 1.8,
							Math.cos(u * TAU) * Math.cos((v - 0.5) * 3.1) ** 0.6,
						],
						{ closed: true },
					),
				)}
				s={r * 1.05}
				p={[q[0], -to - r * 0.7, q[2]]}
				c={bead}
				of="plastic"
			/>
		</>
	);
}

/** Hair clipped close to the head: a soft nap with a sharp hairline. */
const clipped = (key: string, c: string, edge: Edge, thick = 0.022) => (
	<G
		g={keep(`clipped${key}`, () =>
			grid(
				60,
				14,
				(u, v) => {
					const theta = Math.max(0.0001, edge(u) * Math.min(1, v / 0.93));
					return onSkull(theta, u * TAU, v > 0.93 ? 1.0 + (0.012 + thick) * Math.sqrt(1 - ((v - 0.93) / 0.07) ** 2) : 1.012 + thick);
				},
				{ closed: true, flip: true, vs: [...Array.from({ length: 11 }, (_, i) => (i / 10) * 0.93), 0.965, 0.988, 1] },
			),
		)}
		c={c}
		of="nap"
	/>
);

const PINK = "#e85d75";
const CROWN: P3 = [0.12, 1, 0.02];
const TOP: P3 = [0, 1, -0.16];
type Style = { fixed: (c: string) => ReactNode; swing?: (c: string) => { at: V3; node: ReactNode }[] };

const STYLES: Record<string, Style> = {
	"hair-buzz": { fixed: (c) => clipped("buzz", c, cut(0.86, 1.12, 1.36, 2.2)) },
	"hair-pixie": {
		fixed: (c) => (
			<>
				<G g={combed("pixie", [-0.35, 1, 0.1], cut(0.86, 1.2, 1.5, 2.3), { deep: 0.07, locks: 17 })} c={c} of="hair" />
				{swept("pixie", c, 1)}
				{/* Choppy ends over the ears and at the nape. */}
				<Laid
					id="pixie-ends"
					c={darker(c, 0.05)}
					locks={Array.from({ length: 11 }, (_, i): [Path, number] => {
						const phi = Math.PI - 0.05 + (i / 10) * (Math.PI + 0.1);
						const low = 1.72 + 0.62 * Math.sin((i / 10) * Math.PI) ** 0.7 + (i % 2) * 0.07;
						return [
							[
								[low - 0.85, phi - 0.05],
								[low - 0.45, phi],
								[low, phi + 0.07],
							],
							0.12,
						];
					})}
				/>
			</>
		),
	},
	"hair-bob": {
		fixed: (c) => (
			<>
				<G g={combed("bob", TOP, cut(0.84, 1.35, 1.9, 2.3))} c={c} of="hair" />
				{straight("bob", c)}
				{/* Down to the jaw all round, turned under at the ends. */}
				{Array.from({ length: 17 }, (_, i) => {
					const phi = Math.PI - 0.62 + (i / 16) * (Math.PI + 1.24);
					const x = -Math.cos(phi);
					const z = Math.sin(phi);
					const k = 0.69;
					return (
						<G
							key={i}
							g={clump(
								`bob${i}`,
								[
									onSkull(0.7, phi, 1.0),
									onSkull(1.1, phi, 1.09),
									[x * k, 0, z * k],
									[x * (k + 0.015), -0.28, z * (k + 0.015)],
									[x * 0.655, -0.47, z * 0.655],
									[x * 0.56, -0.555, z * 0.56],
								],
								0.125,
								{
									flat: 0.5,
									root: 0.4,
									tip: 0.3,
									steps: 14,
									mid: [0, -0.2, 0],
								},
							)}
							c={darker(c, (i % 2) * 0.05)}
							of="hair"
						/>
					);
				})}
			</>
		),
	},
	"hair-long": {
		fixed: (c) => (
			<>
				<G g={combed("long", TOP, cut(0.88, 1.3, 1.75))} c={c} of="hair" />
				{parted("long", c)}
				<Mane id="long" c={c} to={1.42} />
				{[-1, 1].map((s) => (
					<FrontLock key={s} id="long" c={c} s={s} to={1.05} />
				))}
			</>
		),
	},
	"hair-wavy": {
		fixed: (c) => (
			<>
				<G g={combed("wavy", TOP, cut(0.88, 1.3, 1.75), { deep: 0.06 })} c={c} of="hair" />
				{parted("wavy", c)}
				<Mane id="wavy" c={c} to={1.35} wave={0.06} n={10} r={0.17} />
				{[-1, 1].map((s) => (
					<FrontLock key={s} id="wavy" c={c} s={s} to={1.05} wave={0.06} r={0.125} />
				))}
			</>
		),
	},
	"hair-curly": {
		fixed: (c) => (
			<>
				<G g={combed("curly", CROWN, cut(0.86, 1.25, 1.7, 2.3), { deep: 0.08, locks: 21 })} c={darker(c, 0.08)} of="hair" />
				{clouds("hair-curly", c)}
				{/* Loose ringlets round the bottom of it, and one each side of the face. */}
				{Array.from({ length: 13 }, (_, i) => {
					const phi = Math.PI - 0.5 + (i / 12) * (Math.PI + 1);
					return (
						<Ringlet
							key={i}
							id={`c${i % 3}`}
							p={[-Math.cos(phi) * 0.64, -0.2 - 0.06 * (i % 2), Math.sin(phi) * 0.6 - 0.03]}
							len={0.42 + (i % 3) * 0.07}
							c={darker(c, (i % 3) * 0.04)}
						/>
					);
				})}
				{[-0.24, 0, 0.22].map((x, i) => (
					<Ringlet key={x} id="brow" p={[x, 0.5 - Math.abs(x) * 0.1, 0.44]} len={0.17} c={darker(c, i * 0.03)} r={0.045} wide={0.05} />
				))}
			</>
		),
	},
	"hair-coily": {
		fixed: (c) => (
			<>
				<G g={afro()} c={c} of="coils" />
			</>
		),
	},
	"hair-puffs": {
		fixed: (c) => (
			<>
				<G
					g={combed("puffs", [0.78, 0.8, -0.06], cut(0.84, 1.2, 1.42, 2.2), { two: true, deep: 0.035, thick: 0.02, locks: 19 })}
					c={c}
					of="hair"
				/>
				{[-1, 1].map((s) => (
					<group key={s}>
						<G g={puff("big")} s={0.36} p={[s * R * 0.88, R * 0.92, -0.05]} r={[0, s, s * 0.4]} c={c} of="coils" />
						<group position={[s * R * 0.74, R * 0.76, -0.05]} rotation={[Math.PI / 2, s * 0.78, 0]} scale={1.5}>
							<G g={scrunchie()} c={PINK} of="satin" />
						</group>
					</group>
				))}
			</>
		),
	},
	"hair-locs": {
		fixed: (c) => (
			<>
				<G g={combed("locs", TOP, cut(0.88, 1.25, 1.5, 2.25), { rows: true, locks: 22, deep: 0.05 })} c={c} of="hair" />
				{hanging(13, 2).map((h, i) => (
					<Loc key={i} i={i} p={h.p} q={h.q} to={1.12 + 0.09 * (i % 3)} c={darker(c, (i % 2) * 0.07)} />
				))}
				{hanging(10, 0).map((h, i) => (
					<Loc
						key={i}
						i={i + 40}
						p={[h.p[0] * 0.92, h.p[1], h.p[2] * 0.92]}
						q={[h.q[0] * 0.9, h.q[1], h.q[2] + 0.07]}
						to={1.05 + 0.09 * ((i + 1) % 3)}
						c={darker(c, 0.12)}
					/>
				))}
			</>
		),
	},
	"hair-braids": {
		fixed: (c) => (
			<>
				<G g={combed("braids", TOP, cut(0.88, 1.25, 1.5, 2.25), { rows: true, locks: 24, deep: 0.04 })} c={c} of="hair" />
				{hanging(13, 2).map((h, i) => (
					<Plait key={i} i={i} p={h.p} q={h.q} to={1.32 + 0.05 * (i % 3)} c={darker(c, (i % 2) * 0.07)} bead={PINK} />
				))}
			</>
		),
	},
	"hair-cornrows": {
		fixed: (c) => (
			<>
				<G
					g={combed("cornrows", [0, -0.42, -1], cut(0.86, 1.15, 1.32, 2.3), { rows: true, locks: 17, deep: 0.1, thick: 0.03 })}
					c={c}
					of="hair"
				/>
				{/* The rows run on into plaits, two in front of each shoulder and a few behind. */}
				{[-1, 1].flatMap((s) =>
					[0, 1].map((i) => (
						<Plait
							key={`${s}${i}`}
							i={60 + i + s * 3}
							p={onSkull(1.75 + 0.1 * i, FRONT + s * (1.92 + 0.2 * i), 1.0)}
							q={[s * (0.44 + 0.12 * i), -0.8, 0.36 - 0.14 * i]}
							to={1.0}
							c={darker(c, i * 0.07)}
							bead="#e8b93c"
						/>
					)),
				)}
				{[-0.24, 0, 0.24].map((x, i) => (
					<Plait
						key={x}
						i={70 + i}
						p={[x, -0.36, -0.46]}
						q={[x * 1.1, -0.8, -0.46]}
						to={1.0}
						c={darker(c, (i % 2) * 0.07)}
						bead="#e8b93c"
					/>
				))}
			</>
		),
	},
	"hair-pigtails": {
		fixed: (c) => (
			<>
				<G g={combed("pigtails", [1, 0.24, -0.1], cut(0.86, 1.25, 1.62, 2.25), { two: true, locks: 17 })} c={c} of="hair" />
				{parted("pigtails", c)}
				{[-1, 1].map((s) => (
					<group key={s} position={[s * R * 1.09, 0.15, -0.06]} rotation={[0, Math.PI / 2, 0]}>
						<G g={scrunchie()} c={PINK} of="satin" />
					</group>
				))}
			</>
		),
		swing: (c) =>
			[-1, 1].map((s) => ({
				at: [s * R * 1.1, 0.15, -0.06] as V3,
				node: (
					<>
						{(
							[
								[0, 0, 0.13, 1],
								[0.03, 0.08, 0.095, 0.9],
								[0.07, -0.05, 0.09, 0.82],
								[-0.04, -0.06, 0.09, 0.92],
							] as const
						).map(([dx, dz, r, end], i) => (
							<G
								key={i}
								g={clump(
									`pigtail${s}${i}`,
									(
										[
											[-0.03, 0, 0],
											[0.1, 0.03, 0],
											[0.21, -0.14, 0.01],
											[0.25, -0.42, 0.03],
											[0.22, -0.72, 0.05],
											[0.27, -0.94, 0.07],
										] as P3[]
									).map(([x, y, z], k): P3 => {
										const f = Math.min(1, k / 2.5);
										return [s * (x + dx * f), y < 0 ? y * end : y, z + dz * f];
									}),
									r,
									{ flat: 0.85, root: 0.42, tip: 0.02, steps: 18, mid: [s * 0.1, -0.5, 0] },
								)}
								c={darker(c, i * 0.03)}
								of="hair"
							/>
						))}
					</>
				),
			})),
	},
	"hair-ponytail": {
		fixed: (c) => <Ponytail c={c} />,
		swing: (c) => [{ at: [TIE[0] * R * 1.13, TIE[1] * R * 1.13, TIE[2] * R * 1.13], node: <PonyTail c={c} /> }],
	},
	"hair-bun": {
		fixed: (c) => (
			<>
				<G g={combed("bun", [0, 1, -0.12], cut(0.84, 1.18, 1.42, 2.25), { locks: 21, deep: 0.04 })} c={c} of="hair" />
				<Bun at={[0, R * 1.0, -0.08]} r={0.27} c={c} />
				{wisps(c)}
			</>
		),
	},
	"hair-spacebuns": {
		fixed: (c) => (
			<>
				<G
					g={combed("spacebuns", [0.62, 0.9, -0.05], cut(0.86, 1.22, 1.46, 2.25), { two: true, locks: 19, deep: 0.045 })}
					c={c}
					of="hair"
				/>
				{parted("spacebuns", c)}
				{[-1, 1].map((s) => (
					<Bun key={s} at={[s * R * 0.6, R * 0.84, -0.05]} r={0.21} c={c} tie={darker(c, 0.2)} />
				))}
			</>
		),
	},
	"hair-side": {
		fixed: (c) => (
			<>
				<G g={combed("side", [0.5, 1, 0.08], cut(0.86, 1.3, 1.75))} c={c} of="hair" />
				{swept("side", c, -1, 0.05)}
				<Mane id="side" c={c} to={1.3} />
				<FrontLock id="side" c={c} s={-1} to={1.15} r={0.135} />
			</>
		),
	},
	"hair-mohawk": {
		fixed: (c) => (
			<>
				{clipped("mohawk", darker(c, 0.3), cut(0.86, 1.12, 1.36, 2.2), 0.014)}
				{/* A crest of spikes from the forehead to the nape, tallest over the crown. */}
				{Array.from({ length: 9 }, (_, i) =>
					[-1, 0, 1].map((k) => {
						const f = i / 8;
						const theta = -0.78 + f * 2.7 + (k ? 0.12 : 0);
						const tall = 0.2 + 0.26 * Math.sin(Math.min(1, f * 1.5 + 0.18) * Math.PI) ** 0.7;
						// Round the middle of the head from front (negative) to back.
						const at = (th: number, r: number, x: number): P3 => [x, Math.cos(th) * r, -Math.sin(th) * r];
						return (
							<G
								key={`${i}${k}`}
								g={clump(
									`spike${i}${k}`,
									[
										at(theta, R * 0.99, k * 0.085),
										at(theta + 0.04, R * 1.05 + tall * 0.45, k * 0.07),
										at(theta + 0.2, R * 1.05 + tall, k * 0.018),
									],
									k ? 0.085 : 0.1,
									{
										flat: 0.8,
										root: 0.8,
										steps: 9,
										mid: at(theta, R, 0.4),
									},
								)}
								c={darker(c, k ? 0.07 : 0)}
								of="hair"
							/>
						);
					}),
				)}
			</>
		),
	},
	"hair-princess": {
		fixed: (c) => (
			<>
				<G g={combed("princess", [-0.2, 1, 0.02], cut(0.88, 1.3, 1.75), { deep: 0.06 })} c={c} of="hair" />
				{parted("princess", c, -0.18)}
				<Mane id="princess" c={c} to={2.0} n={12} r={0.17} wave={0.045} freq={6} />
				{[-1, 1].map((s) => (
					<FrontLock key={s} id="princess" c={c} s={s} to={1.45} r={0.13} wave={0.04} curl={0.12} />
				))}
			</>
		),
	},
};

export const HAIR_3D = new Set(Object.keys(STYLES));

/** The hair that stays put on the head. */
/** Hair clipped this close has to be as wide as the face; the rest is thick enough for any. */
const CLOSE = new Set(["hair-buzz", "hair-mohawk"]);

export function Hair3D({ item, c, face }: { item: string; c: string; face?: string | undefined }) {
	const style = STYLES[item];
	const wide = CLOSE.has(item) ? Math.max(1, HEAD_SCALE[face ?? ""]?.[0] ?? 1) : 1;
	return style ? (
		<group userData={{ soft: true }} scale={[wide, 1, 1]}>
			{style.fixed(c)}
		</group>
	) : null;
}

/** The pieces of a style that swing (a ponytail, pigtails), each with the point it hangs from. */
export const hairSwing = (item: string, c: string) => STYLES[item]?.swing?.(c) ?? [];
