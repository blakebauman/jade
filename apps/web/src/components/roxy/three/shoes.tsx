import { useContext } from "react";
import { type Dims3, Hide, Y } from "./body.tsx";
import type { Wear } from "./clothes.tsx";
import { bump, grid, hoop, keep, outline, type P3, pad, smooth, stitches, tube, wall } from "./sculpt.ts";
import { Ball, darker, G, lighter, Ring } from "./shapes.tsx";
import type { SurfaceName } from "./surface.ts";

/**
 * Shoes, in the leg's coordinates with the ankle at the origin and the ground 0.13 below. Each is built up like a real
 * one: a moulded sole, an upper pulled over a foot-shaped last, and what's sewn or laced onto it.
 */

const TAU = Math.PI * 2;
const GROUND = -0.13;

/** The upper as a surface: `a` round from the toe, `t` from the sole (0) up to the ankle (1). */
function last(w: number, line: (a: number) => [number, number], base: number, collar: number, r: number) {
	return (a: number, t: number): P3 => {
		const [x, z] = line(a);
		const front = Math.max(0, Math.cos(a));
		// Straight up at the heel, over a rounded toe box and up the instep at the front.
		const e = smooth(0, 1, t) * (1 - front) + front * t ** 1.25;
		const cx = Math.sin(a) * r;
		const cz = Math.cos(a) * r * 1.05 - 0.012;
		const h = base + (collar - base) * (front * Math.sin((t * Math.PI) / 2) ** 1.15 * (0.82 + 0.18 * t) + (1 - front) * t);
		const puff = 1 + (0.05 * Math.sin(Math.PI * t) * front * w) / w;
		return [(x + (cx - x) * e) * puff, h + 0.028 * front * Math.sin(Math.PI * Math.min(1, t * 1.6)) * (1 - t), z + (cz - z) * e];
	};
}

const out = (f: (a: number, t: number) => P3, a: number, t: number, by: number): P3 => {
	const e = 0.01;
	const [p, q, m, n, o] = [f(a, t), f(a + e, t), f(a - e, t), f(a, Math.min(1, t + e)), f(a, Math.max(0, t - e))];
	const A = [0, 1, 2].map((i) => q[i]! - m[i]!);
	const B = [0, 1, 2].map((i) => n[i]! - o[i]!);
	const c = [A[1]! * B[2]! - A[2]! * B[1]!, A[2]! * B[0]! - A[0]! * B[2]!, A[0]! * B[1]! - A[1]! * B[0]!];
	const l = Math.hypot(...c) || 1;
	return [p[0] + (c[0]! / l) * by, p[1] + (c[1]! / l) * by, p[2] + (c[2]! / l) * by];
};
const normal = (f: (a: number, t: number) => P3, a: number, t: number): P3 => {
	const p = f(a, t);
	const q = out(f, a, t, 1);
	return [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
};

/** Trainers: a coloured sole with a rubber bumper, a stitched leather upper, a toe cap, a padded collar, and laces. */
export function Sneaker({ d, c1, c2, y }: { d: Dims3; c1: string; c2: string; y: number }) {
	const w = Math.min(0.128, d.leg * 1.12);
	const k = `sneaker${w}`;
	const line = outline(-0.135, 0.262, [w * 0.8, w * 0.84, w]);
	const top = -0.062;
	const f = last(w, line, top, 0.05, d.leg * 0.92);
	const sole = keep(`${k}sole`, () =>
		wall(
			line,
			[
				[0.03, GROUND],
				[0.004, GROUND + 0.006],
				[-0.006, GROUND + 0.018],
				[-0.008, GROUND + 0.034],
				[-0.004, GROUND + 0.043],
				[0.004, GROUND + 0.046],
			],
			32,
		),
	);
	const foxing = keep(`${k}fox`, () =>
		wall(
			line,
			[
				[0.004, GROUND + 0.042],
				[-0.003, GROUND + 0.047],
				[-0.005, GROUND + 0.06],
				[-0.001, GROUND + 0.071],
				[0.012, GROUND + 0.074],
			],
			32,
		),
	);
	const upper = keep(`${k}upper`, () =>
		grid(
			30,
			10,
			(u, v) =>
				out(
					f,
					(u - 0.5) * TAU,
					v,
					0.004 * Math.sin(v * 40 + Math.cos((u - 0.5) * TAU) * 2) * bump(v, 0.62, 0.1) * Math.max(0, Math.cos((u - 0.5) * TAU)) ** 3,
				),
			{ closed: true },
		),
	);
	const cap = keep(`${k}cap`, () =>
		pad((s, t) => f(s * (1.02 - 0.24 * smooth(0, 1, t)), 0.02 + (t + 1) * 0.165), 0.009, { round: 0.12, puff: 0.1 }),
	);
	const capSeam = keep(`${k}capseam`, () =>
		stitches((t) => ({ p: out(f, 0.8 - t * 1.6, 0.395, 0.001), n: normal(f, 0.8 - t * 1.6, 0.395) }), 0.16, {
			steps: 12,
			w: 0.008,
			gap: 0.022,
		}),
	);
	const tongue = keep(`${k}tongue`, () =>
		pad((s, t) => out(f, s * (0.42 + 0.12 * t), 0.72 + t * 0.27, 0.004 + 0.012 * smooth(0, 1, t)), 0.014, { round: 0.2 }),
	);
	// The two flaps the laces pull together.
	const flap = (s: number) =>
		keep(`${k}flap${s}`, () => pad((x, t) => f(s * (0.74 + 0.1 * t) + x * 0.2, 0.7 + t * 0.24), 0.012, { round: 0.12, puff: 0.1 }));
	const side = (s: number) =>
		keep(`${k}side${s}`, () => pad((x, t) => f(s * 1.62 + x * 0.42 + s * t * -0.14, 0.36 + t * 0.15), 0.007, { round: 0.3, puff: 0.1 }));
	const heel = keep(`${k}heel`, () => pad((s, t) => f(Math.PI + s * 0.5, 0.58 + t * 0.36), 0.011, { round: 0.2, puff: 0.1 }));
	const hole = (s: number, i: number) => out(f, s * (0.68 + 0.05 * i), 0.55 + i * 0.13, 0.013);
	const lace = (i: number, s: number) =>
		keep(`${k}lace${i}${s}`, () => {
			const a = hole(s, i);
			const b = hole(-s, Math.min(3, i + 1));
			const mid = out(f, 0, 0.62 + i * 0.125, 0.034 + (s > 0 ? 0.006 : 0));
			return tube([a, mid, b], { r: 0.0115, h: 0.007, sides: 5, steps: 7 });
		});
	const bow = (s: number) =>
		keep(`${k}bow${s}`, () => {
			const [x, yy, z] = out(f, 0, 0.93, 0.034);
			return tube(
				[
					[x, yy, z],
					[x + s * 0.04, yy + 0.022, z + 0.014],
					[x + s * 0.07, yy + 0.004, z + 0.022],
					[x + s * 0.045, yy - 0.014, z + 0.02],
					[x, yy - 0.002, z + 0.004],
				],
				{ r: 0.0095, sides: 5, steps: 11 },
			);
		});
	const collar = keep(`${k}collar`, () =>
		tube(
			Array.from({ length: 14 }, (_, i): P3 => f((i / 14) * TAU, 0.985)),
			{ r: 0.017, sides: 6, steps: 22, closed: true },
		),
	);
	const thread = "#f7f3ea";
	return (
		<group position={[0, y, 0]}>
			<G g={sole} c={c2} of="rubber" />
			<G g={foxing} c={darker(c1, 0.04)} of="rubber" />
			<G g={upper} c={c1} of="leather" />
			<G g={cap} c={darker(c1, 0.05)} of="rubber" />
			<G g={capSeam} c={c1} of="stitch" />
			<G g={tongue} c={c1} of="canvas" />
			{[-1, 1].map((s) => (
				<group key={s}>
					<G g={flap(s)} c={darker(c1, 0.03)} of="leather" />
					<G g={side(s)} c={c2} of="leather" />
					<G g={bow(s)} c={thread} of="cotton" />
					{[0, 1, 2].map((i) => (
						<G key={i} g={lace(i, s)} c={thread} of="cotton" />
					))}
					{[0, 1, 2].map((i) => (
						<Ring key={i} r={0.0095} tube={0.004} p={hole(s, i)} rot={[-1.0, s * 0.3, 0]} c="#c9ccd2" of="metal" seg={9} />
					))}
				</group>
			))}
			<G g={heel} c={c2} of="leather" />
			<G g={collar} c={darker(c1, 0.08)} of="canvas" />
		</group>
	);
}

/** A sole: `h` thick, standing out from the upper by `lip`. */
function Sole({
	k,
	line,
	h,
	lip = 0.006,
	c,
	of = "rubber",
	up = 0,
}: {
	k: string;
	line: (a: number) => [number, number];
	h: number;
	lip?: number;
	c: string;
	of?: SurfaceName;
	up?: number;
}) {
	const y0 = GROUND + up;
	const g = keep(`${k}sole${h}${up}`, () =>
		wall(
			line,
			[
				[0.03, y0],
				[0.002 - lip, y0 + 0.005],
				[-lip, y0 + 0.012],
				[-lip, y0 + h - 0.008],
				[0.004 - lip, y0 + h - 0.002],
				[0.012, y0 + h],
			],
			32,
		),
	);
	return <G g={g} c={c} of={of} />;
}

type Shaft = { top: number; flare?: number; slouch?: number; dip?: number; of: SurfaceName };
/** The leg of a boot, from the ankle up: folds at the ankle, and a dipped top edge if it's a western one. */
function BootShaft({ k, d, c, s }: { k: string; d: Dims3; c: string; s: Shaft }) {
	const r = d.leg + 0.022;
	const edge = (a: number) => s.top + (s.dip ?? 0) * (0.5 - 0.5 * Math.cos(2 * a)) - (s.dip ?? 0);
	const at = (a: number, t: number): P3 => {
		const y = -0.02 + t * (edge(a) + 0.02);
		const k2 =
			r +
			(s.flare ?? 0) * t ** 1.6 +
			(s.slouch ?? 0) * Math.sin(y * 62 + Math.cos(a) * 1.6) * bump(y, 0.06, 0.055) * (0.6 + 0.4 * Math.cos(a));
		return [Math.sin(a) * k2, y, Math.cos(a) * k2 - 0.012 * (1 - t)];
	};
	const g = keep(`${k}shaft${s.top}`, () =>
		grid(22, 14, (u, v) => at(u * TAU, v), {
			closed: true,
			shade: (u, v) =>
				1 + Math.min(0, (s.slouch ?? 0) * 14 * Math.sin((-0.02 + v * s.top) * 62 + Math.cos(u * TAU) * 1.6) * bump(v * s.top, 0.06, 0.055)),
		}),
	);
	// The inside of the top, so there's no open pipe to look down.
	const lining = keep(`${k}lining${s.top}`, () =>
		grid(
			22,
			2,
			(u, v) => {
				const [x, y, z] = at(u * TAU, 1);
				const q = [1, 0.9, (d.leg * 0.9) / r][Math.round(v * 2)]!;
				return [x * q, y - 0.03 * v, z * q];
			},
			{ closed: true },
		),
	);
	return (
		<>
			<G g={g} c={c} of={s.of} />
			<G g={lining} c={darker(c, 0.3)} of="canvas" side="double" />
			<G g={keep(`${k}rim${s.top}`, () => hoop((a) => at(a, 1), 0.011, { n: 20, sides: 6 }))} c={darker(c, 0.1)} of={s.of} />
		</>
	);
}

/** The foot of a boot or slip-on: the last with creases over the toes, shut at the ankle. */
function Upper({
	k,
	f,
	c,
	of,
	crease = 0.004,
	open = 1,
}: {
	k: string;
	f: ReturnType<typeof last>;
	c: string;
	of: SurfaceName;
	crease?: number;
	open?: number;
}) {
	const g = keep(`${k}upper`, () =>
		grid(
			28,
			9,
			(u, v) =>
				out(
					f,
					(u - 0.5) * TAU,
					v * open,
					crease * Math.sin(v * 38 + Math.cos((u - 0.5) * TAU) * 2) * bump(v, 0.62, 0.1) * Math.max(0, Math.cos((u - 0.5) * TAU)) ** 3,
				),
			{ closed: true },
		),
	);
	return <G g={g} c={c} of={of} />;
}

/** Laces zigzagging up the front of a boot's shaft or instep: `at` is the front's line and which way it faces. */
function Laces({ k, rows, at, c, w }: { k: string; rows: number; at: (t: number, x: number) => P3; c: string; w: number }) {
	return (
		<>
			{Array.from({ length: rows }, (_, i) =>
				[-1, 1].map((s) => (
					<G
						key={`${i}${s}`}
						g={keep(`${k}lace${i}${s}`, () =>
							tube([at(i / rows, s * w), at((i + 0.5) / rows, 0), at((i + 1) / rows, -s * w)], { r: 0.009, sides: 5, steps: 6 }),
						)}
						c={c}
						of="cotton"
					/>
				)),
			)}
			{Array.from({ length: rows + 1 }, (_, i) =>
				[-1, 1].map((s) => <Ball key={`${i}${s}`} r={0.009} p={at(i / rows, s * w)} c="#c9ccd2" of="metal" />),
			)}
		</>
	);
}

/** A low shoe cut away over the foot: `cut` says how far up the front goes, by angle. */
function Slip({
	k,
	w,
	c,
	skin,
	sock,
	d,
	of,
	cut,
	band,
}: {
	k: string;
	w: number;
	c: string;
	skin: string;
	sock?: string | undefined;
	d: Dims3;
	of: SurfaceName;
	cut: (a: number) => number;
	band?: string;
}) {
	const line = outline(-0.12, 0.225, [w * 0.74, w * 0.8, w * 0.86]);
	const f = last(w, line, GROUND + 0.018, 0.035, d.leg * 0.9);
	const g = keep(`${k}slip`, () => grid(32, 6, (u, v) => out(f, (u - 0.5) * TAU, v * cut((u - 0.5) * TAU), 0.007), { closed: true }));
	const rim = keep(`${k}rim`, () => hoop((a) => out(f, a, cut(a), 0.004), 0.0085, { n: 26, sides: 5, steps: 36 }));
	return (
		<>
			<BareFoot d={d} skin={skin} {...(sock && { sock })} />
			<Sole k={k} line={line} h={0.02} c={darker(c, 0.35)} />
			<G g={g} c={c} of={of} />
			<G g={rim} c={band ?? darker(c, 0.1)} of={of} />
		</>
	);
}

/** A bare foot, or one in a sock with no toes to see: an instep running down to five toes, with an ankle bone either side. */
export function BareFoot({ d, skin, sock }: { d: Dims3; skin: string; sock?: string }) {
	const w = Math.min(0.112, d.leg * 0.98);
	const k = `foot${w}`;
	const line = outline(-0.115, 0.165, [w * 0.68, w * 0.72, w * 0.95]);
	const f = last(w, line, GROUND + 0.035, 0.04, d.leg * 0.8);
	const top = keep(`${k}top`, () => grid(26, 9, (u, v) => f((u - 0.5) * TAU, v), { closed: true }));
	const under = keep(`${k}under`, () =>
		wall(
			line,
			[
				[0.05, GROUND + 0.006],
				[0.018, GROUND + 0.008],
				[0.003, GROUND + 0.02],
				[0, GROUND + 0.036],
			],
			26,
		),
	);
	const bare = useContext(Hide);
	const [c, of] = sock ? [sock, "cotton" as const] : [skin, bare];
	return (
		<>
			<G g={top} c={c} of={of} />
			<G g={under} c={c} of={of} />
			{!sock &&
				[-2, -1, 0, 1, 2].map((i) => (
					<Ball
						key={i}
						r={0.0235 - 0.001 * Math.abs(i)}
						p={[i * w * 0.36, GROUND + 0.026, 0.158 - 0.006 * i * i]}
						s={[0.92, 0.9, 1.5]}
						c={c}
						of={of}
					/>
				))}
			{sock && <Ball r={w * 0.86} p={[0, GROUND + 0.036, 0.115]} s={[1.02, 0.42, 0.75]} c={c} of={of} />}
		</>
	);
}

const WHITE = "#f7f3ea";
const STEEL = "#c9ccd2";

export const SHOES_3D = new Set([
	"shoes-sneakers",
	"shoes-hightops",
	"shoes-flats",
	"shoes-sandals",
	"shoes-boots",
	"shoes-rainboots",
	"shoes-maryjanes",
	"shoes-cowboy",
	"shoes-slippers",
	"shoes-skates",
	"shoes-elf",
]);

/** What's on a foot: the shoe, or the foot itself. */
export function Foot({ item, d, w, skin, sock }: { item?: string; d: Dims3; w: Wear; skin: string; sock?: string | undefined }) {
	const y = Y.ankle - Y.hip;
	if (item === "shoes-sneakers") return <Sneaker d={d} c1={w.c1} c2={w.c2} y={y} />;
	return (
		<group position={[0, y, 0]}>
			<Shoe {...(item && { item })} d={d} w={w} skin={skin} sock={sock} />
		</group>
	);
}

function Shoe({ item, d, w: { c1, c2 }, skin, sock }: { item?: string; d: Dims3; w: Wear; skin: string; sock?: string | undefined }) {
	const w = Math.min(0.128, d.leg * 1.12);
	const k = `${item}${w}`;
	const round = outline(-0.135, 0.255, [w * 0.8, w * 0.84, w]);
	const boot = last(w, round, GROUND + 0.03, 0.06, d.leg * 0.98);
	const dark = darker(c1, 0.5);
	switch (item) {
		case "shoes-hightops":
		case "shoes-skates": {
			const skates = item === "shoes-skates";
			const front = (t: number, x: number): P3 => {
				// Up the instep, then up the front of the ankle.
				const p = t < 0.4 ? out(boot, (x / w) * 0.7, 0.62 + t * 0.85, 0.014) : ([x, 0.03 + (t - 0.4) * 0.28, d.leg + 0.036] as P3);
				return p;
			};
			return (
				<group position={[0, skates ? 0.05 : 0, 0]}>
					<Sole k={k} line={round} h={0.048} c={WHITE} />
					<Upper k={k} f={boot} c={c1} of={skates ? "leather" : "canvas"} />
					<BootShaft k={k} d={d} c={c1} s={{ top: 0.2, flare: 0.012, slouch: 0.004, of: skates ? "leather" : "canvas" }} />
					<G
						g={keep(`${k}cap`, () =>
							pad((s, t) => boot(s * (1.05 - 0.24 * smooth(0, 1, t)), 0.02 + (t + 1) * 0.17), 0.01, { round: 0.12, puff: 0.1 }),
						)}
						c={WHITE}
						of="rubber"
					/>
					<Laces k={k} rows={5} at={front} c={WHITE} w={0.034} />
					{/* A round patch on the outside of each ankle, in the second colour. */}
					{[-1, 1].map((s) => (
						<Ball key={s} r={0.036} p={[s * (d.leg + 0.026), 0.075, 0]} s={[0.2, 1, 1]} c={c2} of="rubber" />
					))}
					<G
						g={keep(`${k}stripe`, () =>
							hoop((a) => [Math.sin(a) * (d.leg + 0.034), 0.165, Math.cos(a) * (d.leg + 0.034)], 0.009, { sides: 5 }),
						)}
						c={c2}
						of="cotton"
					/>
					{skates && (
						<>
							<G
								g={keep(`${k}plate`, () => pad((s, t) => [s * w * 0.55, GROUND - 0.004, 0.05 + t * 0.15], 0.014, { round: 0.2, puff: 0 }))}
								c={STEEL}
								of="metal"
								side="double"
							/>
							{[-0.07, 0.17].map((z) => (
								<group key={z}>
									<Ball r={0.02} p={[0, GROUND - 0.022, z]} s={[2.4, 0.8, 1]} c={STEEL} of="metal" />
									{[-1, 1].map((s) => (
										<group key={s} position={[s * w * 0.62, GROUND - 0.018, z]} rotation={[0, Math.PI / 2, 0]}>
											<G
												g={keep("skate-wheel", () =>
													grid(
														18,
														6,
														(u, v) => {
															const b = (v - 0.5) * Math.PI;
															const r = v < 0.01 || v > 0.99 ? 0.004 : 0.024 + 0.014 * Math.cos(b) ** 0.4;
															return [Math.cos(u * TAU) * r, Math.sin(u * TAU) * r, Math.sin(b) * 0.022];
														},
														{ closed: true, flip: true },
													),
												)}
												c={c2}
												of="rubber"
												side="double"
											/>
											<Ball r={0.012} p={[0, 0, s * 0.02]} c={STEEL} of="metal" />
										</group>
									))}
								</group>
							))}
							<Ball r={0.026} p={[0, GROUND - 0.006, 0.235]} s={[1, 1.1, 0.9]} c={c2} of="rubber" />
						</>
					)}
				</group>
			);
		}
		case "shoes-flats":
			return (
				<>
					<Slip k={k} w={w} c={c1} skin={skin} sock={sock} d={d} of="satin" cut={(a) => 0.27 + 0.5 * smooth(0.5, 1.7, Math.abs(a))} />
					{[-1, 1].map((s) => (
						<Ball key={s} r={0.02} p={[s * 0.019, -0.045, 0.185]} s={[1.2, 0.8, 0.5]} c={darker(c1, 0.08)} of="satin" />
					))}
					<Ball r={0.009} p={[0, -0.045, 0.195]} c={darker(c1, 0.16)} of="satin" />
				</>
			);
		case "shoes-maryjanes":
			return (
				<>
					<Slip k={k} w={w} c={c1} skin={skin} sock={sock} d={d} of="patent" cut={(a) => 0.29 + 0.55 * smooth(0.5, 1.7, Math.abs(a))} />
					<Strap k={k} d={d} w={w} at={0.72} c={c1} of="patent" />
					<Ball r={0.013} p={[w * 0.72, -0.035, 0.065]} c={STEEL} of="metal" />
				</>
			);
		case "shoes-sandals": {
			const line = outline(-0.125, 0.2, [w * 0.76, w * 0.8, w * 0.98]);
			return (
				<>
					<BareFoot d={d} skin={skin} {...(sock && { sock })} />
					<Sole k={k} line={line} h={0.024} lip={0.008} c={darker(c1, 0.3)} />
					<Strap k={`${k}toe`} d={d} w={w} at={0.3} c={c1} of="leather" wide={0.026} />
					<Strap k={`${k}mid`} d={d} w={w} at={0.68} c={c1} of="leather" wide={0.02} />
					<G
						g={keep(`${k}heel`, () =>
							tube(
								[
									[-w * 0.62, -0.045, 0.03],
									[-w * 0.75, -0.02, -0.05],
									[0, 0, -0.125],
									[w * 0.75, -0.02, -0.05],
									[w * 0.62, -0.045, 0.03],
								],
								{ r: 0.016, h: 0.006, up: (_, p) => p.clone().setY(0), sides: 8, steps: 18 },
							),
						)}
						c={c1}
						of="leather"
					/>
					<Ring r={0.015} tube={0.005} p={[w * 0.74, -0.03, 0.04]} rot={[0, 1.2, 0]} c="#e8b93c" of="metal" seg={10} />
				</>
			);
		}
		case "shoes-boots":
			return (
				<>
					<Sole k={k} line={round} h={0.042} lip={0.01} c={dark} />
					<G
						g={keep(`${k}welt`, () =>
							stitches(
								(t) => {
									const [x, z] = round((t - 0.5) * TAU);
									return { p: [x * 1.03, GROUND + 0.045, z * 1.03], n: [0, 1, 0] };
								},
								0.8,
								{ steps: 40, w: 0.007 },
							),
						)}
						c={c1}
						of="stitch"
					/>
					<Upper k={k} f={boot} c={c1} of="leather" crease={0.006} />
					<BootShaft k={k} d={d} c={c1} s={{ top: 0.35, flare: 0.012, slouch: 0.009, of: "leather" }} />
					<Laces
						k={k}
						rows={7}
						at={(t, x) =>
							t < 0.28 ? out(boot, (x / w) * 0.7, 0.64 + t * 1.2, 0.014) : [x, 0.03 + (t - 0.28) * 0.38, d.leg + 0.034 + 0.01 * t]
						}
						c={dark}
						w={0.034}
					/>
					<G
						g={keep(`${k}tab`, () =>
							tube(
								[
									[0, 0.3, -d.leg - 0.036],
									[0, 0.37, -d.leg - 0.05],
									[0, 0.34, -d.leg - 0.022],
								],
								{ r: 0.014, h: 0.005, up: (_, p) => p.clone().set(0, 0, 1), sides: 6, steps: 8 },
							),
						)}
						c={dark}
						of="canvas"
					/>
				</>
			);
		case "shoes-rainboots":
			return (
				<>
					<Sole k={k} line={round} h={0.04} lip={0.01} c={darker(c1, 0.28)} />
					<Upper k={k} f={boot} c={c1} of="patent" crease={0.003} />
					<BootShaft k={k} d={d} c={c1} s={{ top: 0.33, flare: 0.024, slouch: 0.003, of: "patent" }} />
					<G
						g={keep(`${k}band`, () =>
							hoop((a) => [Math.sin(a) * (d.leg + 0.044), 0.285, Math.cos(a) * (d.leg + 0.044)], 0.012, { sides: 6 }),
						)}
						c={darker(c1, 0.16)}
						of="patent"
					/>
				</>
			);
		case "shoes-cowboy": {
			const toe = outline(-0.13, 0.29, [w * 0.74, w * 0.78, w * 0.84]);
			const f = last(w * 0.92, toe, GROUND + 0.03, 0.06, d.leg * 0.98);
			return (
				<>
					<Sole k={k} line={toe} h={0.022} up={0.018} lip={0.008} c={dark} />
					<G
						g={keep(`${k}heel`, () =>
							wall(
								outline(-0.135, -0.03, [w * 0.68, w * 0.72, w * 0.7]),
								[
									[0.02, GROUND],
									[0.004, GROUND + 0.003],
									[0, GROUND + 0.03],
									[-0.004, GROUND + 0.05],
								],
								18,
							),
						)}
						c={dark}
						of="wood"
					/>
					<Upper k={k} f={f} c={c1} of="leather" crease={0.006} />
					<BootShaft k={k} d={d} c={c1} s={{ top: 0.38, flare: 0.022, slouch: 0.006, dip: 0.055, of: "leather" }} />
					{/* Stitched flames on each side of the shaft. */}
					{[-1, 1].map((s) =>
						[0, 1].map((i) => (
							<G
								key={`${s}${i}`}
								g={keep(`${k}flame${s}${i}`, () => {
									const at = (a: number, yy: number): P3 => [
										Math.sin(a) * (d.leg + 0.031 + 0.022 * (yy / 0.38) ** 1.6),
										yy,
										Math.cos(a) * (d.leg + 0.031 + 0.022 * (yy / 0.38) ** 1.6),
									];
									const m = s * (Math.PI / 2);
									const wide = 0.55 - i * 0.22;
									return tube(
										[at(m - wide * 0.4, 0.09), at(m - wide, 0.19), at(m, 0.29 - i * 0.04), at(m + wide, 0.19), at(m + wide * 0.4, 0.09)],
										{ r: 0.0055, sides: 5, steps: 18 },
									);
								})}
								c={lighter(c1, 0.35)}
								of="cotton"
							/>
						)),
					)}
					{[-1, 1].map((s) => (
						<G
							key={s}
							g={keep(`${k}pull${s}`, () =>
								tube(
									[
										[s * (d.leg + 0.05), 0.33, 0],
										[s * (d.leg + 0.062), 0.4, 0],
										[s * (d.leg + 0.036), 0.36, 0],
									],
									{ r: 0.016, h: 0.005, up: (_, p) => p.clone().set(1, 0, 0), sides: 6, steps: 8 },
								),
							)}
							c={darker(c1, 0.12)}
							of="leather"
						/>
					))}
				</>
			);
		}
		case "shoes-slippers": {
			const f = last(w * 1.08, outline(-0.14, 0.25, [w * 0.9, w * 0.95, w * 1.08]), GROUND + 0.02, 0.02, d.leg * 1.02);
			return (
				<>
					<Sole k={k} line={outline(-0.14, 0.25, [w * 0.9, w * 0.95, w * 1.08])} h={0.026} c={darker(c1, 0.2)} of="fleece" />
					<Upper k={k} f={f} c={c1} of="fleece" crease={0} />
					<G g={keep(`${k}ruff`, () => hoop((a) => f(a, 0.97), 0.024, { sides: 8 }))} c={lighter(c1, 0.3)} of="fleece" />
					{[-1, 1].map((s) => (
						<group key={s} position={[s * 0.045, -0.01, 0.1]} rotation={[-0.45, 0, s * -0.25]}>
							<Ball r={0.034} p={[0, 0.06, 0]} s={[0.75, 2.1, 0.5]} c={c1} of="fleece" />
							<Ball r={0.022} p={[0, 0.06, 0.012]} s={[0.7, 2.3, 0.4]} c={lighter(c1, 0.4)} of="fleece" />
							<Ball r={0.009} p={[s * -0.004, -0.048, 0.098]} c="#33272b" of="patent" />
						</group>
					))}
					<Ball r={0.012} p={[0, -0.065, 0.238]} s={[1.2, 0.9, 0.8]} c="#e58a9c" of="satin" />
				</>
			);
		}
		case "shoes-elf": {
			const f = last(w, round, GROUND + 0.02, 0.05, d.leg * 0.98);
			return (
				<>
					<Sole k={k} line={round} h={0.022} c={darker(c1, 0.3)} of="leather" />
					<Upper k={k} f={f} c={c1} of="fleece" />
					{/* The toe curls up and back over itself, with a bell on the end. */}
					<G
						g={keep(`${k}curl`, () =>
							tube(
								[
									[0, -0.075, 0.2],
									[0, -0.07, 0.275],
									[0, -0.01, 0.325],
									[0, 0.045, 0.295],
									[0, 0.04, 0.255],
								],
								{ r: (t) => 0.058 * (1 - t) ** 0.8 + 0.012, sides: 10, steps: 18 },
							),
						)}
						c={c1}
						of="fleece"
					/>
					<Ball r={0.024} p={[0, 0.03, 0.245]} c="#e8b93c" of="metal" />
					<G
						g={keep(`${k}points`, () =>
							grid(
								40,
								3,
								(u, v) => {
									const a = u * TAU;
									const r = d.leg + 0.03 + 0.026 * (1 - v);
									const drop = 0.03 + 0.05 * Math.abs(((u * 8) % 1) * 2 - 1);
									return [Math.sin(a) * r, 0.07 - (1 - v) * drop, Math.cos(a) * r];
								},
								{ closed: true },
							),
						)}
						c={darker(c1, 0.14)}
						of="fleece"
						side="double"
					/>
					<G
						g={keep(`${k}cuff`, () =>
							hoop((a) => [Math.sin(a) * (d.leg + 0.024), 0.072, Math.cos(a) * (d.leg + 0.024)], 0.017, { sides: 7 }),
						)}
						c={darker(c1, 0.14)}
						of="fleece"
					/>
				</>
			);
		}
		default:
			return <BareFoot d={d} skin={skin} {...(sock && { sock })} />;
	}
}

/** A strap over the foot, from one side of the sole to the other. */
function Strap({
	k,
	d,
	w,
	at,
	c,
	of,
	wide = 0.015,
}: {
	k: string;
	d: Dims3;
	w: number;
	at: number;
	c: string;
	of: SurfaceName;
	wide?: number;
}) {
	const g = keep(`${k}strap${at}`, () => {
		const f = last(w, outline(-0.115, 0.165, [w * 0.68, w * 0.72, w * 0.95]), GROUND + 0.035, 0.03, d.leg * 0.9);
		// Straight across: the same distance forward all the way over.
		const z = 0.165 - at * 0.15;
		return tube(
			Array.from({ length: 9 }, (_, i): P3 => {
				const x = (i / 8) * 2 - 1;
				const p = f(0, at);
				const side = w * 0.88;
				return [x * side, GROUND + 0.015 + (p[1] - GROUND + 0.004) * Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 3)), z];
			}),
			{ r: wide, h: 0.006, up: (_, p) => p.clone().set(p.x * 1.2, p.y - GROUND, 0), sides: 8, steps: 20 },
		);
	});
	return <G g={g} c={c} of={of} />;
}
