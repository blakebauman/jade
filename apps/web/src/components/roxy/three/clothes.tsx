import { ARM_LEN, armBend, type Dims3, dimsKey, onBody, Y } from "./body.tsx";
import { bump, emblem, grid, heartEdge, hoop, keep, type P3, pad, roundEdge, smooth, starEdge, stitches, tube } from "./sculpt.ts";
import { Ball, darker, fabric, G, lighter, M, type Pattern, Ring } from "./shapes.tsx";
import type { SurfaceName } from "./surface.ts";

/**
 * 3D clothes, cut and sewn rather than painted on: each is a shell shaped round the body with its own folds, edged and
 * finished with what a real one has (a ribbed neck, a placket, pockets, a waistband). Most are described by a few
 * numbers and built by the same tailoring: `Shell` for bodies, `SetSleeve`, `Skirt`, `TrouserLeg` and `Seat`. Tops,
 * dresses and jackets go on the torso; sleeves go on the arms and trousers and socks on the legs, so they move with
 * the limbs. Shoes are in `shoes.tsx`.
 */

export type Wear = { c1: string; c2: string };
/** How far a garment stands off the skin, all round and up and down it. */
type Fit = (a: number, y: number) => number;

const GOLD = "#e8b93c";
const TAU = Math.PI * 2;
const HALF = Math.PI / 2;
const LEG_LEN = Y.hip - Y.ankle;
/** How far round from the front, whichever way: 0 at the front, π behind. */
const turn = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

// ── Specs ──

type TopSpec = {
	sleeve: number;
	of?: SurfaceName;
	neck?: "crew" | "tank" | "collar" | "stand" | "roll";
	pattern?: Pattern;
	/** Where the hem sits: above the waist, on the hips, or a tunic over them. */
	hem?: "crop" | "tunic";
	motif?: "star" | "heart" | "planet";
	buttons?: "front" | "placket" | "frogs";
	/** A jumper: thick, with ribbed neck, hem and cuffs, and bands knitted across the chest. */
	knit?: "zigzag" | "lights" | "snow";
	frills?: boolean;
	/** Fixed colours, for holiday pieces drawn in their own palette. */
	fixed?: Wear;
};

const TOPS: Record<string, TopSpec> = {
	"top-tee": { sleeve: 0.45 },
	"top-stripes": { sleeve: 0.45, pattern: "stripes" },
	"top-tank": { sleeve: 0, neck: "tank" },
	"top-long": { sleeve: 1 },
	"top-crop": { sleeve: 0.45, hem: "crop" },
	"top-polo": { sleeve: 0.45, neck: "collar", buttons: "placket" },
	"top-ruffle": { sleeve: 0, neck: "tank", frills: true },
	"top-star": { sleeve: 0.45, motif: "star" },
	"top-heart": { sleeve: 0.45, motif: "heart" },
	"top-hoodie": { sleeve: 1 },
	"top-sweater": { sleeve: 1, knit: "zigzag" },
	"top-sequin": { sleeve: 0, neck: "tank", of: "sequin" },
	"top-lunar": { sleeve: 1, of: "satin", neck: "stand", buttons: "frogs" },
	"top-holi": { sleeve: 1, hem: "tunic", pattern: "splash" },
	"top-passover": { sleeve: 0.45, of: "canvas", neck: "collar", buttons: "front" },
	"top-earth": { sleeve: 0.45, motif: "planet", fixed: { c1: "#3d74c9", c2: "#8cc152" } },
	"top-flannel": { sleeve: 1, pattern: "check", neck: "collar", buttons: "front", fixed: { c1: "#b5452a", c2: "#2b2b33" } },
	"top-hanukkah": { sleeve: 1, knit: "lights", fixed: { c1: "#3d74c9", c2: "#e8e2f0" } },
	"top-xmas": { sleeve: 1, knit: "snow" },
	"top-kente": { sleeve: 0.45, pattern: "kente", fixed: { c1: "#e0a526", c2: "#2f9e6b" } },
};

type BottomSpec = {
	kind: "pants" | "shorts" | "skirt" | "pleats" | "tutu";
	of: SurfaceName;
	tight?: boolean;
	pockets?: boolean;
	bib?: boolean;
};
const BOTTOMS: Record<string, BottomSpec> = {
	"bottom-jeans": { kind: "pants", of: "denim" },
	"bottom-leggings": { kind: "pants", of: "cotton", tight: true },
	"bottom-shorts": { kind: "shorts", of: "canvas" },
	"bottom-skirt": { kind: "skirt", of: "cotton" },
	"bottom-pleated": { kind: "pleats", of: "cotton" },
	"bottom-cargo": { kind: "pants", of: "canvas", pockets: true },
	"bottom-overalls": { kind: "pants", of: "denim", bib: true },
	"bottom-tutu": { kind: "tutu", of: "petal" },
};

/** A band of a skirt in another colour or print, from and to how far down it (0 at the waist, 1 at the hem). */
type Band = { from: number; to: number; c: "c1" | "c2" | "light" | "gold"; pattern?: Pattern; repeat?: [number, number] };
type DressSpec = {
	/** Sleeve length down the arm; `puff` is a gathered cap instead. */
	sleeve: number;
	puff?: boolean;
	/** Hem height: knee is ~0.55, floor ~0.15. */
	hem: number;
	flare: number;
	of?: SurfaceName;
	skirtOf?: SurfaceName;
	/** How many folds it hangs in and how deep. */
	folds?: [number, number];
	/** Print on the skirt; the bodice is plain. */
	skirt?: Pattern;
	repeat?: [number, number];
	bands?: Band[];
	tiers?: boolean;
	sash?: boolean;
	pants?: boolean;
	neck?: "crew" | "tank" | "stand" | "vee";
	extra?: "panel" | "blossom" | "front" | "leaf" | "beads" | "dupatta";
};
const DRESSES: Record<string, DressSpec> = {
	"dress-simple": { sleeve: 0.4, hem: 0.62, flare: 0.16 },
	"dress-sun": { sleeve: 0, hem: 0.6, flare: 0.2, neck: "tank", bands: [{ from: 0.86, to: 1, c: "c2" }] },
	"dress-stripe": { sleeve: 0.4, hem: 0.62, flare: 0.16, skirt: "stripes", repeat: [1, 5] },
	"dress-dots": { sleeve: 0.4, hem: 0.62, flare: 0.18, skirt: "dots", repeat: [13, 4] },
	"dress-tiered": { sleeve: 0, hem: 0.5, flare: 0.28, neck: "tank", tiers: true },
	"dress-jumpsuit": { sleeve: 0, hem: 1, flare: 0, neck: "tank", pants: true },
	"dress-party": {
		sleeve: 0.25,
		puff: true,
		hem: 0.5,
		flare: 0.32,
		of: "satin",
		skirtOf: "sequin",
		skirt: "dots",
		repeat: [22, 8],
		sash: true,
	},
	"dress-gown": { sleeve: 0, hem: 0.12, flare: 0.5, neck: "tank", of: "satin", extra: "panel", folds: [12, 0.035] },
	"dress-newyear": { sleeve: 0, hem: 0.58, flare: 0.22, neck: "tank", of: "satin", skirtOf: "sequin", skirt: "dots", repeat: [20, 7] },
	"dress-qipao": { sleeve: 0.25, hem: 0.35, flare: 0.04, of: "satin", neck: "stand", extra: "blossom", folds: [3, 0.006] },
	"dress-valentine": { sleeve: 0.4, puff: true, hem: 0.58, flare: 0.24, skirt: "hearts", repeat: [8, 2] },
	"dress-abaya": { sleeve: 1, hem: 0.14, flare: 0.16, neck: "stand", extra: "front", folds: [9, 0.018] },
	"dress-spring": { sleeve: 0.4, hem: 0.6, flare: 0.2, skirt: "flowers", repeat: [8, 2] },
	"dress-easter": {
		sleeve: 0.25,
		puff: true,
		hem: 0.58,
		flare: 0.24,
		bands: [{ from: 0.7, to: 0.88, c: "c1", pattern: "zigzag", repeat: [12, 1] }],
	},
	"dress-kaftan": {
		sleeve: 0.7,
		hem: 0.16,
		flare: 0.22,
		of: "satin",
		neck: "vee",
		folds: [9, 0.02],
		bands: [{ from: 0.9, to: 0.97, c: "gold" }],
	},
	"dress-pumpkin": { sleeve: 0, hem: 0.62, flare: 0.36, neck: "tank", extra: "leaf", folds: [10, 0.055] },
	"dress-dia": {
		sleeve: 0.25,
		puff: true,
		hem: 0.5,
		flare: 0.3,
		extra: "beads",
		bands: [{ from: 0.6, to: 0.95, c: "c1", pattern: "splash", repeat: [9, 1] }],
	},
	"dress-lehenga": {
		sleeve: 0.3,
		hem: 0.12,
		flare: 0.5,
		of: "satin",
		skirt: "dots",
		repeat: [24, 12],
		extra: "dupatta",
		folds: [14, 0.03],
		bands: [{ from: 0.86, to: 1, c: "gold" }],
	},
};

type OuterSpec = {
	kind: "open" | "closed" | "cape";
	of: SurfaceName;
	sleeve: number;
	hem: number;
	/** Quilted into this many rolls. */
	quilt?: boolean;
	style: "denim" | "cardigan" | "raincoat" | "puffer" | "blazer" | "cape" | "bat";
};
const OUTER: Record<string, OuterSpec> = {
	"outer-denim": { kind: "open", of: "denim", sleeve: 1, hem: 0.96, style: "denim" },
	"outer-cardigan": { kind: "open", of: "knit", sleeve: 1, hem: 0.88, style: "cardigan" },
	"outer-raincoat": { kind: "closed", of: "plastic", sleeve: 1, hem: 0.72, style: "raincoat" },
	"outer-puffer": { kind: "open", of: "nylon", sleeve: 1, hem: 0.95, quilt: true, style: "puffer" },
	"outer-blazer": { kind: "open", of: "canvas", sleeve: 1, hem: 0.9, style: "blazer" },
	"outer-cape": { kind: "cape", of: "satin", sleeve: 0, hem: 0.35, style: "cape" },
	"outer-bat": { kind: "cape", of: "satin", sleeve: 0, hem: 0.4, style: "bat" },
	"outer-vest": { kind: "open", of: "nylon", sleeve: 0, hem: 0.95, quilt: true, style: "puffer" },
};

export const CLOTHES_3D = new Set([...Object.keys(TOPS), ...Object.keys(BOTTOMS), ...Object.keys(DRESSES), ...Object.keys(OUTER)]);

// ── Modelled pieces ──

/** A thick band round the body between two heights, rounded top and bottom: a ribbed hem, a waistband. */
const beltGeo = (d: Dims3, y0: number, y1: number, extra: number, thick: number) =>
	keep(`belt${dimsKey(d)}${y0}${y1}${extra}${thick}`, () =>
		grid(
			34,
			6,
			(u, v) => {
				const b = (v - 0.5) * Math.PI;
				const y = (y0 + y1) / 2 + ((y1 - y0) / 2) * Math.sign(Math.sin(b)) * Math.abs(Math.sin(b)) ** 0.7;
				return onBody(d, extra - thick + thick * Math.abs(Math.cos(b)) ** 0.45)(u * TAU, y);
			},
			{ closed: true },
		),
	);

/** The same round a sleeve or trouser leg: `r` out from the limb's middle, following an arm's bend. */
const cuffGeo = (r: number, y0: number, y1: number, thick: number, arm: boolean) =>
	keep(`cuff${r}${y0}${y1}${thick}${arm}`, () =>
		grid(
			20,
			6,
			(u, v) => {
				const b = (v - 0.5) * Math.PI;
				const y = (y0 + y1) / 2 + ((y1 - y0) / 2) * Math.sign(Math.sin(b)) * Math.abs(Math.sin(b)) ** 0.7;
				const k = r - thick + thick * Math.abs(Math.cos(b)) ** 0.45;
				return [Math.sin(u * TAU) * k, y, Math.cos(u * TAU) * k + (arm ? armBend(y) : 0)];
			},
			{ closed: true },
		),
	);

/** How far a sweatshirt's body stands off the skin: it blouses over its ribbed hem and creases above it. */
const SWEAT = (a: number, y: number) =>
	0.072 +
	0.02 * bump(y, 1.065, 0.05) +
	0.011 * Math.sin(a * 5 + y * 26) * bump(y, 1.12, 0.08) +
	0.012 * Math.sin(Math.abs(a) * 3 - y * 44) * bump(y, 1.38, 0.08) * Math.abs(Math.sin(a)) ** 1.5;

/** Creases sit in their own shade. */
const creased = (fold: number) => Math.max(0.55, Math.min(1, 0.95 + fold * 32));

/** Somewhere on a garment, and the way out from it, for stitching. */
const onCloth = (d: Dims3, extra: number | ((a: number, y: number) => number)) => {
	const at = onBody(d, extra);
	return (a: number, y: number): { p: P3; n: P3 } => {
		const n: P3 = [Math.sin(a) * d.depth, 0, Math.cos(a)];
		const l = Math.hypot(...n);
		return { p: at(a, y), n: [n[0] / l, 0, n[2] / l] };
	};
};

function Hoodie({ d, c1, under }: { d: Dims3; c1: string; under: boolean }) {
	const k = `${dimsKey(d)}${under}`;
	// Taken in enough to go under a jacket, but still over a waistband.
	const extra = under ? (a: number, y: number) => Math.min(0.073, SWEAT(a, y)) : SWEAT;
	const at = onBody(d, extra);
	const out = under ? 0.05 : 0.072;
	const shell = keep(`hoodie${k}`, () =>
		grid(44, 20, (u, v) => at(u * TAU, 1.0 + v * (Y.neck - 0.02 - 1.0)), {
			closed: true,
			shade: (u, v) => {
				const y = 1.0 + v * (Y.neck - 0.02 - 1.0);
				return creased(SWEAT(u * TAU, y) - 0.072 - 0.02 * bump(y, 1.065, 0.05));
			},
		}),
	);
	// The pocket: a trapezium across the front, its slanted sides left open for hands.
	const pocketAt = (s: number, t: number): P3 => {
		const y = 1.14 + t * 0.085;
		return at(s * (0.62 - 0.1 * smooth(-0.2, 1, t)), y);
	};
	const pocket = keep(`hoodie-pocket${k}`, () => pad(pocketAt, 0.02, { round: 0.06, puff: 0.5 }));
	const cloth = (s: number, t: number) => {
		const [x, y, z] = pocketAt(s, t);
		const l = Math.hypot(x, z / d.depth ** 2);
		const n: P3 = [x / l, 0, z / d.depth ** 2 / l];

		return { p: [x + n[0] * 0.021, y, z + n[2] * 0.021] as P3, n };
	};
	const seams = [
		keep(`hoodie-pocket-top${k}`, () => stitches((t) => cloth(-0.82 + t * 1.64, 0.76), 0.34)),
		...[-1, 1].map((s) =>
			keep(`hoodie-pocket-side${s}${k}`, () => stitches((t) => cloth(s * 0.8, (s < 0 ? 1 : -1) * (0.8 - t * 1.6)), 0.15, { steps: 8 })),
		),
	];
	// The hood, down: a thick fold round the neck, open at the throat, with the rest of it lying on her back.
	const fold = keep(`hoodie-fold${k}`, () =>
		tube(
			[
				[0.03, 1.545, 0.26 * d.depth + out * 0.9],
				[0.13, 1.6, 0.22 * d.depth + out * 0.7],
				[0.245, 1.665, 0.06],
				[0.225, 1.7, -0.13],
				[0.1, 1.71, -0.25],
				[-0.1, 1.71, -0.25],
				[-0.225, 1.7, -0.13],
				[-0.245, 1.665, 0.06],
				[-0.13, 1.6, 0.22 * d.depth + out * 0.7],
				[-0.03, 1.545, 0.26 * d.depth + out * 0.9],
			],
			{
				r: (t) => (0.05 + 0.034 * Math.sin(Math.PI * t) ** 1.3) * Math.min(1, Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * 6 + 0.25),
				h: (t) => (0.042 + 0.03 * Math.sin(Math.PI * t) ** 1.3) * Math.min(1, Math.sin(Math.PI * t) * 6 + 0.25),
				sides: 10,
				steps: 32,
			},
		),
	);
	const sack = keep(`hoodie-sack${k}`, () =>
		grid(
			20,
			12,
			(u, v) => {
				const a = u * TAU;
				const b = (v - 0.5) * Math.PI;
				const w = 0.31 * (0.55 + 0.45 * smooth(0, 0.65, v));
				const crease = 1 - 0.06 * bump(Math.sin(a), 0, 0.12) * smooth(0.95, 0.4, v);
				return [
					Math.sin(a) * Math.cos(b) * w * crease,
					1.565 + Math.sin(b) * 0.16,
					-0.235 * d.depth - out - 0.045 + Math.cos(a) * Math.cos(b) * 0.095 * crease,
				];
			},
			{ closed: true },
		),
	);
	const cord = (s: number) =>
		keep(`hoodie-cord${s}${k}`, () => {
			const p = (a: number, y: number, o: number): P3 => {
				const q = onBody(d, (aa, yy) => extra(aa, yy) + o)(a, y);
				return q;
			};
			return tube([p(s * 0.2, 1.555, 0.0), p(s * 0.23, 1.525, 0.026), p(s * 0.22, 1.45, 0.014), p(s * 0.235, 1.37, 0.012)], {
				r: 0.0125,
				sides: 8,
				steps: 14,
				twist: 3,
				grooves: [3, 0.25],
			});
		});
	const tip = (s: number) => onBody(d, (a, y) => extra(a, y) + 0.012)(s * 0.236, 1.35);
	const eye = (s: number) => onBody(d, (a, y) => extra(a, y) + 0.004)(s * 0.2, 1.548);
	return (
		<>
			<G g={shell} c={c1} of="fleece" />
			<G g={beltGeo(d, 0.955, 1.04, out - 0.004, 0.028)} c={darker(c1, 0.08)} of="rib" />
			{/* Under a jacket the pocket would only show through it. */}
			{!under && <G g={pocket} c={darker(c1, 0.16)} of="fleece" />}
			{(under ? [] : seams).map((g, i) => (
				<G key={i} g={g} c={darker(c1, 0.16)} of="tack" />
			))}
			<G g={fold} c={darker(c1, 0.1)} of="fleece" />
			<G g={sack} c={darker(c1, 0.1)} of="fleece" />
			{[-1, 1].map((s) => (
				<group key={s}>
					<Ring r={0.017} tube={0.007} p={eye(s)} rot={[-0.35, s * 0.2, 0]} c="#c9ccd2" of="metal" seg={12} />
					<G g={cord(s)} c="#f7f3ea" of="cotton" />
					<M c="#c9ccd2" of="metal" p={tip(s)} r={[-0.1, 0, s * 0.05]}>
						<capsuleGeometry args={[0.013, 0.022, 4, 10]} />
					</M>
				</group>
			))}
		</>
	);
}

/** A long sleeve of soft jersey: roomy, creased inside the elbow, gathered into a ribbed cuff. */
function SweatSleeve({ r, c, slim, side }: { r: number; c: string; slim: boolean; side: number }) {
	const out = slim ? 0.03 : 0.045;
	const end = -ARM_LEN + 0.045;
	const top = r * 0.6;
	const folds = (a: number, y: number) =>
		0.014 * Math.sin(y * 72 + Math.cos(a) * 1.8) * bump(y, -0.27, 0.085) * (0.55 + 0.45 * Math.cos(a + side * 0.5)) +
		0.007 * Math.sin(a * 5 + y * 34) * bump(y, end + 0.09, 0.06) +
		0.006 * Math.sin(y * 60 - side * Math.sin(a) * 3) * bump(y, -0.08, 0.06);
	const g = keep(`sweat-sleeve${r}${slim}${side}`, () =>
		grid(
			20,
			22,
			(u, v) => {
				const a = u * TAU;
				const y = end + v * (top - end);
				const R = r + out;
				const dome = Math.sqrt(Math.max(0, 1 - Math.max(0, (y - (top - R)) / R) ** 2));
				const fold = folds(a, y) + 0.018 * bump(y, end + 0.055, 0.04) - 0.012 * smooth(-0.1, -0.4, y);
				const k = Math.max(0.001, (R + fold) * dome);
				// The shoulder rolls in over the body instead of standing beside it.
				return [Math.sin(a) * k - side * 0.05 * smooth(-0.16, top, y), y, Math.cos(a) * k * (1 - 0.06 * smooth(-0.1, top, y)) + armBend(y)];
			},
			{ closed: true, shade: (u, v) => creased(folds(u * TAU, end + v * (top - end))) },
		),
	);
	return (
		<>
			<G g={g} c={c} of="fleece" />
			<G g={cuffGeo(r + (slim ? 0.022 : 0.03), end - 0.055, end + 0.03, 0.024, true)} c={darker(c, 0.08)} of="rib" />
		</>
	);
}

/** One leg of a pair of jeans: straight, creased at the knee, turned up over the shoe, stitched down the outside. */
function JeansLeg({ d, side, c }: { d: Dims3; side: number; c: string }) {
	const r = d.leg + 0.043;
	const end = -LEG_LEN + 0.065;
	const folds = (a: number, y: number) =>
		0.011 * Math.sin(y * 66 + Math.cos(a - side * 0.6) * 2.4) * bump(y, -0.43, 0.07) * (0.7 + 0.3 * Math.cos(a - side)) +
		0.011 * Math.sin(y * 74 - Math.cos(a + side) * 2.4) * bump(y, end + 0.13, 0.055) +
		0.008 * Math.sin(y * 48 + Math.sin(a * side) * 4) * bump(y, -0.06, 0.07) * Math.max(0, Math.cos(a));
	const at = (a: number, y: number): P3 => {
		const fold =
			folds(a, y) +
			0.006 * bump(y, -0.4, 0.05) * Math.max(0, Math.cos(a)) -
			0.012 * bump(y, -0.5, 0.12) * Math.max(0, -Math.cos(a)) -
			0.01 * smooth(-0.05, -0.35, y) +
			0.006 * smooth(-0.55, end, y);
		const k = r + fold;
		return [Math.sin(a) * k, y, Math.cos(a) * k];
	};
	const g = keep(`jeans-leg${d.leg}${side}`, () =>
		grid(20, 26, (u, v) => at(u * TAU, end + v * (0.05 - end)), {
			closed: true,
			shade: (u, v) => creased(folds(u * TAU, end + v * (0.05 - end))),
		}),
	);
	const seam = (a: number) =>
		keep(`jeans-seam${d.leg}${side}${a}`, () =>
			stitches((t) => ({ p: at(a, end + 0.08 + t * (-0.02 - end - 0.08)), n: [Math.sin(a), 0, Math.cos(a)] }), 0.68, { steps: 26 }),
		);
	const turn = r + 0.014;
	const hem = keep(`jeans-hem${d.leg}`, () =>
		stitches(
			(t) => ({
				p: [Math.sin(t * TAU) * (turn + 0.001), end + 0.058, Math.cos(t * TAU) * (turn + 0.001)],
				n: [Math.sin(t * TAU), 0, Math.cos(t * TAU)],
			}),
			1,
			{ steps: 30 },
		),
	);
	const felled = keep(`jeans-fell${d.leg}${side}`, () =>
		tube(
			Array.from({ length: 9 }, (_, i) => {
				const y = 0.02 + (i / 8) * (end + 0.08 - 0.02);
				const [x, yy, z] = at(side * 1.18, y);
				return [x, yy, z] as P3;
			}),
			{ r: 0.008, h: 0.005, sides: 6, steps: 24, up: (_, p) => p.clone().setY(0) },
		),
	);
	const turned = lighter(c, 0.3);
	return (
		<>
			<G g={g} c={c} of="denim" />
			<G g={felled} c={darker(c, 0.12)} of="denim" />
			<G g={seam(side * 1.02)} c={c} of="stitch" />
			<G g={cuffGeo(turn, end - 0.012, end + 0.075, 0.022, false)} c={turned} of="denim" />
			<G g={hem} c={turned} of="stitch" />
		</>
	);
}

/** The top of a pair of jeans: waistband and loops, a fly and button, curved front pockets and patch pockets behind. */
const SEAT_LOW = Y.hip - 0.095;
/** The rows of a seat up to `top`, closest together where it rounds under. */
const seatRows = (top: number) =>
	[
		...[1, 0.8, 0.6, 0.4, 0.2].map((t) => Y.hip - 0.095 * Math.sin(t * HALF)),
		...[0, 0.25, 0.5, 0.75, 1].map((t) => Y.hip + t * (top - Y.hip)),
	].map((y) => (y - SEAT_LOW) / (top - SEAT_LOW));
/** A seat below the hips: it rounds under, as the body does, and ends inside the two legs. */
function under(d: Dims3, at: (a: number, y: number) => P3, a: number, y: number): P3 {
	if (y >= Y.hip) return at(a, y);
	const [x, , z] = at(a, Y.hip);
	// As round as the body until it's as narrow as the legs, so it stays inside a top's hem.
	const k = at(HALF, y)[0] / at(HALF, Y.hip)[0];
	const wide = Math.max(k, (d.legX + d.leg) / at(HALF, Y.hip)[0]);
	const deep = Math.max(k, (d.leg * 0.95) / at(0, Y.hip)[2]);
	return [x * wide, y - 0.03 * (1 - k) * Math.max(0, 1 - Math.abs(x) / 0.1), z * deep];
}

function JeansSeat({ d, c, covered }: { d: Dims3; c: string; covered: boolean }) {
	const k = dimsKey(d);
	const out = 0.036;
	const at = onBody(d, out);
	const on = onCloth(d, out);
	const shell = keep(`jeans-seat${k}`, () =>
		grid(40, 0, (u, v) => under(d, at, u * TAU, SEAT_LOW + v * (Y.waist - 0.02 - SEAT_LOW)), {
			closed: true,
			vs: seatRows(Y.waist - 0.02),
		}),
	);
	const band = [Y.waist - 0.075, Y.waist - 0.005] as const;
	const patch = (s: number) =>
		keep(`jeans-back${s}${k}`, () =>
			pad(
				(x, t) => at(Math.PI - s * 0.5 - x * (0.27 - 0.05 * smooth(0.3, -1, t)), 1.07 + t * 0.085 - (t < 0 ? 0.02 * (1 - Math.abs(x)) : 0)),
				0.012,
				{ round: 0.1 },
			),
		);
	const line = (name: string, f: (t: number) => { p: P3; n: P3 }, len: number) => keep(`jeans-${name}${k}`, () => stitches(f, len));
	const front = (s: number) =>
		line(`front${s}`, (t) => on(s * (0.55 + 0.62 * Math.sin(t * HALF)), Y.waist - 0.08 - 0.13 * (1 - Math.cos(t * HALF))), 0.24);
	const fly = line(
		"fly",
		(t) => on(0.17 * Math.cos(Math.max(0, t - 0.6) * 2.5 * HALF), Y.waist - 0.08 - 0.19 * Math.min(1, t / 0.85)),
		0.22,
	);
	return (
		<>
			<G g={shell} c={c} of="denim" />
			<G g={beltGeo(d, band[0], band[1], out + 0.012, 0.022)} c={darker(c, 0.05)} of="denim" />
			{(covered ? [] : [0.62, -0.62, 2.0, -2.0, Math.PI]).map((a) => (
				<G
					key={a}
					g={keep(`jeans-loop${a}${k}`, () =>
						pad((x, t) => onBody(d, out + 0.012)(a + x * 0.05, (band[0] + band[1]) / 2 + t * 0.045), 0.012, { round: 0.1 }),
					)}
					c={darker(c, 0.12)}
					of="denim"
				/>
			))}
			{[-1, 1].map((s) => (
				<group key={s}>
					<G g={patch(s)} c={darker(c, 0.05)} of="denim" />
					<G g={front(s)} c={c} of="stitch" />
				</group>
			))}
			<G g={fly} c={c} of="stitch" />
			{!covered && (
				<M c="#c98d4b" of="metal" p={onBody(d, out + 0.014)(0, (band[0] + band[1]) / 2)} r={[HALF, 0, 0]}>
					<cylinderGeometry args={[0.02, 0.022, 0.014, 16]} />
				</M>
			)}
		</>
	);
}

// ── Tailoring ──

/** Where a neckline runs, by how far round from the front. */
const NECKS: Record<string, (t: number) => number> = {
	crew: (t) => 1.652 - 0.036 * smooth(1.3, 0, t),
	tank: (t) => 1.64 - 0.14 * smooth(1.45, 0.1, t) - 0.055 * smooth(1.7, 3.1, t),
	collar: (t) => 1.65 - 0.05 * smooth(0.7, 0, t),
	stand: () => 1.654,
	roll: () => 1.65,
	vee: (t) => 1.652 - 0.19 * Math.max(0, 1 - t / 0.75),
};

/** Soft jersey: close at the chest, easy at the waist, with a few creases where it hangs. */
const EASY: Fit = (a, y) =>
	0.05 +
	0.012 * bump(y, 1.0, 0.07) +
	0.007 * Math.sin(a * 4 + y * 22) * bump(y, 1.1, 0.09) +
	0.009 * Math.sin(Math.abs(Math.sin(a)) * 5 - y * 42) * bump(y, 1.4, 0.07) * Math.abs(Math.sin(a)) ** 1.6;
/** The same garment drawn in to the base of the neck, so a neckline is a neck wide rather than a shoulder wide. */
const closed =
	(fit: Fit): Fit =>
	(a, y) =>
		fit(a, y) * (1 - 0.72 * smooth(1.56, 1.65, y));
/** Everything on her front that a jacket goes over is taken in, so nothing pokes through. */
const taken =
	(fit: Fit): Fit =>
	(a, y) =>
		Math.min(0.056, fit(a, y));

type ShellProps = {
	id: string;
	d: Dims3;
	fit: Fit;
	y0: number;
	neck?: keyof typeof NECKS;
	/** How far round from the front it's left open, each side. */
	open?: number;
	c: string;
	of: SurfaceName;
	map?: ReturnType<typeof fabric>;
	rows?: number;
	/** The hem's own shape, by angle. */
	hem?: (a: number) => number;
};
/** The body of a garment, from its hem to its neckline, turned in at every edge so it has thickness. */
function Shell({ id, d, fit, y0, neck = "crew", open = 0, c, of, map, rows = 14, hem }: ShellProps) {
	const at = onBody(d, closed(fit));
	const line = NECKS[neck]!;
	const g = keep(`shell${id}${dimsKey(d)}${y0}${neck}${open}`, () => {
		const spot = (u: number, v: number) => {
			const a = open + u * (TAU - 2 * open);
			const low = hem ? hem(a) : y0;
			return { a, y: low + Math.max(0, (v - 0.03) / 0.97) * (line(turn(a)) - low) };
		};
		return grid(
			0,
			0,
			(u, v) => {
				const { a, y } = spot(u, v);
				// Tucked back to the skin at the hem, and down each side of an open front.
				if (v < 0.02 || (open && (u < 0.004 || u > 0.996))) return onBody(d, 0.022)(a, y);
				return at(a, y);
			},
			{
				closed: !open,
				us: open
					? [0, 0.005, ...Array.from({ length: 35 }, (_, i) => 0.02 + (i / 34) * 0.96), 0.995, 1]
					: Array.from({ length: 41 }, (_, i) => i / 40),
				vs: [0, 0.03, ...Array.from({ length: rows }, (_, i) => 0.03 + ((i + 1) / rows) * 0.97)],
				shade: (u, v) => {
					const { a, y } = spot(u, v);
					return creased((fit(a, y) - (fit(a, y + 0.03) + fit(a, y - 0.03)) / 2) * 1.6);
				},
				print: (u, v) => [spot(u, v).a / TAU, (spot(u, v).y - 0.9) / 0.76],
			},
		);
	});
	return <G g={g} c={c} of={of} {...(map && { map })} />;
}

/** Piping or ribbing round a neckline. */
function NeckBand({
	id,
	d,
	fit,
	neck = "crew",
	c,
	of = "rib",
	r = 0.015,
}: Pick<ShellProps, "id" | "d" | "fit" | "neck" | "c"> & { of?: SurfaceName; r?: number }) {
	const g = keep(`neck${id}${dimsKey(d)}${neck}${r}`, () =>
		hoop((a) => onBody(d, closed(fit))(a, NECKS[neck]!(turn(a)) - 0.004), r, { n: 28, steps: 44 }),
	);
	return <G g={g} c={c} of={of} />;
}

/** A thin rolled hem. */
function RolledHem({ id, d, fit, y, c, of }: { id: string; d: Dims3; fit: Fit; y: number; c: string; of: SurfaceName }) {
	const g = keep(`rolled${id}${dimsKey(d)}${y}`, () => hoop((a) => onBody(d, fit)(a, y), 0.0095, { n: 20, sides: 5 }));
	return <G g={g} c={c} of={of} />;
}

/** A turned-down collar in two halves, meeting at the front in points. */
function Collar({
	id,
	d,
	fit,
	c,
	of,
	drop = 0.046,
	open = 0.1,
	spread = 0.045,
}: {
	id: string;
	d: Dims3;
	fit: Fit;
	c: string;
	of: SurfaceName;
	drop?: number;
	open?: number;
	spread?: number;
}) {
	return [-1, 1].map((side) => (
		<G
			key={side}
			g={keep(`collar${id}${side}${dimsKey(d)}`, () =>
				pad(
					(s, t) => {
						// Past the middle at the back, so the halves overlap instead of leaving a notch.
						const half = (Math.PI + 0.08 - open) / 2;
						const a = side * (open + half) + s * half;
						const front = smooth(1.3, open, turn(a));
						const k = (1 - t) / 2;
						const y = 1.652 - 0.022 * front - k * (drop + spread * front);
						return onBody(
							d,
							(aa, yy) => Math.max(0.03, fit(aa, yy)) + 0.012 + 0.014 * Math.sin(Math.PI * Math.min(1, k * 1.2)) - 0.03 * (1 - k) ** 3,
						)(a, y);
					},
					0.011,
					{ round: 0.05, puff: 0.1 },
				),
			)}
			c={c}
			of={of}
		/>
	));
}

/** A short standing collar, open a little at the front. */
function StandCollar({ id, d, c, of, trim }: { id: string; d: Dims3; c: string; of: SurfaceName; trim?: string }) {
	const at = (a: number, t: number): P3 => {
		const r = 0.158 + 0.008 * (1 - t);
		return [Math.sin(a) * r, 1.622 + t * 0.055, Math.cos(a) * r * 0.9 * (0.9 + d.depth * 0.1)];
	};
	const band = keep(`stand${id}`, () => pad((s, t) => at(Math.PI + s * (Math.PI - 0.1), (t + 1) / 2), 0.012, { round: 0.04, puff: 0 }));
	return (
		<>
			<G g={band} c={c} of={of} />
			{trim && (
				<G
					g={keep(`standtrim${id}`, () =>
						tube(
							Array.from({ length: 15 }, (_, i) => {
								const [x, y, z] = at(0.1 + (i / 14) * (TAU - 0.2), 1);
								return [x * 1.06, y, z * 1.06] as P3;
							}),
							{ r: 0.008, sides: 5, steps: 30 },
						),
					)}
					c={trim}
					of="satin"
				/>
			)}
		</>
	);
}

/** The strip down the front that buttons are sewn to. */
function Placket({
	id,
	d,
	fit,
	from,
	to,
	c,
	of,
	w = 0.09,
	at = 0,
}: {
	id: string;
	d: Dims3;
	fit: Fit;
	from: number;
	to: number;
	c: string;
	of: SurfaceName;
	w?: number;
	at?: number;
}) {
	const g = keep(`placket${id}${dimsKey(d)}`, () =>
		pad((s, t) => onBody(d, fit)(at + s * w, from + ((t + 1) / 2) * (to - from)), 0.008, { round: 0.02, puff: 0 }),
	);
	return <G g={g} c={c} of={of} />;
}

/** A sewn-on button, dished with a rim. */
function Button({
	d,
	fit,
	a = 0,
	y,
	c,
	r = 0.017,
	of = "plastic",
}: {
	d: Dims3;
	fit: Fit;
	a?: number;
	y: number;
	c: string;
	r?: number;
	of?: SurfaceName;
}) {
	const { p, n } = onCloth(d, (aa, yy) => fit(aa, yy) + 0.011)(a, y);
	return (
		<group position={p} rotation={[0, Math.atan2(n[0], n[2]), 0]}>
			<Ball r={r} c={darker(c, 0.1)} of={of} s={[1, 1, 0.3]} />
			<Ring r={r * 0.85} tube={r * 0.24} p={[0, 0, 0.003]} c={c} of={of} seg={12} />
		</group>
	);
}

/** A ribbon lying round the body, rising and falling as `y` says: stripes and zigzags knitted into a jumper. */
const ribbon = (id: string, d: Dims3, fit: Fit, y: (a: number) => number, w: number, n = 96) =>
	keep(`ribbon${id}${dimsKey(d)}`, () =>
		grid(n, 1, (u, v) => onBody(d, (a, yy) => fit(a, yy) + 0.005)(u * TAU, y(u * TAU) + (v - 0.5) * w), { closed: true }),
	);
const zig = (a: number, n: number) => Math.abs((((a / TAU) * n) % 1) * 2 - 1) - 0.5;

/** A sleeve: roomy, creased inside the elbow, its shoulder rolled in over the body. In the arm's own coordinates. */
function SetSleeve({
	id,
	r,
	side,
	len,
	out,
	c,
	of,
	end = "hem",
	bell = 0,
	quilt,
	trim,
}: {
	id: string;
	r: number;
	side: number;
	len: number;
	out: number;
	c: string;
	of: SurfaceName;
	end?: "hem" | "rib" | "turn";
	/** How much wider it gets toward the hand. */
	bell?: number;
	quilt?: boolean;
	trim?: string;
}) {
	const long = len > 0.6;
	const low = -ARM_LEN * len + (end === "rib" ? 0.045 : 0.02) - (long ? 0 : 0.02);
	const top = r * 0.6;
	const folds = (a: number, y: number) =>
		quilt
			? 0.02 * Math.abs(Math.sin((y * Math.PI) / 0.078)) ** 0.6 - 0.008
			: long
				? 0.011 * Math.sin(y * 72 + Math.cos(a) * 1.8) * bump(y, -0.27, 0.085) * (0.55 + 0.45 * Math.cos(a + side * 0.5)) +
					0.005 * Math.sin(y * 60 - side * Math.sin(a) * 3) * bump(y, -0.08, 0.06)
				: 0.005 * Math.sin(a * 3 + y * 40) * bump(y, -0.08, 0.07);
	const R = r + out;
	const at = (a: number, y: number): P3 => {
		const dome = Math.sqrt(Math.max(0, 1 - Math.max(0, (y - (top - R)) / R) ** 2));
		const down = smooth(0, low, y);
		const k = Math.max(0.001, (R + folds(a, y) + bell * down ** 1.5 - (long && !bell ? 0.01 * down : 0)) * dome);
		return [Math.sin(a) * k - side * 0.05 * smooth(-0.16, top, y), y, Math.cos(a) * k * (1 - 0.06 * smooth(-0.1, top, y)) + armBend(y)];
	};
	const rows = quilt ? 34 : long ? 18 : 11;
	const y = (v: number) => low + Math.max(0, (v - 0.03) / 0.97) * (top - low);
	const g = keep(`sleeve${id}${r}${side}`, () =>
		grid(
			0,
			0,
			(u, v) => {
				if (v > 0.02) return at(u * TAU, y(v));
				// Turned in to the arm, so there's no gap to see up.
				return [Math.sin(u * TAU) * r * 0.97, low + 0.004, Math.cos(u * TAU) * r * 0.97 + armBend(low)];
			},
			{
				closed: true,
				us: Array.from({ length: 21 }, (_, i) => i / 20),
				vs: [0, 0.03, ...Array.from({ length: rows }, (_, i) => 0.03 + ((i + 1) / rows) * 0.97)],
				shade: (u, v) => creased(folds(u * TAU, y(v))),
			},
		),
	);
	const edge = R + bell - (long && !bell ? 0.01 : 0);
	return (
		<>
			<G g={g} c={c} of={of} />
			{end === "rib" && <G g={cuffGeo(r + out - 0.014, low - 0.055, low + 0.03, 0.024, true)} c={darker(c, 0.08)} of="rib" />}
			{end === "hem" && (
				<G
					g={keep(`sleeve-hem${id}${r}${side}`, () => hoop((a) => at(a, low + 0.002), 0.009, { n: 14, sides: 5, steps: 22 }))}
					c={trim ?? darker(c, 0.05)}
					of={of}
				/>
			)}
			{end === "turn" && <G g={cuffGeo(edge + 0.006, low, low + 0.075, 0.018, true)} c={darker(c, 0.05)} of={of} />}
		</>
	);
}

/** A gathered cap of a sleeve over a narrow band. */
function PuffSleeve({ r, side, c, of }: { r: number; side: number; c: string; of: SurfaceName }) {
	const low = -0.19;
	const g = keep(`puff${r}${side}`, () =>
		grid(
			36,
			12,
			(u, v) => {
				const a = u * TAU;
				const b = (v - 0.5) * Math.PI;
				const gather = 1 + 0.05 * Math.cos(a * 11) * Math.abs(Math.sin(b)) ** 1.5;
				const k = (r + 0.018 + (r * 0.75 + 0.012) * Math.cos(b) ** 0.75) * gather * (v > 0.99 ? 0.01 : 1);
				return [Math.sin(a) * k - side * 0.045 * v, low + v * 0.27, Math.cos(a) * k];
			},
			{ closed: true, shade: (u, v) => 1 - 0.3 * (0.5 - 0.5 * Math.cos(u * TAU * 11)) * Math.abs(v - 0.5) * 2 },
		),
	);
	return (
		<>
			<G g={g} c={c} of={of} />
			<G g={cuffGeo(r + 0.024, low - 0.022, low + 0.02, 0.018, true)} c={darker(c, 0.08)} of={of} />
		</>
	);
}

type SkirtShape = {
	id: string;
	d: Dims3;
	top: number;
	hem: number;
	r1: number;
	folds: [number, number];
	out?: number;
	knife?: boolean;
	round?: boolean;
};
/** A skirt as a surface: `a` round from the front, `t` from the waist (0) to the hem (1). */
function skirtAt({ d, top, hem, r1, folds: [n, deep], out = 0, knife, round }: SkirtShape) {
	const r0 = onBody(d, 0.045)(HALF, top)[0];
	return (a: number, t: number): P3 => {
		const f = (a / TAU) * n;
		const wave = knife ? (f - Math.floor(f) - 0.5) * 2 : Math.cos(f * TAU + 0.7 * Math.sin(a * 2 + 1));
		const swell = round ? Math.sin(t * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) : t ** 0.92;
		// Over the hips first, then out.
		const k =
			Math.max(r0 + (r1 - r0) * swell, onBody(d, 0.05)(HALF, Math.max(Y.hip, top - t * (top - hem)))[0]) +
			out +
			deep * wave * smooth(0.04, 0.8, t);
		const depth = d.depth + 0.1 * smooth(0, 0.7, t);
		return [Math.sin(a) * k, top - t * (top - hem), Math.cos(a) * k * depth];
	};
}
function skirtGeo(s: SkirtShape, from = 0, to = 1, rows = 8, across?: (t: number) => number) {
	return keep(`skirt${s.id}${dimsKey(s.d)}${from}${to}${s.out ?? 0}`, () => {
		const at = skirtAt(s);
		const [n, deep] = s.folds;
		const us = s.knife
			? Array.from({ length: n * 2 + 1 }, (_, i) => (Math.floor(i / 2) + (i % 2 ? 0.86 : 0)) / n)
			: Array.from({ length: Math.min(72, Math.max(36, n * 5)) + 1 }, (_, i, all = Math.min(72, Math.max(36, n * 5))) => i / all);
		const a = (u: number, t: number) => (across ? (u * 2 - 1) * across(t) : u * TAU);
		return grid(
			0,
			0,
			(u, v) => {
				const t = from + (1 - Math.max(0, (v - 0.02) / 0.98)) * (to - from);
				const p = at(a(u, t), t);
				// The hem turns under.
				return v < 0.01 ? [p[0] * 0.94, p[1] + 0.012, p[2] * 0.94] : p;
			},
			{
				closed: !across,
				...(across ? { us: Array.from({ length: 13 }, (_, i) => i / 12) } : { us }),
				vs: [0, 0.02, ...Array.from({ length: rows }, (_, i) => 0.02 + ((i + 1) / rows) * 0.98)],
				shade: (u, v) => {
					const f = (a(u, 1 - v) / TAU) * n;
					const dip = s.knife ? 1 - (f - Math.floor(f)) : 0.5 - 0.5 * Math.cos(f * TAU + 0.7 * Math.sin(a(u, 1 - v) * 2 + 1));
					return 1 - Math.min(0.5, deep * 14 + (s.knife ? 0.3 : 0)) * dip * smooth(1, 0.3, v);
				},
			},
		);
	});
}

// ── Tops ──

/** Whether a top is worn tucked into this bottom: into skirts and overalls, unless it's a short or a long one or a hoodie. */
export const tucksIn = (top: string | undefined, bottom: string | undefined) => {
	const [t, b] = [top && TOPS[top], bottom && BOTTOMS[bottom]];
	return !!t && !!b && !t.hem && top !== "top-hoodie" && (!!b.bib || (b.kind !== "pants" && b.kind !== "shorts"));
};
/** Whether a top hangs down over the waistband, hiding what's sewn on it. */
export const hidesWaist = (top: string | undefined, bottom: string | undefined) =>
	!!top && TOPS[top]?.hem !== "crop" && !tucksIn(top, bottom);

/** `under`: something's worn over it, so its hem and folds are taken in. `tucked`: it goes in at the waist. */
export function Top({ item, d, w, under, tucked: tuck }: { item: string; d: Dims3; w: Wear; under?: boolean; tucked?: boolean }) {
	const spec = TOPS[item];
	if (!spec) return null;
	const { c1, c2 } = spec.fixed ?? w;
	if (item === "top-hoodie") return <Hoodie d={d} c1={c1} under={!!under} />;
	const thick: Fit = (a, y) => EASY(a, y) + 0.014 + 0.012 * bump(y, 1.06, 0.045);
	const loose = spec.knit ? thick : EASY;
	const hung = under ? taken(loose) : loose;
	const fit: Fit = tuck ? (a, y) => hung(a, y) * (1 - 0.66 * smooth(1.4, 1.27, y)) : hung;
	const of = spec.of ?? (spec.knit ? "knit" : "cotton");
	const id = `${spec.knit ? "knit" : "easy"}${under ? "-in" : ""}${tuck ? "-tucked" : ""}`;
	const y0 = tuck ? 1.2 : spec.hem === "crop" ? Y.waist + 0.03 : spec.hem === "tunic" ? 0.98 : spec.knit ? 1.0 : 0.955;
	const neck = spec.knit ? "roll" : (spec.neck ?? "crew");
	const on = (y: number) => (x: number, dy: number) => onCloth(d, fit)(x / (d.waist + 0.06), y + dy);
	const front = spec.fixed ? darker(c1, 0.12) : c1;
	const skirt: SkirtShape = { id: `tunic${under}`, d, top: 1.06, hem: 0.8, r1: d.hip + 0.11, folds: [7, 0.012] };
	return (
		<>
			<Shell
				id={id}
				d={d}
				fit={fit}
				y0={y0}
				neck={neck}
				c={c1}
				of={of}
				map={spec.of === "sequin" ? null : fabric(spec.pattern ?? "plain", c1, c2, REPEAT[spec.pattern ?? "plain"] ?? [6, 3])}
			/>
			{spec.hem === "tunic" && <G g={skirtGeo(skirt)} c={c1} of={of} map={fabric("splash", c1, c2, [5, 1])} />}
			{!spec.hem && !spec.knit && !tuck && <RolledHem id={id} d={d} fit={fit} y={y0 + 0.004} c={darker(c1, 0.06)} of={of} />}
			{spec.hem === "crop" && <RolledHem id={id} d={d} fit={fit} y={y0 + 0.004} c={darker(c1, 0.08)} of={of} />}
			{(neck === "crew" || neck === "tank") && <NeckBand id={id} d={d} fit={fit} neck={neck} c={darker(c1, 0.07)} />}
			{spec.knit && (
				<>
					{!tuck && <G g={beltGeo(d, 0.95, 1.035, under ? 0.058 : 0.07, 0.026)} c={darker(c1, 0.08)} of="rib" />}
					<NeckBand id={id} d={d} fit={(a, y) => fit(a, y) * 0.6} neck="roll" c={darker(c1, 0.06)} r={0.033} />
					<G g={ribbon(`k1${id}`, d, fit, (a) => 1.43 + 0.036 * zig(a, 16), 0.022)} c={c2} of="knit" />
					{spec.knit === "zigzag" && <G g={ribbon(`k2${id}`, d, fit, (a) => 1.35 + 0.036 * zig(a, 16), 0.022)} c={c2} of="knit" />}
					{spec.knit !== "zigzag" && <G g={ribbon(`k3${id}`, d, fit, (a) => 1.23 + 0.036 * zig(a, 16), 0.022)} c={c2} of="knit" />}
					{spec.knit === "lights" &&
						Array.from({ length: 16 }, (_, i) => (
							<Ball key={i} r={0.013} c={c2} of="knit" p={onBody(d, (a, y) => fit(a, y) + 0.002)((i / 16) * TAU, 1.33)} />
						))}
					{spec.knit === "snow" &&
						Array.from({ length: 8 }, (_, i) => (
							<G
								key={i}
								g={keep(`flake${i}${id}${dimsKey(d)}`, () =>
									emblem(starEdge(0.04, 0.3, 6), (x, dy) => onCloth(d, fit)((i / 8) * TAU + x / (d.waist + 0.06), 1.33 + dy), 0.006, 24),
								)}
								c="#f7f3ea"
								of="knit"
							/>
						))}
				</>
			)}
			{spec.motif === "star" && (
				<G g={keep(`star${id}${dimsKey(d)}`, () => emblem(starEdge(0.105), on(1.375), 0.012, 40))} c={c2} of="satin" />
			)}
			{spec.motif === "heart" && (
				<G g={keep(`heart${id}${dimsKey(d)}`, () => emblem(heartEdge(0.09), on(1.37), 0.012, 36))} c={c2} of="satin" />
			)}
			{spec.motif === "planet" && (
				<>
					<G g={keep(`planet${id}${dimsKey(d)}`, () => emblem(roundEdge(0.1), on(1.37), 0.01, 32))} c="#5fa3e0" of="satin" />
					{(
						[
							[-0.035, 0.03, 0.045, 0.032],
							[0.03, -0.03, 0.036, 0.042],
							[0.05, 0.05, 0.022, 0.016],
						] as const
					).map(([x, y, rx, ry], i) => (
						<G
							key={i}
							g={keep(`land${i}${id}${dimsKey(d)}`, () => emblem(roundEdge(rx, ry), (px, py) => on(1.37)(x + px, y + py), 0.017, 16))}
							c={c2}
							of="satin"
						/>
					))}
				</>
			)}
			{spec.neck === "collar" && (
				<Collar id={id} d={d} fit={fit} c={spec.fixed ? darker(c1, 0.1) : c2 === c1 ? darker(c1, 0.08) : c2} of={of} />
			)}
			{spec.neck === "stand" && <StandCollar id="top" d={d} c={c1} of={of} trim={GOLD} />}
			{spec.buttons === "placket" && (
				<>
					<Placket id={`polo${id}`} d={d} fit={fit} from={1.38} to={1.59} c={darker(c1, 0.05)} of={of} />
					{[1.42, 1.485, 1.55].map((y) => (
						<Button key={y} d={d} fit={fit} y={y} c={c2} r={0.013} />
					))}
				</>
			)}
			{spec.buttons === "front" && (
				<>
					<Placket id={`shirt${id}`} d={d} fit={fit} from={y0 + 0.015} to={1.59} c={front} of={of} />
					{[1.05, 1.17, 1.29, 1.41, 1.53]
						.filter((y) => y > y0 + 0.08)
						.map((y) => (
							<Button key={y} d={d} fit={fit} y={y} c={spec.fixed ? "#e9dcc4" : darker(c1, 0.25)} r={0.013} />
						))}
				</>
			)}
			{spec.buttons === "frogs" && [1.24, 1.36, 1.48].map((y) => <Frog key={y} d={d} fit={fit} y={y} under={!!under} />)}
			{spec.frills &&
				[1.555, 1.49, 1.425].map((y, i) => (
					<G key={y} g={frill(`${i}${id}`, d, fit, y)} c={i === 1 ? darker(c1, 0.05) : c1} of="petal" side="double" />
				))}
		</>
	);
}
/** How often each print repeats round and up a top. */
const REPEAT: Partial<Record<Pattern, [number, number]>> = { stripes: [1, 9], check: [7, 3], kente: [5, 3], splash: [5, 3] };

/** A gathered frill across the front of the chest. */
const frill = (id: string, d: Dims3, fit: Fit, y: number) =>
	keep(`frill${id}${dimsKey(d)}`, () =>
		grid(
			64,
			3,
			(u, v) => {
				const a = (u * 2 - 1) * 1.05;
				const k = 1 - v;
				const sag = 0.05 * Math.cos(a) ** 2;
				return onBody(d, (aa, yy) => fit(aa, yy) + 0.004 + k * (0.022 + 0.016 * Math.sin(u * TAU * 11)))(a, y - sag - k * 0.062);
			},
			{ shade: (u, v) => 1 - 0.35 * (1 - v) * (0.5 - 0.5 * Math.sin(u * TAU * 11)) - 0.2 * smooth(0.6, 1, v) },
		),
	);

/** A knotted cord fastening: a loop each side of a ball. */
function Frog({ d, fit, y, under }: { d: Dims3; fit: Fit; y: number; under: boolean }) {
	const at = onBody(d, (a, yy) => fit(a, yy) + 0.008);
	return (
		<>
			<Ball r={0.017} p={at(0, y)} c={GOLD} of="satin" />
			{[-1, 1].map((s) => (
				<G
					key={s}
					g={keep(`frog${s}${y}${under}${dimsKey(d)}`, () =>
						tube([at(0, y), at(s * 0.13, y + 0.014), at(s * 0.27, y), at(s * 0.13, y - 0.014), at(0, y)], {
							r: 0.0065,
							sides: 5,
							steps: 16,
						}),
					)}
					c={GOLD}
					of="satin"
				/>
			))}
		</>
	);
}

// ── Dresses ──

const FITTED: Fit = (a, y) => 0.036 + 0.004 * Math.sin(a * 6 + y * 30) * bump(y, 1.33, 0.06);

export function Dress({ item, d, w }: { item: string; d: Dims3; w: Wear }) {
	const spec = DRESSES[item];
	if (!spec) return null;
	const { c1, c2 } = w;
	const of = spec.of ?? "cotton";
	const neck = spec.neck ?? "crew";
	const bodice = item === "dress-lehenga" ? darker(c1, 0.18) : c1;
	const trim = neck === "vee" || neck === "stand" ? GOLD : darker(c1, 0.08);
	const body = (
		<>
			<Shell id="fitted" d={d} fit={FITTED} y0={Y.waist - 0.05} neck={neck} c={bodice} of={of} rows={9} />
			{neck === "stand" ? (
				<StandCollar id="dress" d={d} c={c1} of={of} trim={GOLD} />
			) : (
				<NeckBand
					id="fitted"
					d={d}
					fit={FITTED}
					neck={neck}
					c={trim}
					of={neck === "vee" ? "satin" : of}
					r={neck === "vee" ? 0.014 : 0.011}
				/>
			)}
		</>
	);
	if (spec.pants)
		return (
			<>
				{body}
				<Seat d={d} c={c1} of={of} top={Y.waist + 0.02} />
				<G g={beltGeo(d, Y.waist - 0.03, Y.waist + 0.035, 0.056, 0.02)} c={darker(c1, 0.18)} of={of} />
				<Ball r={0.024} p={onBody(d, 0.06)(0, Y.waist)} c={GOLD} of="metal" s={[1.3, 1, 0.4]} />
				<Placket id="jumpsuit" d={d} fit={FITTED} from={Y.waist + 0.03} to={1.5} c={darker(c1, 0.06)} of={of} w={0.075} />
				{[1.36, 1.43].map((y) => (
					<Button key={y} d={d} fit={FITTED} y={y} c={darker(c1, 0.25)} r={0.013} />
				))}
			</>
		);
	const top = Y.waist + 0.025;
	const h = top - spec.hem;
	const shape: SkirtShape = {
		id: item,
		d,
		top,
		hem: spec.hem,
		r1: d.hip + 0.03 + spec.flare + h * 0.12,
		folds: spec.folds ?? [11, 0.022],
		...(item === "dress-pumpkin" && { round: true }),
	};
	const at = skirtAt(shape);
	const colour = { c1, c2, light: lighter(c1, 0.3), gold: GOLD };
	const front = (t: number, a = 0): P3 => {
		const [x, y, z] = at(a, t);
		return [x * 1.02, y, z + 0.012];
	};
	return (
		<>
			{body}
			{spec.tiers ? (
				([c1, c2, lighter(c1, 0.2)] as const).map((c, i) => (
					<G
						key={i}
						g={skirtGeo(
							{
								...shape,
								id: `tier${i}`,
								top: top - h * [0, 0.3, 0.62][i]!,
								hem: top - h * [0.38, 0.7, 1][i]!,
								r1: shape.r1 - (2 - i) * 0.1,
								folds: [16, 0.02],
							},
							0,
							1,
							5,
						)}
						c={c}
						of="cotton"
					/>
				))
			) : (
				<G g={skirtGeo(shape)} c={c1} of={spec.skirtOf ?? of} map={fabric(spec.skirt ?? "plain", c1, c2, spec.repeat ?? [8, 2])} />
			)}
			{spec.bands?.map((b) => (
				<G
					key={b.from}
					g={skirtGeo({ ...shape, out: 0.006 }, b.from, b.to, 3)}
					c={colour[b.c]}
					of={b.c === "gold" ? "satin" : of}
					map={b.pattern ? fabric(b.pattern, c1, c2, b.repeat ?? [8, 1]) : null}
				/>
			))}
			{/* The waist seam, or a sash with a bow behind. */}
			<G
				g={keep(`waist${dimsKey(d)}${!!spec.sash}`, () =>
					hoop((a) => onBody(d, spec.sash ? 0.05 : 0.043)(a, top), spec.sash ? 0.026 : 0.011, { n: 20, sides: 6 }),
				)}
				c={spec.sash ? c2 : darker(bodice, 0.1)}
				of={spec.sash ? "satin" : of}
			/>
			{spec.sash && <Bow p={onBody(d, 0.09)(Math.PI, top)} c={c2} turn={Math.PI} size={0.13} tails />}
			{spec.extra === "panel" && (
				<G g={skirtGeo({ ...shape, id: `${item}panel`, out: 0.008 }, 0, 1, 8, (t) => 0.08 + 0.42 * t)} c={c2} of="satin" />
			)}
			{spec.extra === "panel" && <Ball r={0.03} p={onBody(d, 0.06)(0, top)} c={GOLD} of="metal" s={[1, 1, 0.5]} />}
			{spec.extra === "front" && (
				<G
					g={keep(`front${dimsKey(d)}`, () =>
						tube([onBody(d, 0.044)(0, 1.62), onBody(d, 0.044)(0, 1.45), ...[0.02, 0.3, 0.6, 0.98].map((t) => front(t))], {
							r: 0.008,
							sides: 5,
							steps: 30,
						}),
					)}
					c={GOLD}
					of="satin"
				/>
			)}
			{spec.extra === "blossom" && (
				<>
					<G
						g={keep(`qipao${dimsKey(d)}`, () =>
							tube([onBody(d, 0.044)(0.05, 1.615), onBody(d, 0.046)(0.35, 1.57), onBody(d, 0.05)(0.8, 1.5), onBody(d, 0.05)(1.25, 1.44)], {
								r: 0.0075,
								sides: 5,
								steps: 18,
							}),
						)}
						c={GOLD}
						of="satin"
					/>
					{[0.36, 0.45, 0.54].map((t, i) => (
						<Ball key={t} r={0.04} p={front(t, -0.12 + (i % 2) * 0.16)} c={GOLD} of="satin" s={[1.3, 0.5, 0.3]} />
					))}
				</>
			)}
			{spec.extra === "beads" &&
				["#d8413c", GOLD, "#3d74c9"].map((c, i) => (
					<Ball key={c} r={0.02} p={onBody(d, 0.045)((i - 1) * 0.16, 1.55)} c={c} of="plastic" s={[1, 1, 0.6]} />
				))}
			{spec.extra === "leaf" && (
				<group position={onBody(d, 0.06)(0, top)}>
					<G
						g={keep("stem", () =>
							tube(
								[
									[0, -0.02, 0],
									[0.01, 0.03, 0.015],
									[0.04, 0.055, 0.03],
								],
								{ r: 0.013, sides: 6, steps: 8 },
							),
						)}
						c="#5a7d3a"
						of="petal"
					/>
					<Ball r={0.05} p={[-0.05, -0.012, 0.012]} c="#5f9e46" of="petal" s={[1.2, 0.55, 0.25]} />
				</group>
			)}
			{spec.extra === "dupatta" && (
				<G
					g={keep(`dupatta${dimsKey(d)}`, () =>
						tube(
							[
								onBody(d, 0.05)(-2.75, 1.32),
								onBody(d, 0.062)(-2.5, 1.48),
								onBody(d, 0.085)(-2.1, 1.6),
								onBody(d, 0.09)(-1.5, 1.628),
								onBody(d, 0.075)(-0.85, 1.58),
								onBody(d, 0.06)(-0.1, 1.42),
								onBody(d, 0.075)(0.5, 1.28),
								front(0.2, 0.75),
								front(0.42, 0.95),
							],
							{
								r: (t) => 0.055 + 0.02 * t,
								h: 0.012,
								up: (_, p) => p.clone().setY(p.y > 1.58 ? 0.4 : 0),
								sides: 10,
								steps: 32,
								grooves: [5, 0.25],
							},
						),
					)}
					c={GOLD}
					of="satin"
				/>
			)}
		</>
	);
}

/** A bow: two gathered loops, a knot, and two tails if they're wanted. Facing +z before `turn`. */
export function Bow({
	p,
	c,
	size,
	turn: by = 0,
	tails,
	of = "satin",
	tilt = 0,
}: {
	p: P3;
	c: string;
	size: number;
	turn?: number;
	tails?: boolean;
	of?: SurfaceName;
	tilt?: number;
}) {
	const loop = keep("bow-loop", () =>
		grid(
			16,
			12,
			(u, v) => {
				const a = u * TAU;
				const x = v;
				const wide =
					0.1 +
					0.42 *
						Math.sin(Math.min(1, x * 1.12) * Math.PI * 0.62) ** 0.8 *
						(x > 0.9 ? Math.sqrt(Math.max(0, 1 - ((x - 0.9) / 0.1) ** 2)) * 0.9 + 0.1 : 1);
				const deep = 0.09 + 0.2 * Math.sin(x * Math.PI) ** 0.8;
				const crease = 1 - 0.14 * Math.abs(Math.sin(a * 2)) * (1 - x);
				return [x, Math.sin(a) * wide * crease + 0.08 * x, Math.cos(a) * deep * (x > 0.99 ? 0.05 : 1)];
			},
			{ closed: true, flip: true, shade: (u, v) => 1 - 0.4 * (1 - v) ** 2 * (0.6 + 0.4 * Math.abs(Math.sin(u * TAU * 2))) },
		),
	);
	const tail = keep("bow-tail", () =>
		tube(
			[
				[0.05, -0.1, 0],
				[0.22, -0.6, 0.06],
				[0.42, -1.25, 0.02],
			],
			{ r: (t) => 0.1 + 0.12 * t, h: 0.03, up: (_, q) => q.clone().set(0, 0, 1), sides: 8, steps: 10 },
		),
	);
	return (
		<group position={p} rotation={[0, by, tilt]} scale={size}>
			{[-1, 1].map((s) => (
				<group key={s} scale={[s, 1, 1]}>
					<G g={loop} c={c} of={of} />
					{tails && <G g={tail} c={darker(c, 0.06)} of={of} />}
				</group>
			))}
			<Ball r={0.17} c={darker(c, 0.1)} of={of} p={[0, 0, 0.05]} s={[0.85, 1.1, 1]} />
		</group>
	);
}

// ── Jackets and capes ──

/** Jackets stand clear of what's under them. */
const OVER: Fit = (a, y) =>
	0.09 +
	0.008 * Math.sin(a * 4 + y * 24) * bump(y, 1.12, 0.09) +
	0.01 * Math.sin(Math.abs(Math.sin(a)) * 5 - y * 40) * bump(y, 1.4, 0.07) * Math.abs(Math.sin(a)) ** 1.6 -
	0.02 * smooth(1.55, 1.65, y);
const QUILT: Fit = (_, y) => 0.082 + 0.04 * Math.abs(Math.sin(((y - 0.95) * Math.PI) / 0.105)) ** 0.55 - 0.03 * smooth(1.54, 1.65, y);

/** A cape hangs behind her, so what's under it needn't be taken in. */
export const isCape = (outer: string) => OUTER[outer]?.kind === "cape";

export function Outer({
	item,
	d: body,
	w,
	dress,
	bottom,
}: {
	item: string;
	d: Dims3;
	w: Wear;
	dress?: string | undefined;
	bottom?: string | undefined;
}) {
	// Coats hang straight down past the hips rather than following her in underneath.
	const d: Dims3 = { ...body, hang: true };
	const spec = OUTER[item];
	if (!spec) return null;
	const { c1 } = w;
	if (spec.kind === "cape")
		return (
			<Cape
				d={d}
				c={c1}
				bat={spec.style === "bat"}
				hem={spec.hem}
				over={{ id: `${dress}${bottom}`, at: (y) => skirtReach(body, dress, bottom, y) }}
			/>
		);
	const fit = spec.quilt ? QUILT : OVER;
	const open = spec.kind === "open" ? 0.3 : 0;
	const id = `${spec.style}${open}`;
	const at = onBody(d, fit);
	const long = spec.hem < 0.94;
	const edge = (s: number, r: number) =>
		keep(`front-edge${id}${s}${r}${dimsKey(d)}`, () =>
			tube(
				Array.from({ length: 9 }, (_, i) => at(s * open, spec.hem + 0.005 + (i / 8) * (NECKS.collar!(open) - spec.hem - 0.01))),
				{ r, sides: 6, steps: 20 },
			),
		);
	const pocket = (s: number, a: number, y: number, w2: number, h: number, thick = 0.012) =>
		keep(`pocket${id}${s}${y}${dimsKey(d)}`, () =>
			pad((x, t) => at(s * a + x * w2, y + t * h - (t < 0 ? 0.012 * (1 - Math.abs(x)) : 0)), thick, { round: 0.1 }),
		);
	const dark = darker(c1, 0.12);
	return (
		<>
			<Shell id={id} d={d} fit={fit} y0={spec.hem} neck="collar" open={open} c={c1} of={spec.of} rows={spec.quilt ? 40 : 14} />
			{open > 0 &&
				[-1, 1].map((s) => (
					<G
						key={s}
						g={edge(s, spec.style === "cardigan" ? 0.024 : 0.012)}
						c={spec.style === "cardigan" ? darker(c1, 0.07) : dark}
						of={spec.style === "cardigan" ? "rib" : spec.of}
					/>
				))}
			{spec.style === "denim" && (
				<>
					<Collar id={id} d={d} fit={fit} c={darker(c1, 0.08)} of="denim" drop={0.06} open={0.26} spread={0.05} />
					<OpenBelt id={id} d={d} y0={0.94} y1={1.02} extra={0.1} open={open} c={darker(c1, 0.08)} of="denim" />
					{[-1, 1].map((s) => (
						<group key={s}>
							<G g={pocket(s, 0.72, 1.36, 0.2, 0.06)} c={darker(c1, 0.05)} of="denim" />
							<G g={pocket(s, 0.72, 1.425, 0.22, 0.022, 0.02)} c={dark} of="denim" />
							<Button d={d} fit={(a, y) => fit(a, y) + 0.014} a={s * 0.72} y={1.418} c="#c98d4b" r={0.012} of="metal" />
							{[1.08, 1.2, 1.32, 1.44].map((y) => (
								<Button key={y} d={d} fit={fit} a={s * (open + 0.07)} y={y} c="#c98d4b" r={0.012} of="metal" />
							))}
							<G
								g={keep(`denim-seam${s}${dimsKey(d)}`, () => stitches((t) => onCloth(d, fit)(s * (0.42 + t * 0.12), 1.32 - t * 0.3), 0.32))}
								c={c1}
								of="stitch"
							/>
							<G
								g={keep(`denim-edge${s}${dimsKey(d)}`, () => stitches((t) => onCloth(d, fit)(s * (open + 0.14), 1.04 + t * 0.52), 0.5))}
								c={c1}
								of="stitch"
							/>
						</group>
					))}
					<G
						g={keep(`denim-yoke${dimsKey(d)}`, () =>
							stitches((t) => onCloth(d, fit)(Math.PI + 1.1 - t * 2.2, 1.46 - 0.03 * Math.cos((t - 0.5) * Math.PI)), 0.8, { steps: 28 }),
						)}
						c={c1}
						of="stitch"
					/>
				</>
			)}
			{spec.style === "cardigan" && (
				<>
					<OpenBelt id={id} d={d} y0={spec.hem - 0.02} y1={spec.hem + 0.06} extra={0.094} open={open} c={darker(c1, 0.07)} of="rib" />
					<OpenNeck id={id} d={d} fit={fit} open={open} c={darker(c1, 0.07)} of="rib" r={0.024} />
					{[-1, 1].map((s) => (
						<G key={s} g={pocket(s, 0.85, 1.05, 0.24, 0.075)} c={darker(c1, 0.04)} of="knit" />
					))}
					{[1.03, 1.17, 1.31, 1.45].map((y) => (
						<Button key={y} d={d} fit={(a, yy) => fit(a, yy) + 0.014} a={-open} y={y} c={darker(c1, 0.35)} r={0.018} />
					))}
				</>
			)}
			{spec.style === "raincoat" && (
				<>
					<Collar id={id} d={d} fit={fit} c={darker(c1, 0.06)} of="plastic" drop={0.06} open={0.08} spread={0.04} />
					<Placket id={id} d={d} fit={fit} from={spec.hem + 0.02} to={1.57} c={darker(c1, 0.04)} of="plastic" w={0.13} />
					{[1.0, 1.18, 1.36, 1.52].map((y) => (
						<Button key={y} d={d} fit={fit} y={y} c="#6b4a2f" r={0.02} />
					))}
					{[-1, 1].map((s) => (
						<G key={s} g={pocket(s, 0.85, 1.08, 0.27, 0.032, 0.018)} c={darker(c1, 0.08)} of="plastic" />
					))}
					<RolledHem id={id} d={d} fit={fit} y={spec.hem + 0.006} c={darker(c1, 0.08)} of="plastic" />
				</>
			)}
			{spec.style === "puffer" && (
				<>
					<OpenNeck id={id} d={d} fit={(a, y) => fit(a, y) + 0.004} open={open} c={c1} of={spec.of} r={0.042} />
					{[-1, 1].map((s) => (
						<G
							key={s}
							g={keep(`zip${s}${id}${dimsKey(d)}`, () =>
								tube(
									Array.from({ length: 7 }, (_, i) => onBody(d, 0.094)(s * (open - 0.035), spec.hem + 0.02 + (i / 6) * 0.62)),
									{ r: 0.0085, sides: 5, steps: 14 },
								),
							)}
							c="#c9ccd2"
							of="metal"
						/>
					))}
					<OpenBelt id={id} d={d} y0={0.935} y1={0.985} extra={0.09} open={open} c={darker(c1, 0.14)} of="rib" />
				</>
			)}
			{spec.style === "blazer" && (
				<>
					{[-1, 1].map((s) => (
						<group key={s}>
							{/* Lapels: rolled back from the front edge, notched below the collar. */}
							<G
								g={keep(`lapel${s}${dimsKey(d)}`, () =>
									pad(
										(x, t) => {
											const k = (t + 1) / 2;
											const wide = 0.03 + 0.17 * smooth(0, 0.8, k) * (1 - 0.35 * smooth(0.86, 1, k));
											return onBody(d, (a, y) => fit(a, y) + 0.006 + 0.012 * Math.sin(k * Math.PI))(
												s * (open + wide) + x * wide,
												1.2 + k * 0.33,
											);
										},
										0.011,
										{ round: 0.04, puff: 0.1 },
									),
								)}
								c={darker(c1, 0.1)}
								of="canvas"
							/>
							<G g={pocket(s, 0.85, 1.1, 0.21, 0.02, 0.014)} c={dark} of="canvas" />
						</group>
					))}
					<Collar id={id} d={d} fit={fit} c={darker(c1, 0.1)} of="canvas" drop={0.045} open={0.5} spread={0.02} />
					{[1.06, 1.16].map((y) => (
						<Button key={y} d={d} fit={fit} a={open + 0.06} y={y} c={GOLD} r={0.017} of="metal" />
					))}
					<G
						g={keep(`hanky${dimsKey(d)}`, () =>
							pad((x, t) => at(0.75 + x * 0.1, 1.415 + t * 0.022 + 0.01 * (1 - Math.abs(x)) * (t + 1)), 0.01, { round: 0.1 }),
						)}
						c="#f7f3ea"
						of="satin"
					/>
				</>
			)}
			{long && spec.style === "blazer" && (
				<OpenBelt id={`${id}hem`} d={d} y0={spec.hem - 0.006} y1={spec.hem + 0.016} extra={0.092} open={open} c={dark} of="canvas" />
			)}
		</>
	);
}

/** A band round the body that stops either side of an open front. */
function OpenBelt({
	id,
	d,
	y0,
	y1,
	extra,
	open,
	c,
	of,
}: {
	id: string;
	d: Dims3;
	y0: number;
	y1: number;
	extra: number;
	open: number;
	c: string;
	of: SurfaceName;
}) {
	const g = keep(`openbelt${id}${dimsKey(d)}`, () =>
		grid(40, 6, (u, v) => {
			const b = (v - 0.5) * Math.PI;
			const y = (y0 + y1) / 2 + ((y1 - y0) / 2) * Math.sign(Math.sin(b)) * Math.abs(Math.sin(b)) ** 0.7;
			const end = Math.min(1, Math.min(u, 1 - u) * 40);
			return onBody(d, extra - 0.03 + 0.03 * Math.abs(Math.cos(b)) ** 0.45 * end)(open + u * (TAU - 2 * open), y);
		}),
	);
	return <G g={g} c={c} of={of} />;
}
/** A thick neck edge on an open jacket. */
function OpenNeck({ id, d, fit, open, c, of, r }: { id: string; d: Dims3; fit: Fit; open: number; c: string; of: SurfaceName; r: number }) {
	const g = keep(`openneck${id}${dimsKey(d)}`, () =>
		tube(
			Array.from({ length: 17 }, (_, i) => {
				const a = open + (i / 16) * (TAU - 2 * open);
				return onBody(d, fit)(a, NECKS.collar!(turn(a)) - 0.004);
			}),
			{ r: (t) => r * Math.min(1, Math.sqrt(Math.max(0, Math.min(t, 1 - t)) * 24) + 0.05), sides: 8, steps: 34 },
		),
	);
	return <G g={g} c={c} of={of} />;
}

/** A cape: gathered at the shoulders, falling in deep folds behind. A bat's has a scalloped hem and a bright lining. */
/** `over`: how far the skirt under it stands out at each height, and what it's called. */
function Cape({
	d,
	c,
	bat,
	hem,
	over,
}: {
	d: Dims3;
	c: string;
	bat: boolean;
	hem: number;
	over: { id: string; at: (y: number) => number };
}) {
	const at = (u: number, t: number, out: number): P3 => {
		// Round her back, from one shoulder to the other.
		const a = Math.PI + (u * 2 - 1) * (1.62 + 0.06 * t);
		// Over the shoulders first, lying on them, then straight off their edge and out.
		const s = Math.min(1, t / 0.17);
		const [x0, , z0] = onBody(d, 0.078 + out)(a, 1.645 - 0.135 * s);
		const f = Math.max(0, (t - 0.17) / 0.83);
		const k = 1 + ((d.hip + 0.3) / (d.shoulder + 0.08) - 1) * f ** 0.85 + 0.12 * Math.cos(u * TAU * 7) * smooth(0, 0.6, f);
		const rise = bat ? 0.13 * Math.abs(Math.cos(u * Math.PI * 5)) ** 0.7 : 0;
		const y = 1.645 - 0.135 * s - f * (1.51 - hem) + rise * smooth(0.6, 1, f);
		const [x, z] = [x0 * k, z0 * k * (1 + 0.45 * f)];
		// Over a full skirt, it lies on the skirt.
		const clear = f > 0 ? Math.max(1, (over.at(y) + 0.04 + out + 0.02 * Math.cos(u * TAU * 7)) / Math.hypot(x, z / (d.depth + 0.1))) : 1;
		return [x * clear, y, z * clear];
	};
	const sheet = (out: number, inside: boolean) =>
		keep(`cape${bat}${out}${dimsKey(d)}${over.id}`, () =>
			grid(70, 18, (u, v) => at(u, 1 - v, out), {
				flip: inside,
				shade: (u, v) => 1 - 0.4 * (0.5 - (inside ? -0.5 : 0.5) * Math.cos(u * TAU * 7)) * smooth(1, 0.4, v),
			}),
		);
	return (
		<>
			<G g={sheet(0.006, false)} c={c} of="satin" />
			<G g={sheet(-0.006, true)} c={bat ? "#8a5bd1" : darker(c, 0.14)} of="satin" />
			<G
				g={keep(`cape-collar${bat}${dimsKey(d)}`, () =>
					pad(
						(s, t) => {
							const a = Math.PI + s * 2.5;
							const back = smooth(1.2, 3, turn(a));
							const k = (t + 1) / 2;
							const r = 0.2 + 0.05 * k + (bat ? 0.05 * k * back : 0);
							return [Math.sin(a) * r * 1.06, 1.585 + k * (0.045 + (bat ? 0.09 : 0.03) * back), Math.cos(a) * r * 0.92];
						},
						0.013,
						{ round: 0.12 },
					),
				)}
				c={darker(c, 0.06)}
				of="satin"
			/>
			<G
				g={keep(`cape-tie${dimsKey(d)}`, () =>
					tube(
						[-1.5, -0.9, -0.35, 0, 0.35, 0.9, 1.5].map((a) => onBody(d, 0.078)(a, 1.612 + 0.012 * Math.abs(a))),
						{ r: 0.012, sides: 6, steps: 14 },
					),
				)}
				c={darker(c, 0.1)}
				of="satin"
			/>
			<Ball r={0.034} p={onBody(d, 0.096)(0, 1.61)} c={bat ? "#8a5bd1" : GOLD} of="metal" s={[1, 1, 0.55]} />
		</>
	);
}

// ── Sleeves ──

/** Sleeves for whatever the torso wears: the outer layer's if it has sleeves, else the top's or dress's. */
export function sleeveFor(top?: string, dress?: string, outer?: string): { len: number; c: "outer" | "top" | "dress" } | null {
	const o = outer && OUTER[outer];
	if (o && o.sleeve > 0) return { len: o.sleeve, c: "outer" };
	const t = top && TOPS[top];
	if (t) return t.sleeve > 0 ? { len: t.sleeve, c: "top" } : null;
	const dr = dress && DRESSES[dress];
	if (dr) return dr.sleeve > 0 ? { len: dr.sleeve, c: "dress" } : null;
	return null;
}

export const topFixed = (item: string | undefined) => (item ? TOPS[item]?.fixed : undefined);

/** A sleeve over an arm (in the arm's own coordinates, hanging down from the shoulder). `worn` is what it's the sleeve of. */
export function Sleeve({ len, armR: r, c, worn, side }: { len: number; armR: number; c: string; worn: string; side: number }) {
	const base = { id: worn, r, side, len, c };
	if (worn === "top-hoodie") return <SweatSleeve r={r} c={c} slim={false} side={side} />;
	const o = OUTER[worn];
	if (o) {
		if (o.quilt) return <SetSleeve {...base} out={0.062} of={o.of} end="rib" quilt />;
		if (o.style === "cardigan") return <SetSleeve {...base} out={0.055} of="knit" end="rib" />;
		return <SetSleeve {...base} out={0.055} of={o.of} end="turn" />;
	}
	const t = TOPS[worn];
	if (t) {
		if (t.knit) return <SetSleeve {...base} out={0.042} of="knit" end="rib" />;
		if (len === 1)
			return (
				<SetSleeve
					{...base}
					out={0.032}
					of={t.of ?? "cotton"}
					end={t.neck === "collar" ? "turn" : "hem"}
					{...(worn === "top-lunar" && { trim: GOLD })}
				/>
			);
		return <SetSleeve {...base} out={0.034} bell={0.012} of={t.of ?? "cotton"} />;
	}
	const s = DRESSES[worn];
	const of = s?.of ?? "cotton";
	if (s?.puff) return <PuffSleeve r={r} side={side} c={c} of={of} />;
	const gold = s?.neck === "vee" || s?.neck === "stand";
	return (
		<SetSleeve
			{...base}
			c={worn === "dress-lehenga" ? darker(c, 0.18) : c}
			out={0.03}
			bell={len > 0.5 ? 0.05 : 0.01}
			of={of}
			{...(gold && { trim: GOLD })}
		/>
	);
}

// ── Legs and hips (legs in the leg's own coordinates: origin at the hip joint, hanging down) ──

type LegStyle = { id: string; of: SurfaceName; len: number; out: number; end: "hem" | "rib" | "turn"; tight?: boolean };
/** A trouser leg, creased at the knee and where it meets the shoe. */
function TrouserLeg({ d, side, c, s }: { d: Dims3; side: number; c: string; s: LegStyle }) {
	const r = d.leg + s.out;
	const low = -s.len;
	const long = s.len > 0.5;
	const folds = (a: number, y: number) =>
		s.tight
			? 0.003 * Math.sin(y * 90 + Math.cos(a) * 2) * bump(y, -0.42, 0.04)
			: long
				? 0.01 * Math.sin(y * 66 + Math.cos(a - side * 0.6) * 2.4) * bump(y, -0.43, 0.07) +
					0.01 * Math.sin(y * 74 - Math.cos(a + side) * 2.4) * bump(y, low + 0.12, 0.05) +
					0.006 * Math.sin(y * 48 + Math.sin(a * side) * 4) * bump(y, -0.06, 0.07)
				: 0.006 * Math.sin(a * 3 + y * 34) * bump(y, -0.12, 0.08) + 0.014 * smooth(-0.1, low, y);
	const at = (a: number, y: number): P3 => {
		const k = r + folds(a, y);
		// Fuller at the thigh, so the seat runs into it.
		const full = s.tight ? 0 : smooth(-0.3, 0.02, y);
		return [Math.sin(a) * k * (1 + 0.05 * full), y, Math.cos(a) * k * (1 + 0.34 * full)];
	};
	const rows = long ? 20 : 9;
	const y = (v: number) => low + Math.max(0, (v - 0.03) / 0.97) * (0.05 - low);
	const g = keep(`leg${s.id}${d.leg}${side}`, () =>
		grid(
			0,
			0,
			(u, v) => (v > 0.02 ? at(u * TAU, y(v)) : [Math.sin(u * TAU) * d.leg * 0.97, low + 0.004, Math.cos(u * TAU) * d.leg * 0.97]),
			{
				closed: true,
				us: Array.from({ length: 21 }, (_, i) => i / 20),
				vs: [0, 0.03, ...Array.from({ length: rows }, (_, i) => 0.03 + ((i + 1) / rows) * 0.97)],
				shade: (u, v) => creased(folds(u * TAU, y(v))),
			},
		),
	);
	return (
		<>
			<G g={g} c={c} of={s.of} />
			{s.end === "hem" && (
				<G
					g={keep(`leghem${s.id}${d.leg}${side}`, () => hoop((a) => at(a, low + 0.003), 0.009, { n: 14, sides: 5, steps: 24 }))}
					c={darker(c, 0.06)}
					of={s.of}
				/>
			)}
			{s.end === "rib" && <G g={cuffGeo(r - 0.012, low - 0.03, low + 0.045, 0.022, false)} c={darker(c, 0.08)} of="rib" />}
			{s.end === "turn" && <G g={cuffGeo(r + 0.022, low - 0.006, low + 0.05, 0.018, false)} c={darker(c, 0.06)} of={s.of} />}
			{!s.tight && (
				<G
					g={keep(`legseam${s.id}${d.leg}${side}`, () =>
						stitches(
							(t) => ({ p: at(side * 1.25, low + 0.05 + t * (-low - 0.08)), n: [Math.sin(side * 1.25), 0, Math.cos(side * 1.25)] }),
							s.len * 0.9,
						),
					)}
					c={darker(c, 0.05)}
					of="tack"
				/>
			)}
		</>
	);
}

const LEGGING: LegStyle = { id: "tight", of: "cotton", len: LEG_LEN - 0.02, out: 0.016, end: "hem", tight: true };
const SHORTS: LegStyle = { id: "shorts", of: "canvas", len: 0.3, out: 0.046, end: "turn" };
const CARGO: LegStyle = { id: "cargo", of: "canvas", len: LEG_LEN - 0.05, out: 0.05, end: "rib" };
const JUMPSUIT: LegStyle = { id: "jumpsuit", of: "cotton", len: LEG_LEN - 0.05, out: 0.045, end: "hem" };

export function LegWear({
	bottom,
	dress,
	d,
	side,
	w,
	dressW,
}: {
	bottom?: string;
	dress?: string;
	d: Dims3;
	side: number;
	w: Wear;
	dressW: Wear;
}) {
	if (dress && DRESSES[dress]?.pants) return <TrouserLeg d={d} side={side} c={dressW.c1} s={JUMPSUIT} />;
	const b = bottom ? BOTTOMS[bottom] : undefined;
	if (!b) return null;
	if (b.of === "denim") return <JeansLeg d={d} side={side} c={w.c1} />;
	if (b.tight) return <TrouserLeg d={d} side={side} c={w.c1} s={LEGGING} />;
	if (b.kind === "shorts") return <TrouserLeg d={d} side={side} c={w.c1} s={SHORTS} />;
	if (b.pockets) {
		const r = d.leg + 0.052;
		const patch = (y: number, h: number, thick: number, wide: number) =>
			keep(`cargo${side}${y}${d.leg}`, () =>
				pad(
					(x, t) => {
						const a = side * 1.05 + x * wide;
						return [Math.sin(a) * r, y + t * h, Math.cos(a) * r];
					},
					thick,
					{ round: 0.1 },
				),
			);
		return (
			<>
				<TrouserLeg d={d} side={side} c={w.c1} s={CARGO} />
				<G g={patch(-0.36, 0.085, 0.02, 0.62)} c={darker(w.c1, 0.07)} of="canvas" />
				<G g={patch(-0.285, 0.03, 0.03, 0.66)} c={darker(w.c1, 0.14)} of="canvas" />
				<Ball r={0.012} p={[Math.sin(side * 1.05) * (r + 0.032), -0.29, Math.cos(side * 1.05) * (r + 0.032)]} c="#c98d4b" of="metal" />
			</>
		);
	}
	return null;
}

/** The seat of trousers: rounded in under the hips to meet the legs. */
function Seat({ d, c, of, top = Y.waist - 0.02, tight }: { d: Dims3; c: string; of: SurfaceName; top?: number; tight?: boolean }) {
	const out = tight ? 0.02 : 0.036;
	const g = keep(`seat${dimsKey(d)}${top}${out}`, () =>
		grid(36, 0, (u, v) => under(d, onBody(d, out), u * TAU, SEAT_LOW + v * (top - SEAT_LOW)), { closed: true, vs: seatRows(top) }),
	);
	return <G g={g} c={c} of={of} />;
}

/** What a bottom puts around the hips: the seat of trousers, a skirt, a tutu, an overalls bib. */
/** `covered`: a top hangs over the waistband, so its loops and button are left off. */
export function Hips({
	item,
	d,
	w,
	covered = false,
	under = false,
}: {
	item: string;
	d: Dims3;
	w: Wear;
	covered?: boolean;
	under?: boolean;
}) {
	const b = BOTTOMS[item];
	if (!b) return null;
	const { c1 } = w;
	const k = dimsKey(d);
	const top = Y.waist - 0.02;
	const band = <G g={beltGeo(d, Y.waist - 0.075, Y.waist - 0.005, 0.044, 0.02)} c={darker(c1, 0.07)} of={b.tight ? "rib" : b.of} />;
	if (b.kind === "tutu")
		return (
			<>
				<Seat d={d} c={darker(c1, 0.06)} of="satin" tight />
				{[0, 1, 2, 3].map((i) => (
					<G
						key={i}
						g={skirtGeo(
							{
								id: `tutu${i}`,
								d,
								top: top - 0.02 - i * 0.012,
								hem: 1.14 - i * 0.075,
								r1: d.hip + 0.25 - i * 0.03,
								folds: [18 + i, 0.028],
							},
							0,
							1,
							4,
						)}
						c={i % 2 ? c1 : lighter(c1, 0.22)}
						of="petal"
						side="double"
					/>
				))}
				<G g={beltGeo(d, Y.waist - 0.075, Y.waist - 0.005, 0.046, 0.022)} c={darker(c1, 0.1)} of="satin" />
			</>
		);
	if (b.kind === "skirt" || b.kind === "pleats") {
		const pleats = b.kind === "pleats";
		const shape: SkirtShape = {
			id: item,
			d,
			top,
			hem: 0.8,
			r1: d.hip + (pleats ? 0.15 : 0.17),
			folds: pleats ? [22, 0.013] : [10, 0.022],
			knife: pleats,
		};
		return (
			<>
				<Seat d={d} c={darker(c1, 0.12)} of="cotton" tight />
				<G g={skirtGeo(shape)} c={c1} of={b.of} />
				{band}
			</>
		);
	}
	if (b.of === "denim")
		return (
			<>
				<JeansSeat d={d} c={c1} covered={covered} />
				{b.bib && <Bib d={d} c={c1} k={k} under={under} />}
			</>
		);
	return (
		<>
			<Seat d={d} c={c1} of={b.of} {...(b.tight && { tight: true })} />
			{band}
			{!b.tight && (
				<>
					<G
						g={keep(`flystitch${k}`, () =>
							stitches(
								(t) => onCloth(d, 0.036)(0.14 * Math.cos(Math.max(0, t - 0.6) * 2.5 * HALF), Y.waist - 0.08 - 0.17 * Math.min(1, t / 0.85)),
								0.2,
							),
						)}
						c={c1}
						of="tack"
					/>
					{[-1, 1].map((s) => (
						<G
							key={s}
							g={keep(`slant${s}${k}`, () =>
								tube([onBody(d, 0.038)(s * 0.75, Y.waist - 0.08), onBody(d, 0.04)(s * 1.05, 1.1), onBody(d, 0.038)(s * 1.2, 1.04)], {
									r: 0.006,
									sides: 5,
									steps: 10,
								}),
							)}
							c={darker(c1, 0.12)}
							of={b.of}
						/>
					))}
					{!covered && <Button d={d} fit={() => 0.036} y={Y.waist - 0.04} c={darker(c1, 0.3)} r={0.015} />}
				</>
			)}
		</>
	);
}

/** An overalls bib with its pocket, straps over the shoulders and brass buckles. It goes over whatever top is worn. */
/** `under` a jacket it lies flatter, and only what shows down the front is drawn: the straps would come through. */
function Bib({ d, c, k: dims, under }: { d: Dims3; c: string; k: string; under: boolean }) {
	const k = `${dims}${under}`;
	const at = onBody(d, under ? 0.064 : 0.082);
	const wide = (y: number) => 0.62 - 0.12 * smooth(1.28, 1.5, y);
	const bib = keep(`bib${k}`, () =>
		pad((s, t) => at(s * wide(1.365 + t * 0.125), 1.365 + t * 0.125), 0.013, { round: 0.06, puff: 0.05, sunk: 0.02 }),
	);
	const pocket = keep(`bibpocket${k}`, () =>
		pad((s, t) => onBody(d, under ? 0.07 : 0.094)(s * (under ? 0.24 : 0.3), 1.38 + t * 0.06), 0.01, { round: 0.1 }),
	);
	const line = keep(`bibline${k}`, () => stitches((t) => onCloth(d, 0.0955)(-0.44 + t * 0.88, 1.465), 0.3));
	const strap = (s: number) =>
		keep(`strap${s}${k}`, () =>
			tube(
				[
					onBody(d, 0.1)(s * 0.42, 1.47),
					onBody(d, 0.09)(s * 0.52, 1.54),
					onBody(d, 0.07)(s * 0.95, 1.625),
					onBody(d, 0.07)(s * 1.9, 1.63),
					onBody(d, 0.085)(s * 2.55, 1.53),
					onBody(d, 0.085)(s * 2.8, 1.38),
					onBody(d, 0.07)(s * 2.9, 1.25),
				],
				{
					r: 0.034,
					h: 0.009,
					up: (_, p) => p.clone().setY(p.y > 1.58 ? (p.y - 1.58) * 8 : 0),
					sides: 8,
					steps: 30,
				},
			),
		);
	const front = (
		<>
			<G g={bib} c={c} of="denim" />
			<G g={pocket} c={darker(c, 0.07)} of="denim" />
		</>
	);
	if (under) return front;
	return (
		<>
			{front}
			<G g={line} c={c} of="stitch" />
			{[-1, 1].map((s) => (
				<group key={s}>
					<G g={strap(s)} c={darker(c, 0.05)} of="denim" />
					<group position={onBody(d, 0.112)(s * 0.42, 1.465)} rotation={[-0.15, s * 0.42, 0]}>
						<Ring r={0.026} tube={0.007} c="#c98d4b" of="metal" seg={14} />
						<Ball r={0.014} p={[0, -0.012, 0.004]} c="#c98d4b" of="metal" s={[1, 1, 0.6]} />
					</group>
				</group>
			))}
		</>
	);
}

// ── Socks (leg coordinates) ──

type SockSpec = { to: number; pattern?: Pattern };
const SOCKS: Record<string, SockSpec> = {
	"socks-ankle": { to: 0.2 },
	"socks-knee": { to: 0.47 },
	"socks-stripe": { to: 0.47, pattern: "stripes" },
	"socks-tights": { to: LEG_LEN },
};
export const SOCKS_3D = new Set(Object.keys(SOCKS));
export function Sock({ item, d, w }: { item: string; d: Dims3; w: Wear }) {
	const s = SOCKS[item];
	if (!s) return null;
	const tights = item === "socks-tights";
	const top = -LEG_LEN + s.to;
	const g = keep(`sock${s.to}${d.leg}`, () =>
		grid(
			18,
			tights ? 16 : 10,
			(u, v) => {
				const a = u * TAU;
				// Down into the shoe, or the foot of the sock.
				const y = -LEG_LEN - 0.055 + v * (s.to + 0.045);
				const k = d.leg + 0.012 + (tights ? 0 : 0.004 * Math.sin(y * 80 + Math.cos(a)) * bump(y, -LEG_LEN + 0.06, 0.04));
				return [Math.sin(a) * k, y, Math.cos(a) * k];
			},
			{ closed: true },
		),
	);
	return (
		<>
			<G g={g} c={w.c1} of="cotton" map={fabric(s.pattern ?? "plain", w.c1, w.c2, [1, 6])} />
			{!tights && (
				<G g={cuffGeo(d.leg + 0.024, top - 0.055, top + 0.008, 0.018, false)} c={s.pattern ? w.c1 : darker(w.c1, 0.05)} of="rib" />
			)}
		</>
	);
}

/** How far her skirt stands out at a height: by default her hands', so her arms can hang outside it (0 with no skirt). */
export function skirtReach(d: Dims3, dress?: string, bottom?: string, y = 0.98) {
	const s = dress && DRESSES[dress];
	if (s && !s.pants) {
		const top = Y.waist + 0.025;
		const h = top - s.hem;
		const round = dress === "dress-pumpkin";
		return skirtAt({ id: "", d, top, hem: s.hem, r1: d.hip + 0.03 + s.flare + h * 0.12, folds: [1, 0], round })(
			HALF,
			Math.max(0, Math.min(1, (top - y) / h)),
		)[0];
	}
	const b = bottom && y < Y.waist - 0.05 && BOTTOMS[bottom];
	if (b && b.kind === "tutu") return d.hip + 0.24;
	if (b && (b.kind === "skirt" || b.kind === "pleats")) return d.hip + 0.12;
	return 0;
}
