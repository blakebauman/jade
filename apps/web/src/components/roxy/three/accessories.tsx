import type { ReactNode } from "react";
import { CatmullRomCurve3, Vector2, Vector3 } from "three";
import { type Dims3, dimsKey, HEAD_R, onBody, onFace, Y } from "./body.tsx";
import { Bow } from "./clothes.tsx";
import { coil, puff } from "./hair.tsx";
import type { Press } from "./part.tsx";
import { bump, emblem, grid, heartEdge, hoop, keep, type P3, pad, roundEdge, smooth, starEdge, stitches, taper, tube } from "./sculpt.ts";
import { Ball, darker, G, lighter, M, type V3 } from "./shapes.tsx";
import type { SurfaceName } from "./surface.ts";

/**
 * Hats, glasses and earrings sit on the head (head coordinates); necklaces and bags on the body. Hats are cut round the
 * head as clothes are round the body, each with an edge that turns under, and press the hair flat beneath them
 * (`hatPress`); what perches on top instead (a crown, a circlet) moves out to sit on big hair (`HAIR_OUT`).
 */

const R = HEAD_R;
const TAU = Math.PI * 2;
const FRONT = Math.PI / 2;
const GOLD = "#e8b93c";
const GREEN = "#3f8f4f";

// ── Shared pieces ──

/** A point round the head at theta and phi (0 her right ear, a quarter turn the front), `r` heads out. */
const over = (theta: number, phi: number, r: number): P3 => [
	-Math.cos(phi) * Math.sin(theta) * R * r,
	Math.cos(theta) * R * r + 0.045 * smooth(0.95, 0.1, theta),
	Math.sin(phi) * Math.sin(theta) * R * r,
];
/** How far round the back something is: 0 at the front, 1 behind. */
const behind = (phi: number) => 0.5 - 0.5 * Math.sin(phi);
const plane = (x: number, y: number): { p: P3; n: P3 } => ({ p: [x, y, 0], n: [0, 0, 1] });

/** A flat charm (a star, a heart), rounded on both faces. */
function Charm({
	edge,
	id,
	thick,
	c,
	of = "metal",
	p,
	r,
}: {
	edge: (u: number) => [number, number];
	id: string;
	thick: number;
	c: string;
	of?: SurfaceName;
	p?: V3;
	r?: V3;
}) {
	const g = keep(`charm${id}${thick}`, () => emblem(edge, plane, thick, 40));
	return (
		<group {...(p && { position: p })} {...(r && { rotation: r })}>
			<G g={g} c={c} of={of} />
			<G g={g} c={c} of={of} r={[0, Math.PI, 0]} />
		</group>
	);
}
/** A round bead. */
const Bead = ({ p, r, c, of = "plastic" }: { p: V3; r: number; c: string; of?: SurfaceName }) => <Ball r={r} p={p} c={c} of={of} />;

const pow = (x: number, e: number) => Math.sign(x) * Math.abs(x) ** e;
/** A soft-cornered box, narrower or wider at its top by `top`. */
const block = (key: string, w: number, h: number, d: number, o: { soft?: number; top?: number } = {}) =>
	keep(`block${key}`, () => {
		const e = o.soft ?? 0.3;
		return grid(
			32,
			14,
			(u, v) => {
				const a = u * TAU;
				const b = (v - 0.5) * Math.PI;
				const k = pow(Math.cos(b), e) * (1 + ((o.top ?? 1) - 1) * v);
				return [pow(Math.sin(a), e) * k * w, pow(Math.sin(b), e) * h, pow(Math.cos(a), e) * k * d];
			},
			{ closed: true },
		);
	});

/** A crescent moon, thick in the middle and running to its two points. */
const crescent = (r: number) =>
	keep(`crescent${r}`, () =>
		tube(
			Array.from({ length: 11 }, (_, i): P3 => {
				const a = 0.75 + (i / 10) * (TAU - 1.5);
				return [Math.cos(a) * r, Math.sin(a) * r, 0];
			}),
			{
				r: (t) => r * 0.34 * Math.sin(Math.PI * Math.min(0.995, Math.max(0.005, t))) ** 0.75,
				h: (t) => r * 0.2 * Math.sin(Math.PI * Math.min(0.995, Math.max(0.005, t))) ** 0.6,
				up: () => new Vector3(0, 0, 1),
				sides: 8,
				steps: 24,
			},
		),
	);

/** A leaf with a crease down its middle, pointing up from its stalk. */
const leaf = () =>
	keep("leaf", () =>
		grid(
			12,
			8,
			(u, v) => {
				const a = u * TAU;
				const w = 0.42 * Math.sin(Math.PI * v ** 0.8) ** 0.9;
				const x = Math.sin(a) * w;
				return [x, v, Math.cos(a) * 0.07 * Math.sin(Math.PI * v) + Math.abs(x) * 0.3 - 0.22 * (v - 0.4) ** 2];
			},
			{ closed: true, shade: (u) => 1 - 0.35 * bump(Math.abs(Math.sin(u * TAU)), 0, 0.25) },
		),
	);

/** A flower's petals in one piece, cupped, `n` of them; `ruffle` crimps their edges. Kept light: a garland has dozens. */
const petals = (n: number, ruffle = 0) =>
	keep(`petals${n}${ruffle}`, () =>
		grid(
			n * (ruffle ? 4 : 6),
			0,
			(u, v) => {
				const a = u * TAU;
				// Out over the front to the edge, then back in behind.
				const out = v < 0.7 ? v / 0.7 : (1 - v) / 0.3;
				const lobe = Math.abs(Math.cos((n / 2) * a)) ** 0.55;
				const full = ruffle ? 0.74 : 0.52;
				const r = out * (full + (1 - full) * lobe + ruffle * Math.cos(a * n * 2));
				const cup = 0.34 * r * r - 0.1 * bump(out, 0, 0.3) + 0.1 * (lobe - 0.5) * out;
				return [Math.cos(a) * r, Math.sin(a) * r, cup + (v < 0.7 ? 0.05 : -0.05) * Math.min(1, (1 - out) * 4)];
			},
			{ closed: true, vs: ruffle ? [0, 0.4, 0.7, 1] : [0, 0.25, 0.52, 0.7, 1], shade: (_, v) => 0.62 + 0.38 * smooth(0, 0.45, v) },
		),
	);
/** A flower facing outwards at `p`, from the middle of the head. */
function Flower({ p, c, r, kind = "open", spin = 0 }: { p: P3; c: string; r: number; kind?: "open" | "marigold"; spin?: number }) {
	const l = Math.hypot(...p);
	const turn: V3 = [-Math.asin(p[1] / l), Math.atan2(p[0], p[2]), 0];
	return (
		<group position={p} rotation={[turn[0], turn[1], 0, "YXZ"]}>
			<group rotation={[0, 0, spin]} scale={r}>
				{kind === "open" ? (
					<>
						<G g={petals(5)} c={c} of="petal" />
						<G g={petals(5)} c={lighter(c, 0.16)} of="petal" s={0.66} p={[0, 0, 0.1]} r={[0, 0, 0.63]} />
						<Ball r={0.2} c="#f2c94c" of="fleece" p={[0, 0, 0.16]} s={[1, 1, 0.75]} />
					</>
				) : (
					[1, 0.8, 0.58, 0.34].map((s, i) => (
						<G
							key={s}
							g={petals(9, 0.05)}
							c={i % 2 ? c : darker(c, 0.07)}
							of="petal"
							s={[s, s, 0.95]}
							p={[0, 0, i * 0.17]}
							r={[0, 0, i * 0.4]}
						/>
					))
				)}
			</group>
		</group>
	);
}

// ── Hats ──

/** Where a hat's edge is: theta at the front and the back. */
type Rim = [front: number, back: number];
const rimAt = ([f, b]: Rim, phi: number) => f + (b - f) * smooth(0, 1, behind(phi));

/** A hat over the head down to its rim, turned under at the edge. `form` shapes it: how much further out it is at a point. */
function shell(
	key: string,
	rim: Rim,
	r: number,
	form?: (theta: number, phi: number) => number,
	o: { shade?: (theta: number, phi: number) => number; nu?: number; nv?: number } = {},
) {
	return keep(`hat${key}`, () => {
		const nv = o.nv ?? 16;
		const at = (u: number, v: number) => [Math.max(0.0001, rimAt(rim, u * TAU) * Math.min(1, v / 0.94)), u * TAU] as const;
		return grid(
			o.nu ?? 56,
			nv,
			(u, v) => {
				const [theta, phi] = at(u, v);
				const out = r + (form?.(theta, phi) ?? 0);
				return over(theta, phi, v > 0.94 ? out + (1.03 - out) * ((v - 0.94) / 0.06) : out);
			},
			{
				closed: true,
				flip: true,
				vs: [...Array.from({ length: nv }, (_, i) => (i / (nv - 1)) * 0.94), 0.97, 1],
				...(o.shade && { shade: (u, v) => o.shade!(...at(u, v)) }),
			},
		);
	});
}
/** A thick band round a hat's edge, `h` deep (in theta) and `thick` out. */
const cuff = (key: string, rim: Rim, h: number, r: number, thick: number, lumpy = 0) =>
	keep(`cuff${key}`, () =>
		grid(
			64,
			9,
			(u, v) => {
				const phi = u * TAU;
				const a = v * Math.PI;
				const theta = rimAt(rim, phi) + 0.05 - h * 0.5 - Math.cos(a) * h * 0.5;
				const lump = lumpy * (Math.sin(phi * 13 + v * 5) + Math.sin(phi * 21 - v * 9));
				return over(theta, phi, r + thick * Math.sin(a) ** 0.55 + lump * Math.sin(a));
			},
			{ closed: true, flip: true },
		),
	);
/** Something laid round the head, at `theta(phi)`. */
const circlet = (key: string, theta: (phi: number) => number, r: number, w: number, h: number) =>
	keep(`circlet${key}`, () =>
		tube(
			Array.from({ length: 24 }, (_, i) => over(theta((i / 24) * TAU), (i / 24) * TAU, r)),
			{ r: w, h, up: (_, p) => p.clone(), sides: 8, steps: 60, closed: true },
		),
	);

/** A headband, over the top of the head from ear to ear. */
const headband = (w: number, thick: number) =>
	keep(`headband${w}`, () =>
		tube(
			Array.from({ length: 13 }, (_, i): P3 => {
				const a = 0.02 + (i / 12) * (Math.PI - 0.04);
				const y = Math.sin(a);
				return [Math.cos(a) * R * (1.07 + 0.045 * y), y * R * 1.115 + 0.045 * smooth(0.6, 1, y), 0.1 - 0.06 * y];
			}),
			{
				r: (t) => w * Math.min(1, Math.sin(Math.PI * Math.min(0.99, Math.max(0.01, t))) * 6) ** 0.5,
				h: thick,
				up: (_, p) => p.clone().setZ(0),
				sides: 10,
				steps: 40,
			},
		),
	);

const WOOL = "#e8e2f0";
const BEANIE: Rim = [1.1, 1.62];
/** A knitted hat, gathered at the crown. */
const beanie = (c: string, band: string, bandOf: SurfaceName = "rib") => (
	<>
		<G
			g={shell(
				"beanie",
				BEANIE,
				1.15,
				(theta, phi) => 0.045 * bump(theta, 0.75, 0.45) - 0.022 * (1 - Math.abs(Math.sin(phi * 4))) ** 2 * smooth(0.75, 0.1, theta),
				{
					shade: (theta, phi) => 1 - 0.3 * (1 - Math.abs(Math.sin(phi * 4))) ** 3 * smooth(0.7, 0.1, theta),
				},
			)}
			c={c}
			of="knit"
		/>
		<G g={cuff(`beanie${bandOf}`, BEANIE, 0.32, 1.15, 0.062, bandOf === "fleece" ? 0.006 : 0)} c={band} of={bandOf} />
	</>
);
const Pompom = ({ p, r, c }: { p: V3; r: number; c: string }) => <G g={puff("pom")} s={r} p={p} c={c} of="fleece" />;

/** A headscarf: the face in an oval opening, folds sweeping back from it, and the drape over the shoulders. */
function Hijab({ c, trim }: { c: string; trim?: string }) {
	// Round the opening from her left (u = 0), over the brow. Bigger below, where it goes under the chin.
	const open = (u: number) => {
		const a = u * TAU;
		return 1.0 - 0.04 * Math.sin(a) + 0.16 * Math.max(0, -Math.sin(a)) ** 1.5;
	};
	const at = (u: number, alpha: number, r: number): P3 => {
		const a = u * TAU;
		const up = Math.sin(a);
		return [Math.cos(a) * Math.sin(alpha) * R * r, up * Math.sin(alpha) * R * (r + 0.03 * Math.max(0, up)), Math.cos(alpha) * R * r];
	};
	const fold = (u: number, k: number) =>
		0.022 * Math.sin(u * TAU * 5 + k * 5) * Math.sin(k * Math.PI) + 0.014 * Math.sin(u * TAU * 9 - k * 7) * k * (1 - k) * 4;
	const drape = (u: number, v: number): P3 => {
		const a = u * TAU;
		const front = Math.max(0, Math.cos(a));
		const wave = 0.03 * Math.sin(a * 7 + 1 + v * 2) * smooth(0.2, 1, v) + 0.02 * Math.sin(v * 16 + Math.sin(a) * 5) * front;
		const k = 1 + wave;
		return [
			Math.sin(a) * (0.5 + 0.09 * smooth(0, 0.8, v)) * k,
			-0.3 - 0.14 * front - v * (0.6 + 0.03 * Math.sin(a * 3)),
			Math.cos(a) * (0.47 - 0.02 * v) * k - 0.02,
		];
	};
	return (
		<>
			<G
				g={keep("hijab", () =>
					grid(
						72,
						18,
						(u, v) => {
							const k = Math.max(0, (v - 0.1) / 0.9);
							const a0 = open(u);
							const alpha = a0 + (Math.PI - 0.0001 - a0) * k;
							// The edge is rolled: out from the face, then over.
							return at(u, alpha - (v < 0.1 ? 0.02 : 0), 1.02 + 0.1 * smooth(0, 0.14, v) + fold(u, k));
						},
						{
							closed: true,
							flip: true,
							vs: [0, 0.03, 0.07, 0.1, ...Array.from({ length: 15 }, (_, i) => 0.1 + ((i + 1) / 15) * 0.9)],
							shade: (u, v) =>
								1 - 0.28 * smooth(0.4, -1, Math.sin(u * TAU * 5 + ((v - 0.1) / 0.9) * 5)) * Math.sin(Math.min(1, v) * Math.PI),
						},
					),
				)}
				c={c}
				of="satin"
			/>
			<G g={keep("hijab-drape", () => grid(72, 14, drape, { closed: true, flip: true }))} c={darker(c, 0.03)} of="satin" />
			{/* The end of it, brought round under the chin and over a shoulder. */}
			{[0, 1, 2].map((i) => (
				<G
					key={i}
					g={keep(`hijab-fold${i}`, () =>
						tube(
							Array.from({ length: 8 }, (_, k): P3 => {
								const [x, y, z] = drape(-0.2 + (k / 7) * 0.42, 0.12 + i * 0.13 + 0.42 * (k / 7) ** 1.4);
								return [x * 1.02, y, z * 1.03];
							}),
							{
								r: (t) => 0.05 * Math.sin(Math.PI * Math.min(0.98, Math.max(0.02, t))) ** 0.6,
								h: 0.022,
								up: (_, p) => p.clone().setY(0),
								sides: 8,
								steps: 18,
							},
						),
					)}
					c={c}
					of="satin"
				/>
			))}
			{trim && (
				<G g={keep("hijab-trim", () => hoop((a) => at(a / TAU, open(a / TAU), 1.075), 0.014, { n: 28, steps: 64 }))} c={trim} of="metal" />
			)}
		</>
	);
}

/** A pointed hat's body from the brim's edge to its tip, with creases where it bends. */
const witch = () =>
	keep("witch", () =>
		grid(
			48,
			26,
			(u, v) => {
				const a = u * TAU;
				if (v < 0.36) {
					// Under the brim, round its edge and back along the top.
					const k = v / 0.36;
					const r = k < 0.5 ? 0.56 + (k / 0.5) * 0.36 : 0.92 - ((k - 0.5) / 0.5) * 0.33;
					const lift = 0.045 * Math.sin(a * 2 + 0.6) * smooth(0.55, 0.95, r) + 0.03 * smooth(0.6, 0.95, r);
					return [Math.sin(a) * r, 0.27 + lift + (k < 0.5 ? -0.012 : 0.014), Math.cos(a) * r];
				}
				const t = (v - 0.36) / 0.64;
				const r = 0.59 * (1 - t) ** 0.92 + 0.02 * Math.sin(t * 26) * smooth(0.45, 0.6, t) * (1 - t);
				const bend = smooth(0.45, 1, t);
				return [Math.sin(a) * r + 0.2 * bend * t, 0.29 + t * 1.12 - 0.08 * bend * t, Math.cos(a) * r - 0.16 * bend * t];
			},
			{
				closed: true,
				vs: [0, 0.06, 0.12, 0.17, 0.18, 0.19, 0.24, 0.3, 0.355, ...Array.from({ length: 18 }, (_, i) => 0.36 + (i / 17) * 0.64)],
			},
		),
	);

/** A soft hat that runs up into a point and flops over to one side. */
const floppy = () =>
	keep("floppy", () => {
		const path = new CatmullRomCurve3([
			new Vector3(0, 0.5, 0),
			new Vector3(0.05, 0.67, -0.01),
			new Vector3(0.27, 0.8, -0.03),
			new Vector3(0.55, 0.72, -0.03),
			new Vector3(0.7, 0.46, 0),
		]);
		const RIM: Rim = [1.12, 1.6];
		return grid(
			44,
			26,
			(u, v) => {
				const phi = u * TAU;
				if (v < 0.4) return over(rimAt(RIM, phi) + (0.66 - rimAt(RIM, phi)) * (v / 0.4), phi, 1.16);
				const t = (v - 0.4) / 0.6;
				const c = path.getPoint(t);
				const d = path.getTangent(t);
				const start = over(0.66, phi, 1.16);
				const r = 0.43 * (1 - t) ** 0.8 + 0.055 + 0.018 * Math.sin(t * 24) * Math.sin(Math.PI * t);
				const [x, z] = [-Math.cos(phi) * r, Math.sin(phi) * r];
				const k = smooth(0, 0.22, t);
				const p: P3 = [c.x + d.y * x, c.y - d.x * x, c.z + z];
				return [start[0] + (p[0] - start[0]) * k, start[1] + t * 0.3 * (1 - k) + (p[1] - start[1]) * k, start[2] + (p[2] - start[2]) * k];
			},
			{ closed: true },
		);
	});

/** A folded, pleated fan of stiff cloth, opening upwards from its foot. */
const pleats = (key: string, from: number, to: number, r: number, n: number, deep: number) =>
	keep(`pleats${key}`, () =>
		grid(
			n * 4,
			6,
			(u, v) => {
				const a = from + (to - from) * u;
				const l = r * v * (1 - 0.12 * (2 * u - 1) ** 2);
				return [Math.cos(a) * l, Math.sin(a) * l, deep * v * (Math.abs(((u * n) % 1) * 2 - 1) - 0.5)];
			},
			{ shade: (u) => 0.72 + 0.28 * Math.abs(((u * n) % 1) * 2 - 1) },
		),
	);
export const HIDES_HAIR_3D = new Set(["hat-hijab", "hat-hijab-gold"]);

/** Hats that cover the crown: hair under them is pressed to `r`, down to their edge. */
const COVERS: Record<string, Rim> = {
	"hat-cap": [1.1, 1.5],
	"hat-beanie": BEANIE,
	"hat-headwrap": [1.08, 1.7],
	"hat-witch": [1.04, 1.04],
	"hat-autumnbeanie": BEANIE,
	"hat-pompom": BEANIE,
	"hat-santa": [1.12, 1.6],
	"hat-gele": [1.06, 1.7],
};
/** How a hat presses the hair under it, for the head's `Part` (or for a swinging piece that hangs from `at`). */
export function hatPress(hat: string | undefined, at: V3 = [0, 0, 0]): Press | undefined {
	const rim = hat ? COVERS[hat] : undefined;
	if (!rim) return undefined;
	const max = R * 1.085;
	return (p) => {
		const [x, y, z] = [p.x + at[0], p.y + at[1], p.z + at[2]];
		const l = Math.hypot(x, y, z) || 1;
		const theta = Math.acos(y / l);
		const edge = rimAt(rim, Math.atan2(z, -x));
		const most = max + 0.045 * smooth(0.95, 0.1, theta);
		if (l <= most) return;
		const k = 1 + (most / l - 1) * smooth(edge + 0.3, edge - 0.02, theta);
		p.set(x * k - at[0], y * k - at[1], z * k - at[2]);
	};
}
/** Big hair stands out from the head, so what perches on it, or pokes through, moves out this many times. */
export const HAIR_OUT: Record<string, number> = { "hair-coily": 1.26, "hair-curly": 1.13, "hair-buzz": 0.955, "hair-mohawk": 0.955 };

const vine = (r: number) => circlet("vine", (phi) => 0.92 + 0.36 * behind(phi), r, 0.014, 0.014);
/** Things set round a circlet: `n` of them, each with where it is. */
const round = (n: number, draw: (p: P3, i: number, phi: number) => ReactNode, out = 1.13) =>
	Array.from({ length: n }, (_, i) => {
		const phi = FRONT + (i / n) * TAU;
		return <group key={i}>{draw(over(0.92 + 0.36 * behind(phi), phi, out), i, phi)}</group>;
	});
/** A leaf lying along the circlet, pointing round the head and a little up. */
const Laurel = ({ phi, up, c, s }: { phi: number; up: number; c: string; s: number }) => {
	const p = over(0.92 + 0.36 * behind(phi), phi, 1.13);
	return (
		<group position={p} rotation={[0, Math.atan2(p[0], p[2]), 0]}>
			<group rotation={[-0.42, 0, 0]}>
				<G g={leaf()} c={c} of="petal" s={s} r={[0, 0, up]} />
			</group>
		</group>
	);
};

const HATS: Record<string, (c1: string, c2: string) => ReactNode> = {
	"hat-cap": (c) => {
		const rim: Rim = [1.1, 1.5];
		const visor = (s: number, t: number): P3 => {
			const a = s * 1.12;
			const out = (t + 1) / 2;
			const reach = 0.4 * Math.cos(a * 0.92) ** 0.6;
			return [Math.sin(a) * (0.625 + 0.05 * out), 0.3 - 0.07 * out - 0.085 * s * s * (0.6 + out), Math.cos(a) * 0.61 + out * reach];
		};
		return (
			<>
				{/* Six panels, stitched where they meet. */}
				<G
					g={shell("cap", rim, 1.145, (theta, phi) => 0.022 * bump(theta, 0.7, 0.5) - 0.014 * bump(Math.sin(phi * 3), 0, 0.12), {
						nu: 72,
						shade: (_, phi) => 1 - 0.3 * bump(Math.sin(phi * 3), 0, 0.1),
					})}
					c={c}
					of="canvas"
				/>
				<G g={cuff("cap", rim, 0.11, 1.14, 0.014)} c={darker(c, 0.1)} of="canvas" />
				<G g={keep("visor", () => pad(visor, 0.02, { round: 0.1, puff: 0 }))} c={darker(c, 0.15)} of="canvas" />
				<G g={keep("visor-under", () => pad((s, t) => visor(-s, t), 0.014, { round: 0.1, puff: 0 }))} c={darker(c, 0.3)} of="canvas" />
				{[0.45, 0.72].map((t) => (
					<G
						key={t}
						g={keep(`visor-stitch${t}`, () =>
							stitches(
								(k) => {
									const p = visor((1 - k * 2) * 0.86, t);
									return { p: [p[0], p[1] + 0.021, p[2]], n: [0, 1, 0] };
								},
								1.2,
								{ w: 0.005, steps: 24 },
							),
						)}
						c={lighter(c, 0.25)}
						of="tack"
					/>
				))}
				<Ball r={0.045} p={over(0, 0, 1.165)} s={[1, 0.5, 1]} c={darker(c, 0.2)} of="canvas" />
			</>
		);
	},
	"hat-beanie": (c) => beanie(c, darker(c, 0.15)),
	"hat-bow": (c) => <Bow p={[R * 0.6, R * 0.98, 0.2]} c={c} size={0.27} turn={0.35} tilt={-0.42} />,
	"hat-headband": (c) => <G g={headband(0.055, 0.03)} c={c} of="satin" />,
	"hat-hijab": (c) => <Hijab c={c} />,
	"hat-hijab-gold": (c) => <Hijab c={c} trim={GOLD} />,
	"hat-headwrap": (c1, c2) => {
		const rim: Rim = [1.08, 1.7];
		const fold = (theta: number, phi: number) =>
			0.06 * bump(theta, 0.6, 0.4) + 0.03 * Math.abs(Math.sin(theta * 8 - 0.8 * behind(phi) * 3 + 0.4 * Math.cos(phi))) ** 0.6;
		return (
			<>
				<G
					g={shell("wrap", rim, 1.135, fold, {
						nv: 34,
						shade: (theta, phi) =>
							0.62 + 0.38 * smooth(0, 0.5, Math.abs(Math.sin(theta * 8 - 0.8 * behind(phi) * 3 + 0.4 * Math.cos(phi)))),
					})}
					c={c1}
					of="cotton"
				/>
				{[0.42, 0.68, 0.94].map((t, i) => (
					<G
						key={t}
						g={circlet(`wrap${i}`, (phi) => t + (0.3 + 0.12 * i) * behind(phi) - 0.05 * Math.cos(phi), 1.2 - 0.015 * i, 0.026, 0.016)}
						c={c2}
						of="satin"
					/>
				))}
				<G g={coil()} s={[0.21, 0.17, 0.21]} p={[0.1, R * 1.13, 0.1]} r={[0.35, 0, -0.2]} c={c1} of="cotton" />
			</>
		);
	},
	"hat-flowers": () => (
		<>
			<G g={vine(1.12)} c={GREEN} of="petal" />
			{round(11, (p, i, phi) => (
				<>
					<Flower p={p} c={["#e66fb0", "#f6b6c8", "#a873d9"][i % 3]!} r={i % 2 ? 0.088 : 0.105} spin={i} />
					<Laurel phi={phi + 0.26} up={i % 2 ? 1.1 : -1.1} c={i % 2 ? GREEN : lighter(GREEN, 0.2)} s={0.11} />
				</>
			))}
		</>
	),
	"hat-crown": () => {
		// Five points, each with a ball on its tip.
		const high = (u: number) => 0.12 + 0.19 * Math.abs(((u * 5) % 1) * 2 - 1) ** 1.25;
		const wide = (y: number) => 0.33 + y * 0.18;
		return (
			<group position={[0, 0.54, 0]} rotation={[0.04, 0, 0]}>
				<G
					g={keep("crown", () =>
						grid(
							60,
							6,
							(u, v) => {
								const a = u * TAU;
								const y = high(u) * v;
								const r = wide(y);
								return [Math.sin(a) * r, y, Math.cos(a) * r];
							},
							{ closed: true },
						),
					)}
					c={GOLD}
					of="metal"
					side="double"
				/>
				{[0.012, 0.085].map((y) => (
					<G
						key={y}
						g={keep(`crown-rim${y}`, () =>
							hoop((a) => [Math.sin(a) * (wide(y) + 0.004), y, Math.cos(a) * (wide(y) + 0.004)], 0.014, { steps: 40 }),
						)}
						c={GOLD}
						of="metal"
					/>
				))}
				{[0, 1, 2, 3, 4].map((i) => {
					const a = (i / 5) * TAU;
					const r = wide(0.31);
					return <Bead key={i} p={[Math.sin(a) * r, 0.325, Math.cos(a) * r]} r={0.026} c={GOLD} of="metal" />;
				})}
				{Array.from({ length: 10 }, (_, i) => {
					const a = ((i - 1) / 10) * TAU;
					return (
						<M
							key={i}
							c={["#e85d75", "#5fa3e0", "#5fc9a3"][i % 3]!}
							of="gem"
							p={[Math.sin(a) * 0.35, 0.048, Math.cos(a) * 0.35]}
							r={[0, a, 0]}
							s={[1, 1, 0.6]}
						>
							<octahedronGeometry args={[0.032, 1]} />
						</M>
					);
				})}
			</group>
		);
	},
	// Holiday hats.
	"hat-newyear": () => (
		<>
			<G g={headband(0.034, 0.02)} c={GOLD} of="metal" />
			{[-0.22, 0, 0.22].map((x) => (
				<Charm
					key={x}
					id={x ? "ny-s" : "ny-b"}
					edge={starEdge(x ? 0.095 : 0.14, 0.45)}
					thick={0.022}
					c={GOLD}
					p={[x, R * 1.22 - Math.abs(x) * 0.42 + (x ? 0 : 0.03), 0.05]}
					r={[0, 0, -x * 0.9]}
				/>
			))}
		</>
	),
	"hat-hearts": () => (
		<>
			<G g={headband(0.042, 0.026)} c="#e85d75" of="satin" />
			{[-1, 1].map((s) => (
				<group key={s}>
					<G
						g={keep(`spring${s}`, () =>
							tube(
								Array.from({ length: 25 }, (_, i): P3 => {
									const t = i / 24;
									const a = t * TAU * 5;
									return [s * (0.24 + 0.07 * t) + Math.cos(a) * 0.018, R * 1.06 + t * 0.2, 0.05 + Math.sin(a) * 0.018];
								}),
								{ r: 0.006, sides: 5, steps: 60 },
							),
						)}
						c="#e85d75"
						of="metal"
					/>
					<Charm
						id="bobble"
						edge={heartEdge(0.11)}
						thick={0.05}
						c="#e85d75"
						of="patent"
						p={[s * 0.32, R * 1.5, 0.05]}
						r={[0, 0, -s * 0.18]}
					/>
				</group>
			))}
		</>
	),
	"hat-springflowers": () => (
		<>
			{(
				[
					[0.62, FRONT + 0.35, 0.12],
					[0.86, FRONT + 0.78, 0.135],
					[1.12, FRONT + 1.12, 0.11],
				] as const
			).map(([theta, phi, r], i) => {
				const p = over(theta, phi, 1.16);
				return (
					<group key={r}>
						<Flower p={p} c="#bfe3f0" r={r} spin={i * 0.8} />
						<group position={over(theta, phi, 1.12)} rotation={[0, 0.7, i % 2 ? -2.2 : 0.9]}>
							<G g={leaf()} c={GREEN} of="petal" s={0.17} />
						</group>
					</group>
				);
			})}
		</>
	),
	"hat-bunnyears": () => (
		<>
			<G g={headband(0.04, 0.026)} c="#f7f3ea" of="satin" />
			{[-1, 1].map((s) => (
				<group key={s} position={[s * 0.24, R * 1.04, 0.05]} rotation={[-0.08, -s * 0.15, -s * 0.2]}>
					<LongEar h={0.6} w={0.105} c="#f7f3ea" inner="#f6b6c8" of="fleece" />
				</group>
			))}
		</>
	),
	"hat-leaves": () => (
		<>
			<G g={vine(1.12)} c="#8a6a3c" of="wood" />
			{Array.from({ length: 13 }, (_, i) =>
				[-1, 1].map((s) => {
					const f = (i + (s > 0 ? 0.5 : 0)) / 13;
					const phi = FRONT + f * TAU;
					// They all point towards the middle of the brow.
					const side = Math.cos(phi) > 0 ? 1 : -1;
					return (
						<Laurel
							key={`${i}${s}`}
							phi={phi}
							up={side * (s > 0 ? 0.55 : 1.75)}
							c={(i + (s > 0 ? 1 : 0)) % 2 ? "#8cc152" : "#2f9e6b"}
							s={0.19}
						/>
					);
				}),
			)}
		</>
	),
	"hat-witch": () => (
		<group rotation={[-0.1, 0, 0]}>
			<G g={witch()} c="#2b2b33" of="fleece" />
			<G
				g={keep("witch-band", () =>
					grid(
						48,
						4,
						(u, v) => {
							const y = v * 0.13;
							const r = 0.59 * (1 - (y + 0.005) / 1.12) ** 0.92 + 0.014 * Math.sin(v * Math.PI) ** 0.4;
							return [Math.sin(u * TAU) * r, 0.3 + y, Math.cos(u * TAU) * r];
						},
						{ closed: true },
					),
				)}
				c="#8a5bd1"
				of="satin"
			/>
		</group>
	),
	"hat-marigolds": () => (
		<>
			<G g={vine(1.12)} c={GREEN} of="petal" />
			{round(14, (p, i) => (
				<Flower p={p} c={i % 2 ? "#f08a3c" : "#f4cd4b"} r={0.11} kind="marigold" spin={i} />
			))}
		</>
	),
	"hat-autumnbeanie": (c) => (
		<>
			{beanie(c, darker(c, 0.18))}
			<group position={over(0.62, FRONT + 0.75, 1.19)} rotation={[-0.75, 0.5, -0.65]}>
				<G g={leaf()} c="#b5452a" of="petal" s={0.26} />
				<G g={leaf()} c="#d9692e" of="petal" s={0.18} r={[0, 0, 0.95]} p={[0, 0, -0.01]} />
			</group>
		</>
	),
	"hat-pompom": (c) => (
		<>
			{beanie(c, WOOL)}
			<Pompom r={0.15} p={[0, R * 1.36, 0]} c={WOOL} />
		</>
	),
	"hat-santa": () => (
		<>
			<G g={floppy()} c="#d8413c" of="fleece" />
			<G g={cuff("santa", [1.12, 1.6], 0.3, 1.14, 0.085, 0.008)} c="#f7f3ea" of="fleece" />
			<Pompom r={0.115} p={[0.72, 0.38, 0]} c="#f7f3ea" />
		</>
	),
	"hat-gele": () => {
		const rim: Rim = [1.06, 1.7];
		const line = (theta: number, phi: number) => theta * 7 + 2.2 * Math.cos(phi - 0.4) * 0.6;
		return (
			<>
				<G
					g={shell(
						"gele",
						rim,
						1.15,
						(theta, phi) => 0.12 * bump(theta, 0.45, 0.45) + 0.045 * Math.abs(Math.sin(line(theta, phi))) ** 0.6,
						{ nu: 72, nv: 34, shade: (theta, phi) => 0.62 + 0.38 * smooth(0, 0.5, Math.abs(Math.sin(line(theta, phi)))) },
					)}
					c="#f4cd4b"
					of="satin"
				/>
				{[0.36, 0.66, 0.96].map((t, i) => (
					<G
						key={t}
						g={circlet(`gele${i}`, (phi) => t + 0.34 * behind(phi) + 0.13 * Math.cos(phi), 1.255 - 0.02 * i, 0.02, 0.012)}
						c="#d9692e"
						of="satin"
					/>
				))}
				{/* The ends, pleated and fanned out to one side. */}
				<group position={[0.06, R * 0.86, 0.12]} rotation={[-0.25, 0.12, -0.3]} scale={1.15}>
					<G side="double" g={pleats("gele-a", -0.12, 1.5, 0.62, 9, 0.09)} c="#f4cd4b" of="satin" />
					<G
						g={keep("gele-edge", () =>
							tube(
								Array.from({ length: 12 }, (_, i): P3 => {
									const u = i / 11;
									const a = -0.12 + 1.62 * u;
									const l = 0.6 * (1 - 0.12 * (2 * u - 1) ** 2);
									return [Math.cos(a) * l, Math.sin(a) * l, 0];
								}),
								{ r: 0.055, h: 0.014, up: (_, p) => p.clone().normalize(), sides: 8, steps: 36 },
							),
						)}
						c="#d9692e"
						of="satin"
					/>
				</group>
				<group position={[0.06, R * 0.84, 0.22]} rotation={[-0.3, 0.2, -0.55]} scale={1.35}>
					<G side="double" g={pleats("gele-b", 0, 1.35, 0.42, 7, 0.08)} c={lighter("#f4cd4b", 0.12)} of="satin" />
				</group>
			</>
		);
	},
};

/** A long ear standing up from its foot, hollow at the front and lined. */
export function LongEar({ h, w, c, inner, of = "fur" }: { h: number; w: number; c: string; inner: string; of?: SurfaceName }) {
	return (
		<ShapedEar
			id="long"
			h={h}
			w={w}
			c={c}
			inner={inner}
			of={of}
			wide={(v) => (0.5 + 0.5 * smooth(0, 0.4, v)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.5) / 0.5) ** 2.4))}
		/>
	);
}
/** An ear from its outline: `wide` is how wide it is at v, from its foot to its tip. */
export function ShapedEar({
	id,
	h,
	w,
	c,
	inner,
	wide,
	of = "fur",
	deep = 0.42,
}: {
	id: string;
	h: number;
	w: number;
	c: string;
	inner?: string;
	wide: (v: number) => number;
	of?: SurfaceName;
	deep?: number;
}) {
	const front = (x: number, v: number) => {
		const k = Math.sqrt(Math.max(0, 1 - x * x));
		return deep * w * wide(v) * (k * 0.75 - 0.95 * k ** 3 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.12)));
	};
	const lean = (v: number) => -0.12 * h * v * v;
	return (
		<>
			<G
				g={keep(`ear${id}${h}${w}`, () =>
					grid(
						20,
						14,
						(u, v) => {
							const a = u * TAU;
							const x = Math.sin(a);
							const z = Math.cos(a) > 0 ? front(x, v) : -Math.sqrt(1 - x * x) * deep * w * wide(v);
							return [x * w * wide(v), v * h, z + lean(v)];
						},
						{ closed: true },
					),
				)}
				c={c}
				of={of}
			/>
			{inner && (
				<G
					g={keep(`ear-in${id}${h}${w}`, () =>
						grid(
							10,
							12,
							(u, v) => {
								const t = 0.03 + v * 0.83;
								const x = (u * 2 - 1) * 0.72 * Math.sin(Math.PI * Math.min(1, 0.2 + v * 0.8)) ** 0.35;
								return [x * w * wide(t), t * h, front(x, t) + lean(t) + 0.006];
							},
							{ shade: (u) => 0.7 + 0.3 * Math.abs(u * 2 - 1) },
						),
					)}
					c={inner}
					of="skin"
				/>
			)}
		</>
	);
}

export const HATS_3D = new Set(Object.keys(HATS));
export function Hat({ item, c1, c2, hair }: { item: string; c1: string; c2: string; hair?: string }) {
	const draw = HATS[item];
	const out = COVERS[item] || HIDES_HAIR_3D.has(item) ? 1 : hair ? (HAIR_OUT[hair] ?? 1) : 0.94;
	return draw ? <group scale={out}>{draw(c1, c2)}</group> : null;
}

// ── Glasses ──

const sharp =
	(n: number, r: number, inner: number, up = 0) =>
	(u: number): [number, number] => {
		const [x, y] = starEdge(r, inner, n)(u);
		return [x, y + up];
	};
const GLASSES: Record<string, { edge: (u: number) => [number, number]; w: number; n: number; fine?: boolean }> = {
	"glasses-round": { edge: roundEdge(0.137), w: 0.137, n: 28 },
	"glasses-square": { edge: (u) => [pow(Math.cos(u * TAU), 0.32) * 0.142, pow(Math.sin(u * TAU), 0.32) * 0.108], w: 0.142, n: 40 },
	"glasses-heart": { edge: heartEdge(0.15), w: 0.15, n: 40 },
	"glasses-star": { edge: sharp(5, 0.185, 0.58, -0.012), w: 0.165, n: 50 },
	"glasses-newyear": { edge: sharp(6, 0.18, 0.62), w: 0.155, n: 60 },
};
export const GLASSES_3D = new Set(Object.keys(GLASSES));

export function Glasses({ item, c }: { item: string; c: string }) {
	const g = GLASSES[item];
	if (!g) return null;
	const [ex, ey, ez] = onFace(237, 186, 0.075);
	const of: SurfaceName = item === "glasses-newyear" ? "metal" : "plastic";
	// Each lens turns a little to follow the face.
	const lean = 0.2;
	const side = ex + g.w * Math.cos(lean) + 0.004;
	const back = ez - g.w * Math.sin(lean);
	return (
		<>
			{[-1, 1].map((s) => (
				<group key={s}>
					<group position={[s * ex, ey, ez]} rotation={[0, s * lean, 0]}>
						<G
							g={keep(`frame${item}`, () =>
								tube(
									Array.from({ length: g.n }, (_, i): P3 => {
										const [x, y] = g.edge(i / g.n);
										return [x, y, 0];
									}),
									{ r: 0.017, h: 0.02, up: () => new Vector3(0, 0, 1), sides: 8, steps: g.n * 2, closed: true },
								),
							)}
							c={c}
							of={of}
						/>
					</group>
					{/* The arm, from its hinge back round the head and down behind the ear. */}
					<G
						g={keep(`temple${item}${s}`, () =>
							tube(
								[
									[s * (side - 0.012), ey + 0.03, back],
									[s * (side + 0.05), ey + 0.032, back - 0.03],
									...[0.98, 1.25, 1.5, 1.72].map((a): P3 => [s * Math.sin(a) * R * 1.075, ey + 0.03, Math.cos(a) * R * 1.075]),
									[s * R * 1.03, ey - 0.06, -0.17],
								],
								{ r: 0.017, h: 0.011, up: (_, p) => p.clone().setY(0), sides: 7, steps: 22 },
							),
						)}
						c={c}
						of={of}
					/>
					<Ball r={0.014} p={[s * (side + 0.02), ey + 0.032, back + 0.008]} c={item === "glasses-newyear" ? c : "#c9ccd3"} of="metal" />
				</group>
			))}
			<G
				g={keep(`bridge${item}`, () => {
					const x = ex - g.w * 0.93;
					return tube(
						[
							[-x, ey + 0.02, ez + 0.02],
							[-x * 0.4, ey + 0.05, ez + 0.035],
							[x * 0.4, ey + 0.05, ez + 0.035],
							[x, ey + 0.02, ez + 0.02],
						],
						{ r: 0.014, sides: 7, steps: 10 },
					);
				})}
				c={c}
				of={of}
			/>
		</>
	);
}

// ── Earrings ──

/** The wire a drop hangs from, `len` long. */
const Wire = ({ len, r = 0.006 }: { len: number; r?: number }) => (
	<>
		<M c={GOLD} of="metal" p={[0, -len / 2, 0]}>
			<cylinderGeometry args={[r, r, len, 6]} />
		</M>
		<Bead p={[0, 0, 0]} r={0.016} c={GOLD} of="metal" />
	</>
);
/** A paper lantern, ribbed, with gold caps and a tassel. */
const Lantern = ({ r, c }: { r: number; c: string }) => (
	<>
		<G
			g={keep("lantern", () =>
				grid(
					32,
					10,
					(u, v) => {
						const b = (v - 0.5) * Math.PI * 0.86;
						const k = Math.cos(b) * (1 - 0.09 * (0.5 + 0.5 * Math.cos(u * TAU * 8)));
						return [Math.sin(u * TAU) * k, Math.sin(b) * 1.15, Math.cos(u * TAU) * k];
					},
					{ closed: true, shade: (u) => 0.75 + 0.25 * (0.5 - 0.5 * Math.cos(u * TAU * 8)) },
				),
			)}
			s={r}
			c={c}
			of="satin"
		/>
		{[-1, 1].map((s) => (
			<M key={s} c={GOLD} of="metal" p={[0, s * r * 1.14, 0]}>
				<cylinderGeometry args={[r * 0.34, r * 0.34, r * 0.2, 12]} />
			</M>
		))}
		<G
			g={keep("tassel", () =>
				tube(
					[
						[0, 0, 0],
						[0, -0.5, 0],
						[0, -1, 0],
					],
					{ r: (t) => 0.1 + 0.16 * t, sides: 10, steps: 5, grooves: [5, 0.3] },
				),
			)}
			s={r}
			p={[0, -r * 1.2, 0]}
			c={GOLD}
			of="satin"
		/>
	</>
);
const EARRINGS: Record<string, () => ReactNode> = {
	"earrings-studs": () => (
		<>
			<M c="#bfe3f0" of="gem" p={[0, 0, 0]} s={[0.7, 1, 1]}>
				<octahedronGeometry args={[0.042, 1]} />
			</M>
			<G
				g={keep("stud-ring", () => hoop((a) => [-0.008, Math.sin(a) * 0.036, Math.cos(a) * 0.036], 0.008, { n: 12, steps: 18 }))}
				c="#dfe3e8"
				of="metal"
			/>
		</>
	),
	"earrings-hoops": () => (
		<G
			g={keep("ear-hoop", () => hoop((a) => [0.004, -0.075 + Math.sin(a) * 0.078, Math.cos(a) * 0.078], 0.012, { sides: 8 }))}
			c={GOLD}
			of="metal"
		/>
	),
	"earrings-stars": () => (
		<>
			<Wire len={0.03} />
			<Charm id="ear-star" edge={starEdge(0.07, 0.46)} thick={0.016} c={GOLD} p={[0.004, -0.085, 0]} r={[0, Math.PI / 2 - 0.5, 0]} />
		</>
	),
	"earrings-drops": () => (
		<>
			<Wire len={0.055} />
			<M c="#8a5bd1" of="gem" p={[0, -0.115, 0]}>
				<latheGeometry
					args={[
						[
							[0.0001, -0.055],
							[0.026, -0.044],
							[0.042, -0.018],
							[0.034, 0.012],
							[0.012, 0.05],
							[0.0001, 0.062],
						].map(([x, y]) => new Vector2(x, y)),
						8,
					]}
				/>
			</M>
		</>
	),
	"earrings-pearls": () => (
		<>
			<Bead p={[0, 0, 0]} r={0.016} c={GOLD} of="metal" />
			<Bead p={[0.004, -0.045, 0]} r={0.045} c="#f7f3ea" of="pearl" />
		</>
	),
	"earrings-lantern": () => (
		<>
			<Wire len={0.05} />
			<group position={[0, -0.115, 0]}>
				<Lantern r={0.052} c="#d8413c" />
			</group>
		</>
	),
	"earrings-crescent": () => (
		<>
			<Wire len={0.02} />
			<G g={crescent(0.055)} p={[0.004, -0.08, 0]} r={[0, Math.PI / 2 - 0.5, 0.5]} c={GOLD} of="metal" />
		</>
	),
	"earrings-jhumka": () => (
		<>
			<Wire len={0.045} />
			<Bead p={[0.006, -0.004, 0]} r={0.028} c={GOLD} of="metal" />
			<G
				g={keep("jhumka", () =>
					grid(
						24,
						8,
						(u, v) => {
							// A bell, with a beaded rim.
							const r =
								0.066 * Math.sin(Math.min(1, (1 - v) * 1.05) * Math.PI * 0.5) ** 0.75 * (1 + 0.03 * Math.cos(u * TAU * 12) * (1 - v));
							return [Math.sin(u * TAU) * r, -0.13 + v * 0.085, Math.cos(u * TAU) * r];
						},
						{ closed: true },
					),
				)}
				c={GOLD}
				of="metal"
				side="double"
			/>
			{Array.from({ length: 8 }, (_, i) => (
				<Bead key={i} p={[Math.sin((i / 8) * TAU) * 0.058, -0.142, Math.cos((i / 8) * TAU) * 0.058]} r={0.013} c="#f7f3ea" of="pearl" />
			))}
		</>
	),
};
export const EARRINGS_3D = new Set(Object.keys(EARRINGS));
export function Earrings({ item }: { item: string }) {
	const draw = EARRINGS[item];
	if (!draw) return null;
	return (
		<>
			{[-1, 1].map((s) => (
				<group key={s} position={[s * R * 1.035, -0.145, 0.03]} scale={[s, 1, 1]}>
					{draw()}
				</group>
			))}
		</>
	);
}

// ── Necklaces (body coordinates) ──

/** How a necklace hangs: from the back of the neck, over the shoulders, to `drop` below it at the front, `out` from her skin. */
const hangs =
	(d: Dims3, drop: number, out: number) =>
	(a: number): P3 => {
		const f = (1 + Math.cos(a)) / 2;
		return onBody(d, out + 0.02 * f)(a, Y.neck - 0.006 - drop * f ** 4);
	};
/** Beads threaded on it, side by side all the way round. */
function Threaded({ at, n, draw }: { at: (a: number) => P3; n: number; draw: (p: P3, i: number, a: number) => ReactNode }) {
	// Even steps along it rather than round it.
	const fine = Array.from({ length: 145 }, (_, i) => at((i / 144) * TAU));
	const run = [0];
	for (let i = 1; i < fine.length; i++) run.push(run[i - 1]! + Math.hypot(...fine[i]!.map((x, k) => x - fine[i - 1]![k]!)));
	return (
		<>
			{Array.from({ length: n }, (_, i) => {
				const far = (i / n) * run[144]!;
				const j = Math.max(
					1,
					run.findIndex((x) => x >= far),
				);
				const a = ((j - 1 + (far - run[j - 1]!) / (run[j]! - run[j - 1]! || 1)) / 144) * TAU;
				return <group key={i}>{draw(at(a), i, a)}</group>;
			})}
		</>
	);
}
/** A fine chain with something at the front of it. */
function Chain({ d, out, drop, children }: { d: Dims3; out: number; drop: number; children: (p: P3) => ReactNode }) {
	const at = hangs(d, drop, out);
	return (
		<>
			<G g={keep(`chain${dimsKey(d)}${out}${drop}`, () => hoop(at, 0.0095, { n: 28, steps: 90, sides: 5 }))} c={GOLD} of="metal" />
			{children(at(0))}
		</>
	);
}
/** Beads stay beads all the way round, whatever her size. */
const count = (at: (a: number) => P3, size: number) => {
	let l = 0;
	for (let i = 0; i < 48; i++) l += Math.hypot(...at((i / 48) * TAU).map((x, k) => x - at(((i + 1) / 48) * TAU)[k]!));
	return Math.round(l / size);
};

const NECKLACES: Record<string, (c1: string, d: Dims3, out: number) => ReactNode> = {
	"necklace-heart": (_, d, out) => (
		<Chain d={d} out={out} drop={0.16}>
			{([x, y, z]) => <Charm id="pendant" edge={heartEdge(0.062)} thick={0.022} c={GOLD} p={[x, y - 0.055, z + 0.012]} r={[-0.12, 0, 0]} />}
		</Chain>
	),
	"necklace-beads": (c1, d, out) => {
		const at = hangs(d, 0.14, out);
		return (
			<Threaded
				at={at}
				n={Math.round(count(at, 0.066) / 2) * 2}
				draw={(p, i) => <Bead p={p} r={0.036} c={i % 2 ? c1 : lighter(c1, 0.4)} />}
			/>
		);
	},
	"necklace-pearls": (_, d, out) => {
		const at = hangs(d, 0.14, out);
		return <Threaded at={at} n={count(at, 0.058)} draw={(p) => <Bead p={p} r={0.031} c="#f7f3ea" of="pearl" />} />;
	},
	"necklace-choker": (c1, d, out) => (
		<G
			g={keep(`choker${dimsKey(d)}${out}`, () =>
				tube(
					Array.from({ length: 20 }, (_, i) => hangs(d, 0.075, out)((i / 20) * TAU)),
					{ r: 0.03, h: 0.012, up: (_, p) => p.clone().setY(0.12), sides: 8, steps: 44, closed: true },
				),
			)}
			c={c1}
			of="satin"
		/>
	),
	"necklace-marigold": (_, d, out) => {
		const at = hangs(d, 0.32, out + 0.02);
		return (
			<Threaded
				at={at}
				n={Math.round(count(at, 0.1) / 2) * 2}
				draw={(p, i, a) => (
					<group position={p} rotation={[0, a, 0]} scale={0.066}>
						{[1, 0.76, 0.48].map((s, k) => (
							<G
								key={s}
								g={petals(9, 0.05)}
								c={i % 2 ? darker("#f08a3c", k ? 0 : 0.08) : darker("#f4cd4b", k ? 0 : 0.08)}
								of="petal"
								s={[s, s, 1.1]}
								p={[0, 0, k * 0.24]}
								r={[0, 0, k * 0.4]}
							/>
						))}
						<Ball r={0.72} c={i % 2 ? "#d9752b" : "#dfb53a"} of="petal" s={[1, 1, 0.7]} />
					</group>
				)}
			/>
		);
	},
	"necklace-crescent": (_, d, out) => (
		<Chain d={d} out={out} drop={0.16}>
			{([x, y, z]) => <G g={crescent(0.06)} c={GOLD} of="metal" p={[x, y - 0.07, z + 0.016]} r={[-0.12, 0, 0.5]} />}
		</Chain>
	),
	"necklace-scarf": (c1, d, out) => {
		const end = onBody(d, out + 0.045);
		return (
			<>
				{/* Twice round, loosely, and one end down the front with stripes and a fringe. */}
				{[0, 1].map((i) => (
					<G
						key={i}
						g={keep(`scarf${i}${dimsKey(d)}${out}`, () =>
							tube(
								Array.from({ length: 18 }, (_, k): P3 => {
									const a = (k / 18) * TAU;
									const f = (1 + Math.cos(a)) / 2;
									return onBody(d, out + 0.03 + 0.012 * i)(
										a,
										Y.neck - 0.015 - 0.03 * i - (0.06 + 0.05 * i) * f ** 2 - 0.012 * Math.sin(a + i * 2),
									);
								}),
								{ r: 0.085, h: 0.062, up: (_, p) => p.clone().setY(0), sides: 12, steps: 40, closed: true, grooves: [3, 0.14] },
							),
						)}
						c={i ? c1 : darker(c1, 0.05)}
						of="knit"
					/>
				))}
				{(
					[
						[1.545, 1.18, c1],
						[1.375, 1.335, "#f7f3ea"],
						[1.27, 1.23, "#f7f3ea"],
					] as const
				).map(([top, bottom, c], i) => (
					<G
						key={top}
						g={keep(`scarf-end${i}${dimsKey(d)}${out}`, () =>
							pad(
								(s, t) => {
									const p = end(0.36 + s * 0.24, bottom + ((t + 1) / 2) * (top - bottom));
									return [p[0], p[1], p[2]];
								},
								i ? 0.041 : 0.035,
								{ round: i ? 0 : 0.1, puff: 0.1, sunk: 0.03 },
							),
						)}
						c={c}
						of="knit"
					/>
				))}
				{[-1, -0.6, -0.2, 0.2, 0.6, 1].map((s) => {
					const [x, , z] = end(0.36 + s * 0.21, 1.18);
					return (
						<G
							key={s}
							g={keep("fringe", () =>
								tube(
									[
										[0, 0.02, 0],
										[0.004, -0.04, 0.004],
										[0, -0.085, 0],
									],
									{ r: taper(0.013, 0.8, 0.6, 0.4), sides: 5, steps: 4 },
								),
							)}
							p={[x, 1.18, z + 0.012]}
							c={c1}
							of="knit"
						/>
					);
				})}
			</>
		);
	},
	"necklace-kwanzaa": (_, d, out) => {
		const at = hangs(d, 0.17, out);
		return (
			<Threaded
				at={at}
				n={Math.round(count(at, 0.074) / 3) * 3}
				draw={(p, i) => <Bead p={p} r={0.04} c={["#d8413c", "#2b2b33", "#2f9e6b"][i % 3]!} of="wood" />}
			/>
		);
	},
};
export const NECKLACES_3D = new Set(Object.keys(NECKLACES));
/** `out` is how far her clothes stand off her chest. */
export function Necklace({ item, c1, d, out }: { item: string; c1: string; d: Dims3; out: number }) {
	const draw = NECKLACES[item];
	return draw?.(c1, d, out) ?? null;
}

// ── Bags ──

/** Where a bag goes: on the back, at the hip on a strap, or in the left hand (hand coordinates). */
export type BagPlace = "back" | "hip" | "hand";

/** A strap round her body, through points given as how far round and how high. */
const strap = (key: string, d: Dims3, out: number, points: [number, number][], w: number, closed = false) =>
	keep(`strap${key}${dimsKey(d)}${out}`, () =>
		tube(
			points.map(([a, y]) => onBody(d, out)(a, y)),
			{ r: w, h: 0.012, up: (_, p) => new Vector3(p.x, Math.max(0, (p.y - 1.5) * 2.2), p.z / d.depth ** 2), sides: 8, steps: 44, closed },
		),
	);

/** A cloth bag with an open top and two handles, held by them. */
const Tote = ({ c, children }: { c: string; children?: ReactNode }) => {
	const side = (u: number, v: number, k = 1): P3 => {
		const a = u * TAU;
		const w = (0.165 + 0.018 * (1 - v)) * k;
		return [
			pow(Math.sin(a), 0.45) * w,
			-0.5 + v * 0.36,
			pow(Math.cos(a), 0.6) * (0.055 + 0.012 * Math.sin(v * Math.PI)) * k * (1 - 0.1 * Math.sin(v * 5 + a)),
		];
	};
	return (
		<>
			<G
				g={keep("tote", () =>
					grid(40, 10, (u, v) => side(u, Math.max(0, (v - 0.1) / 0.9), v < 0.1 ? (v / 0.1) ** 0.4 : 1), {
						closed: true,
						vs: [0, 0.03, 0.07, 0.1, 0.25, 0.45, 0.65, 0.85, 1],
						weave: (u, v) => [u * 6, v * 3],
					}),
				)}
				c={c}
				of="canvas"
			/>
			<G
				g={keep("tote-in", () => grid(40, 3, (u, v) => side(u, 1 - v * 0.4, 0.96), { closed: true, shade: (_, v) => 0.6 - 0.4 * v }))}
				c={c}
				of="canvas"
			/>
			<G
				g={keep("tote-hem", () =>
					grid(40, 5, (u, v) => side(u, 0.86 + v * 0.145, 1 + 0.045 * Math.sin(v * Math.PI) ** 0.4), { closed: true }),
				)}
				c={darker(c, 0.08)}
				of="canvas"
			/>
			{[-1, 1].map((s) => (
				<G
					key={s}
					g={keep(`tote-handle${s}`, () =>
						tube(
							[
								[-0.09, -0.21, s * 0.066],
								[-0.085, -0.12, s * 0.058],
								[-0.055, -0.035, s * 0.035],
								[0, -0.005, s * 0.018],
								[0.055, -0.035, s * 0.035],
								[0.085, -0.12, s * 0.058],
								[0.09, -0.21, s * 0.066],
							],
							{ r: 0.017, h: 0.007, up: () => new Vector3(0, 0, 1), sides: 7, steps: 24 },
						),
					)}
					c={darker(c, 0.25)}
					of="canvas"
				/>
			))}
			{children}
		</>
	);
};
/** A square of cloth or leather standing on the front of a bag. */
const panel = (key: string, w: number, h: number, z: (x: number, y: number) => number, thick: number, round = 0.25) =>
	keep(`panel${key}`, () => pad((s, t) => [s * w, t * h, z(s, t)], thick, { round, puff: 0.15, sunk: 0.02 }));

const BAGS: Record<string, { at: BagPlace; draw: (c1: string, d: Dims3, out: number) => ReactNode }> = {
	"bag-backpack": {
		at: "back",
		draw: (c1, d, out) => {
			const w = d.shoulder * 0.86;
			const z = d.shoulder * d.depth * 0.93 + out + 0.055;
			return (
				<>
					<group position={[0, 1.3, -z]} rotation={[0, Math.PI, 0]}>
						<G g={block(`pack${w}`, w, 0.31, 0.14, { soft: 0.48, top: 0.86 })} c={c1} of="nylon" />
						<G
							g={panel(`pocket${w}`, w * 0.68, 0.115, (s, t) => 0.112 - 0.03 * s ** 4 - 0.015 * t, 0.055, 0.3)}
							p={[0, -0.12, 0]}
							c={c1}
							of="nylon"
						/>
						{/* Zips over the top and across the pocket, each with a pull. */}
						<G
							g={keep(`pack-zip${w}`, () =>
								tube(
									Array.from({ length: 11 }, (_, i): P3 => {
										const a = (i / 10) * Math.PI;
										return [Math.cos(a) * w * 0.84, 0.02 + pow(Math.sin(a), 0.7) * 0.235, 0.085 + 0.02 * Math.sin(a)];
									}),
									{ r: 0.011, sides: 6, steps: 30 },
								),
							)}
							c={darker(c1, 0.4)}
							of="plastic"
						/>
						<G
							g={keep(`pocket-zip${w}`, () =>
								tube(
									[
										[-w * 0.52, -0.045, 0.158],
										[0, -0.04, 0.178],
										[w * 0.52, -0.045, 0.158],
									],
									{ r: 0.009, sides: 6, steps: 10 },
								),
							)}
							c={darker(c1, 0.4)}
							of="plastic"
						/>
						<Ball r={0.02} s={[0.6, 1.5, 0.6]} p={[w * 0.42, -0.07, 0.178]} c="#c9ccd3" of="metal" />
						<Ball r={0.02} s={[0.6, 1.5, 0.6]} p={[w * 0.62, 0.16, 0.115]} c="#c9ccd3" of="metal" />
						{[-1, 1].map((s) => (
							<G
								key={s}
								g={block("pack-side", 0.05, 0.1, 0.07, { soft: 0.55 })}
								p={[s * w * 0.97, -0.17, 0]}
								c={darker(c1, 0.12)}
								of="nylon"
							/>
						))}
						<G
							g={keep("pack-loop", () =>
								tube(
									[
										[-0.06, 0.28, -0.03],
										[-0.045, 0.36, -0.03],
										[0.045, 0.36, -0.03],
										[0.06, 0.28, -0.03],
									],
									{ r: 0.016, h: 0.009, up: () => new Vector3(0, 0, 1), sides: 7, steps: 14 },
								),
							)}
							c={darker(c1, 0.25)}
							of="nylon"
						/>
					</group>
					{[-1, 1].map((s) => (
						<G
							key={s}
							g={strap(
								`pack${s}`,
								d,
								out,
								(
									[
										[2.7, 1.46],
										[2.45, 1.57],
										[1.9, 1.6],
										[1.3, 1.595],
										[0.92, 1.54],
										[0.76, 1.42],
										[0.76, 1.27],
										[0.98, 1.15],
										[1.45, 1.09],
										[2.1, 1.08],
										[2.6, 1.1],
									] as [number, number][]
								).map(([a, y]) => [a * s, y]),
								0.042,
							)}
							c={darker(c1, 0.12)}
							of="nylon"
						/>
					))}
				</>
			);
		},
	},
	"bag-purse": {
		at: "hip",
		draw: (c1) => (
			<>
				<G g={block("purse", 0.15, 0.11, 0.055, { soft: 0.42 })} c={c1} of="rubber" />
				<G
					g={panel("purse-flap", 0.148, 0.075, (s, t) => 0.05 - 0.012 * s ** 4 - 0.02 * Math.max(0, t) ** 3, 0.014, 0.4)}
					p={[0, 0.034, 0]}
					c={darker(c1, 0.1)}
					of="rubber"
				/>
				<G g={panel("purse-clasp", 0.024, 0.018, () => 0.062, 0.014, 0.3)} p={[0, -0.034, 0]} c={GOLD} of="metal" />
				{[-1, 1].map((s) => (
					<G
						key={s}
						g={keep("d-ring", () => hoop((a) => [0, Math.sin(a) * 0.024, Math.cos(a) * 0.024], 0.007, { n: 12, steps: 18 }))}
						p={[s * 0.145, 0.095, 0]}
						c={GOLD}
						of="metal"
					/>
				))}
			</>
		),
	},
	"bag-tote": { at: "hand", draw: (c1) => <Tote c={c1} /> },
	"bag-fan": {
		at: "hand",
		draw: () => (
			<group position={[0, -0.02, 0.09]} rotation={[0.25, 0.15, 0.75]}>
				<G g={pleats("fan", Math.PI * 0.21, Math.PI * 0.79, 0.42, 14, 0.035)} c="#d8413c" of="satin" side="double" />
				{Array.from({ length: 8 }, (_, i) => {
					const a = Math.PI * 0.21 + (i / 7) * Math.PI * 0.58;
					const l = i === 0 || i === 7 ? 0.38 : 0.41 - 0.05 * ((i - 3.5) / 3.5) ** 2;
					return (
						<G
							key={i}
							g={keep(`fan-rib${i}`, () =>
								tube(
									[
										[0, 0, 0.012],
										[Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.5, 0.02],
										[Math.cos(a) * l, Math.sin(a) * l, 0.026],
									],
									{ r: i === 0 || i === 7 ? 0.012 : 0.007, sides: 6, steps: 5 },
								),
							)}
							c={GOLD}
							of="metal"
						/>
					);
				})}
				<Bead p={[0, 0, 0.012]} r={0.022} c={GOLD} of="metal" />
				<G
					g={keep("tassel", () =>
						tube(
							[
								[0, 0, 0],
								[0, -0.5, 0],
								[0, -1, 0],
							],
							{ r: (t) => 0.1 + 0.16 * t, sides: 10, steps: 5, grooves: [5, 0.3] },
						),
					)}
					s={0.11}
					p={[0, -0.02, 0.012]}
					r={[0, 0, -0.75]}
					c={GOLD}
					of="satin"
				/>
			</group>
		),
	},
	"bag-heart": {
		at: "hip",
		draw: (c1) => (
			<>
				<Charm id="heart-bag" edge={heartEdge(0.155)} thick={0.06} c={c1} of="patent" />
				<G
					g={keep("heart-piping", () =>
						tube(
							Array.from({ length: 32 }, (_, i): P3 => {
								const [x, y] = heartEdge(0.156)(i / 32);
								return [x, y, 0];
							}),
							{ r: 0.012, sides: 6, steps: 64, closed: true },
						),
					)}
					c={darker(c1, 0.25)}
					of="leather"
				/>
				<Bead p={[0, 0.075, 0.06]} r={0.02} c={GOLD} of="metal" />
			</>
		),
	},
	"bag-lantern": {
		at: "hand",
		draw: () => (
			<group position={[0, -0.02, 0]}>
				<G
					g={keep("lamp-ring", () => hoop((a) => [Math.sin(a) * 0.045, -0.01 + Math.cos(a) * 0.045, 0], 0.009, { n: 14, steps: 24 }))}
					c={GOLD}
					of="metal"
				/>
				{/* A pitched roof, four corner posts round the light, and a base. */}
				<M c={GOLD} of="metal" p={[0, -0.105, 0]} r={[0, Math.PI / 4, 0]}>
					<cylinderGeometry args={[0.03, 0.155, 0.09, 4]} />
				</M>
				<G g={block("lamp-glow", 0.074, 0.105, 0.074, { soft: 0.25 })} p={[0, -0.26, 0]} c="#fbe9a8" of="lit" />
				{[-1, 1].flatMap((x) =>
					[-1, 1].map((z) => (
						<M key={`${x}${z}`} c={GOLD} of="metal" p={[x * 0.085, -0.26, z * 0.085]}>
							<boxGeometry args={[0.022, 0.22, 0.022]} />
						</M>
					)),
				)}
				{[-0.15, -0.375].map((y) => (
					<G key={y} g={block("lamp-plate", 0.108, 0.014, 0.108, { soft: 0.2 })} p={[0, y, 0]} c={GOLD} of="metal" />
				))}
				{[0, 1, 2, 3].map((i) => (
					<group key={i} rotation={[0, (i * Math.PI) / 2, 0]}>
						<M c={GOLD} of="metal" p={[0, -0.26, 0.085]}>
							<boxGeometry args={[0.16, 0.012, 0.012]} />
						</M>
					</group>
				))}
			</group>
		),
	},
	"bag-basket": {
		at: "hand",
		draw: () => {
			const side = (u: number, v: number, k = 1): P3 => [
				Math.sin(u * TAU) * (0.13 + 0.055 * v) * k,
				-0.36 + v * 0.17,
				Math.cos(u * TAU) * (0.105 + 0.045 * v) * k,
			];
			return (
				<>
					<G
						g={keep("basket", () =>
							grid(
								48,
								12,
								(u, v) =>
									side(
										u,
										Math.max(0, (v - 0.1) / 0.9),
										v < 0.1 ? v / 0.1 : 1 + 0.03 * Math.sin(u * TAU * 16 + Math.round(v * 12) * Math.PI) * Math.min(1, v * 6),
									),
								{ closed: true },
							),
						)}
						c="#c9a26b"
						of="straw"
					/>
					{/* A plaited rim, and a handle of the same. */}
					{[0, 1].map((k) => (
						<G
							key={k}
							g={keep(`basket-rim${k}`, () =>
								hoop(
									(a) => {
										const w = Math.sin(a * 9 + k * Math.PI);
										const [x, y, z] = side(a / TAU, 1, 1.02 + 0.03 * w);
										return [x, y + 0.012 * Math.cos(a * 9 + k * Math.PI), z];
									},
									0.014,
									{ n: 54, steps: 90, sides: 5 },
								),
							)}
							c={k ? "#b0894f" : "#c9a26b"}
							of="straw"
						/>
					))}
					<G
						g={keep("basket-handle", () =>
							tube(
								Array.from({ length: 11 }, (_, i): P3 => {
									const a = (i / 10) * Math.PI;
									return [Math.cos(a) * 0.18, -0.19 + Math.sin(a) * 0.19, 0];
								}),
								{ r: 0.017, sides: 7, steps: 40, grooves: [2, 0.4], twist: 6 },
							),
						)}
						c="#b0894f"
						of="straw"
					/>
					{(
						[
							["#f6b6c8", -0.085, 0.03, 0.4],
							["#bfe3f0", 0.01, 0.055, -0.2],
							["#f4cd4b", 0.095, 0.02, -0.5],
							["#f4cd4b", -0.03, -0.055, 0.3],
							["#f6b6c8", 0.065, -0.06, -0.3],
						] as const
					).map(([c, x, z, t]) => (
						<group key={x} position={[x, -0.175, z]} rotation={[z * 4, 0, t]}>
							<Ball r={0.052} s={[1, 1.32, 1]} c={c} of="plastic" />
							<G
								g={keep("egg-band", () =>
									hoop((a) => [Math.sin(a) * 0.0505, 0.012 + 0.006 * Math.sin(a * 8), Math.cos(a) * 0.0505], 0.005, {
										n: 32,
										steps: 40,
										sides: 4,
									}),
								)}
								c="#ffffff"
								of="plastic"
							/>
						</group>
					))}
				</>
			);
		},
	},
	"bag-earthtote": {
		at: "hand",
		draw: (c1) => (
			<Tote c={c1}>
				{[0, 1].map((k) => (
					<group key={k} rotation={[0, k * Math.PI, 0]}>
						<G g={leaf()} s={[0.17, 0.17, 0.1]} p={[-0.05, -0.41, 0.07]} r={[0, 0, -0.55]} c="#2f9e6b" of="canvas" />
					</group>
				))}
			</Tote>
		),
	},
};
export const BAGS_3D = new Set(Object.keys(BAGS));
export const bagPlace = (item: string | undefined): BagPlace | null => (item ? (BAGS[item]?.at ?? null) : null);
export function Bag({ item, c1, d, out }: { item: string; c1: string; d: Dims3; out: number }) {
	const bag = BAGS[item];
	return bag?.draw(c1, d, out) ?? null;
}

/** A bag on a long strap: over one shoulder, across to the other hip. `wide` is how far her skirt stands out there. */
export function HipBag({ item, c1, d, out, wide }: { item: string; c1: string; d: Dims3; out: number; wide: number }) {
	const a = 0.92;
	const hip = onBody(d, out + 0.07 + wide)(a, 1.0);
	return (
		<>
			<G
				g={strap(
					"hip",
					d,
					out,
					[
						[-1.25, 1.6],
						[-0.75, 1.535],
						[-0.3, 1.41],
						[0.2, 1.27],
						[0.62, 1.15],
						[1.0, 1.08],
						[1.6, 1.07],
						[2.2, 1.12],
						[2.8, 1.24],
						[3.4, 1.4],
						[3.95, 1.53],
						[4.45, 1.6],
					],
					0.02,
					true,
				)}
				c={darker(c1, 0.2)}
				of="leather"
			/>
			<group position={[hip[0], 0.985, hip[2]]} rotation={[0, a * 0.72, 0]}>
				<Bag item={item} c1={c1} d={d} out={out} />
			</group>
		</>
	);
}
