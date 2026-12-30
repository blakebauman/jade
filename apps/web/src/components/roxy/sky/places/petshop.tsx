import { FINISH } from "@jade/gloss";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { Model } from "../../world/Model.tsx";
import { useWake } from "../../world/pace.tsx";
import { modelOf } from "../models.ts";
import { Built, Toy } from "../paint.tsx";
import { type Arch, type Palette, plate, shell } from "../room.ts";
import { ball, box, cone, cut, cyl, gearShape, group, type Piece, part, ring, round, turned, type V3 } from "../sculpt.ts";
import { Floor } from "./Floor.tsx";
import { BRASS, BUTTER, CORAL, CREAM, Holo, LILAC, lamp, MINT, PEARL, plant, print, rug, secretShelves, stool, wallShelf } from "./kit.tsx";
import type { MachineState, SkyPlace } from "./types.ts";

/** The pet shop: animals to meet, a chair to be groomed in, and a machine that builds robot ones. */

const { wet, vinyl, satin, matte } = FINISH;
const palette: Palette = {
	wall: "#f8f6ff",
	side: "#efecfb",
	trim: "#a99be0",
	base: "#d9cff3",
	hull: "#f6efe6",
	accent: "#ffc48f",
	nook: "#5fb8b4",
	panel: "#d5efe8",
};
const PEACH = "#ffbd94";

const BACK: Arch[] = [
	{ at: 1.7, w: 1.5, y0: 1.5, y1: 3.65 },
	{ at: 3.7, w: 1.5, y0: 1.5, y1: 3.65 },
];
const LEFT: Arch[] = [{ at: 1.55, w: 1.4, y0: 1.5, y1: 3.65 }];

const paw = (c: string, s: number): Piece[] => [
	part(ball(0.13 * s, 14), c, { p: [0, -0.05 * s, 0], s: [0.3, 0.85, 1.1] }, satin),
	...[-0.15, -0.05, 0.05, 0.15].map((z) =>
		part(ball(0.05 * s, 10), c, { p: [0, (0.13 - Math.abs(z) * 0.35) * s, z * s], s: [0.3, 1.2, 1] }, satin),
	),
];

function room(): Piece[] {
	const out = shell(palette, BACK, LEFT);
	// ── The counter: a long loaf with paw prints down its front ──
	out.push(
		part(plate(1, 1.2, 4.4, 2.2, 0.36, 0.86, 0.03), PEACH, { p: [0, 0.9, 0] }, vinyl),
		part(plate(0.96, 1.16, 4.44, 2.24, 0.4, 0.12, 0.03), LILAC, { p: [0, 0.15, 0] }, wet),
		part(plate(0.9, 1.1, 4.5, 2.3, 0.42, 0.11, 0.035), PEARL, { p: [0, 1, 0] }, wet),
	);
	for (const x of [1.6, 2.4, 3.2, 4]) out.push(...group(paw("#fff6ee", 1.1), { p: [x, 0.52, 2.215], r: [0, Math.PI / 2, 0] }));
	// Treat jars and a till.
	for (const [i, c] of (["#ffb16a", "#f58f9f", "#93d67c"] as const).entries())
		out.push(
			part(cyl(0.12, 0.12, 0.2), c, { p: [1.55 + i * 0.34, 1.11, 1.4] }, satin),
			part(cyl(0.145, 0.145, 0.34), "#eafaff", { p: [1.55 + i * 0.34, 1.17, 1.4] }, wet, "glass"),
			part(cyl(0.15, 0.15, 0.06), BRASS, { p: [1.55 + i * 0.34, 1.37, 1.4] }, wet),
			part(ball(0.05, 10), BRASS, { p: [1.55 + i * 0.34, 1.43, 1.4] }, wet),
		);
	// ── The workbench, with pegs of cogs over it ──
	out.push(
		part(plate(5.95, 1.15, 9.35, 2.15, 0.3, 0.12, 0.035), CREAM, { p: [0, 0.9, 0] }, wet),
		part(plate(6.05, 1.25, 9.25, 2.05, 0.26, 0.16, 0.03), LILAC, { p: [0, 0.79, 0] }, vinyl),
		...[6.25, 9.05].flatMap((x) => [1.45, 1.87].map((z) => part(cyl(0.06, 0.05, 0.66, 12), BRASS, { p: [x, 0.33, z] }, wet))),
		part(box(1.1, 0.5, 0.7, 0.2), MINT, { p: [7.65, 0.27, 1.62] }, vinyl),
		part(box(0.9, 0.04, 0.03, 0.4), BRASS, { p: [7.65, 0.38, 1.99] }, wet),
		part(box(1.05, 0.6, 0.05, 0.2), MINT, { p: [6.75, 2.25, 0.06] }, satin),
		part(cut(gearShape(9, 0.21, 0.16), 0.05), BRASS, { p: [6.48, 2.28, 0.1] }, wet),
		part(cut(gearShape(8, 0.15, 0.11), 0.05), CORAL, { p: [6.8, 2.38, 0.1] }, wet),
		part(cut(gearShape(7, 0.13, 0.09), 0.05), LILAC, { p: [7.02, 2.17, 0.1] }, wet),
	);
	out.push(...wallShelf(PEACH, CREAM), ...plant([8.15, 2.695, 0.36], LILAC), ...plant([9.2, 2.695, 0.36], MINT));
	// ── The pen: a low glass ring on a cushioned base, with a little house ──
	const [px, pz] = PEN;
	out.push(
		part(cyl(0.86, 0.9, 0.16, 40), PEACH, { p: [px, 0.08, pz] }, vinyl),
		part(cyl(0.79, 0.79, 0.03, 40), "#c5ecb4", { p: [px, 0.17, pz] }, matte),
		part(cyl(0.83, 0.83, 0.42, 40), "#eafaff", { p: [px, 0.36, pz] }, wet, "glass"),
		part(ring(0.83, 0.035, Math.PI * 2, 44), BRASS, { p: [px, 0.57, pz], r: [Math.PI / 2, 0, 0] }, wet),
		part(
			turned(
				[
					[0.16, 0],
					[0.19, 0.03],
					[0.17, 0.08],
					[0.12, 0.05],
					[0, 0.05],
				],
				20,
			),
			CORAL,
			{ p: [px + 0.38, 0.185, pz + 0.36] },
			wet,
		),
	);
	// ── The giant pillow and the grooming corner's rug ──
	out.push(
		part(ball(0.5, 28), LILAC, { p: [7.95, 0.2, 5.65], s: [2.35, 0.44, 1.6] }, matte),
		part(ball(0.5, 24), "#d8cbf6", { p: [7.9, 0.3, 5.65], s: [1.9, 0.28, 1.22] }, matte),
		...round(4, (a) =>
			part(ball(0.09, 12), BUTTER, { p: [7.95 + Math.cos(a + 0.62) * 1.17, 0.2, 5.65 + Math.sin(a + 0.62) * 0.98] }, satin),
		),
		...rug(2.1, 5.9, 1.35, "#ffd9c7", "#ffeadf"),
		...rug(5.1, 3.1, 0.95, "#bfe9dd", "#dcf5ee"),
		...stool(2.2, 3.2, 0.55, PEACH),
	);
	// A grooming tower: brushes, a bottle and a round mirror.
	out.push(
		part(cyl(0.3, 0.34, 0.8, 24), MINT, { p: [0.75, 0.4, 6.7] }, vinyl),
		part(cyl(0.36, 0.36, 0.06, 26), PEARL, { p: [0.75, 0.83, 6.7] }, wet),
		part(cyl(0.07, 0.08, 0.22, 14), "#ff9ec1", { p: [0.68, 0.97, 6.82] }, wet),
		part(cyl(0.035, 0.035, 0.07, 10), BRASS, { p: [0.68, 1.11, 6.82] }, wet),
		part(box(0.09, 0.05, 0.3, 0.4), LILAC, { p: [0.88, 0.9, 6.7], r: [0, 0.6, 0] }, wet),
		part(ring(0.36, 0.05), BRASS, { p: [0.08, 1.95, 5.95], r: [0, Math.PI / 2, 0] }, wet),
		part(cyl(0.35, 0.35, 0.03, 30), "#d5f4fb", { p: [0.06, 1.95, 5.95], r: [0, 0, Math.PI / 2] }, wet),
	);
	out.push(...print(7, 2.05, LILAC, paw("#ff9ec1", 1.15)));
	out.push(...lamp(2.7, 0.95, 0.5, 0.22), ...lamp(5.1, 1, 0.36, 0.2));
	out.push(...secretShelves("#8adbd2", ["#ffb16a", "#8ff1ff", "#ff9ec1", "#ffe08a", "#c9b8ff"]));
	return out;
}
const PEN = [8.9, 3.65] as const;

const builderStandIn = (): Piece[] => [
	part(box(1.2, 1.4, 1.1, 0.2), PEARL, { p: [0, 0.7, 0] }, wet),
	part(cyl(0.7, 0.4, 0.5, 24), CORAL, { p: [0, 1.7, 0] }, wet),
];
const steam = () => [part(ball(0.12, 10), "#ffffff", {}, matte, "glow")];

/** The pet builder: it shakes and puffs while it works, and what's gone in shows in its hopper. */
function Builder({ inside, busy }: MachineState) {
	const g = useRef<Group>(null);
	const puffs = useRef<Group>(null);
	const reduced = useMemo(prefersReducedMotion, []);
	const wake = useWake();
	useFrame(({ clock }) => {
		const t = clock.elapsedTime;
		const on = busy && !reduced;
		if (g.current) {
			g.current.rotation.z = on ? Math.sin(t * 34) * 0.022 : 0;
			g.current.scale.set(1 + (on ? Math.sin(t * 17) * 0.03 : 0), 1 - (on ? Math.sin(t * 17) * 0.03 : 0), 1);
		}
		puffs.current?.children.forEach((p, i) => {
			const k = (t * 1.4 + i / 5) % 1;
			p.visible = on;
			p.position.set(Math.sin(i * 2.3) * 0.35, 2 + k * 1.2, Math.cos(i * 1.7) * 0.25);
			p.scale.setScalar(Math.sin(k * Math.PI) * 1.5);
		});
		if (busy) wake();
	});
	return (
		<group position={[5.1, 0, 1.7]}>
			<group ref={g}>
				<Model id="sky-petbuilder" height={2.15} at={[0, 0, 0]} rot={-Math.PI / 2} fallback={<Built make={builderStandIn} />} />
				{inside.map((kind, i) => {
					const m = modelOf(kind);
					return (
						m && (
							<group key={`${i}${kind}`} position={[i ? 0.2 : -0.2, 1.82, i ? -0.05 : 0.08]} rotation={[0.3, i * 2, 0.2]}>
								<Toy baked={m} />
							</group>
						)
					);
				})}
			</group>
			<group ref={puffs}>
				{[0, 1, 2, 3, 4].map((i) => (
					<group key={i} visible={false}>
						<Built make={steam} cast={false} />
					</group>
				))}
			</group>
		</group>
	);
}

const bunnyStandIn = () => [
	part(ball(0.2, 14), PEARL, { p: [0, 0.2, 0] }, matte),
	part(cone(0.05, 0.2, 8), PEARL, { p: [0, 0.45, 0] }, matte),
];
/** The animals waiting to be met: a hop now and then. */
function Pen() {
	const a = useRef<Group>(null);
	const b = useRef<Group>(null);
	const reduced = useMemo(prefersReducedMotion, []);
	const wake = useWake();
	useFrame(({ clock }) => {
		if (reduced) return;
		const t = clock.elapsedTime;
		const hop = (g: Group | null, at: number) => {
			const k = (t + at) % 3.4;
			if (g) g.position.y = 0.19 + (k < 0.45 ? Math.sin((k / 0.45) * Math.PI) * 0.17 : 0);
		};
		hop(a.current, 0);
		hop(b.current, 1.6);
		wake("ambient");
	});
	return (
		<>
			<group ref={a} position={[PEN[0] - 0.22, 0.19, PEN[1] + 0.2]} rotation={[0, 0.5, 0]} userData={{ noCast: true }}>
				<Model id="pet-bunny" height={0.62} at={[0, 0, 0]} rot={-Math.PI / 2} fallback={<Built make={bunnyStandIn} cast={false} />} />
			</group>
			<group ref={b} position={[PEN[0] + 0.32, 0.19, PEN[1] - 0.25]} rotation={[0, 0.2, 0]} userData={{ noCast: true }}>
				<Model
					id="pet-hamster"
					height={0.4}
					at={[0, 0, 0]}
					rot={-Math.PI / 2}
					tint="#ffcf9b"
					fallback={<Built make={bunnyStandIn} cast={false} />}
				/>
			</group>
		</>
	);
}

/** A big paw and a heart: the animals are looking for a home. */
function pawSign(x: CanvasRenderingContext2D, w: number, h: number) {
	x.beginPath();
	x.ellipse(w * 0.32, h * 0.6, 58, 46, 0, 0, 7);
	x.fill();
	for (const [dx, dy] of [
		[-66, -46],
		[-24, -84],
		[24, -84],
		[66, -46],
	] as const) {
		x.beginPath();
		x.ellipse(w * 0.32 + dx, h * 0.6 + dy, 19, 27, dx * 0.004, 0, 7);
		x.fill();
	}
	const cx = w * 0.72;
	const cy = h * 0.44;
	x.beginPath();
	x.moveTo(cx, cy + 74);
	x.bezierCurveTo(cx - 120, cy - 8, cx - 62, cy - 92, cx, cy - 28);
	x.bezierCurveTo(cx + 62, cy - 92, cx + 120, cy - 8, cx, cy + 74);
	x.stroke();
}

const chairStandIn = () => [
	part(box(0.8, 0.6, 0.8, 0.3), CORAL, { p: [0, 0.6, 0] }, satin),
	part(cyl(0.3, 0.35, 0.3), BRASS, { p: [0, 0.15, 0] }, wet),
];
const GROOM: V3 = [2, 0, 5.9];

function Room({ machine }: { machine: MachineState; open: boolean }) {
	return (
		<>
			<Floor kind="hex" base="#fbf4ea" second="#efe2f3" />
			<Built make={room} />
			<Builder {...machine} />
			<Pen />
			<Model
				id="sky-groomchair"
				height={1.35}
				at={GROOM}
				rot={0}
				fallback={
					<group position={GROOM}>
						<Built make={chairStandIn} />
					</group>
				}
			/>
			<group position={[3.75, 1, 1.45]} userData={{ noCast: true }}>
				<Built make={fishbowl} cast={false} />
				<Model id="pet-goldfish" height={0.17} at={[0, 0.16, 0]} rot={-0.4} tint="#ff9b52" fallback={null} />
			</group>
			<Holo draw={pawSign} at={[5.4, 3.05, 0.2]} size={[1.4, 0.7]} colour="#ff8fae" />
		</>
	);
}
const fishbowl = (): Piece[] => [
	part(ball(0.27, 24), "#eafaff", { p: [0, 0.25, 0] }, wet, "glass"),
	part(cyl(0.23, 0.16, 0.05, 24), "#ffe08a", { p: [0, 0.06, 0] }, satin),
	part(ring(0.16, 0.022), BRASS, { p: [0, 0.47, 0], r: [Math.PI / 2, 0, 0] }, wet),
];

export const petshop: SkyPlace = {
	palette,
	Room,
	spots: [{ id: "adopt", at: { x: PEN[0], y: 0.8, z: PEN[1] }, r: 0.95 }],
	finds: {
		"petshop-bone": { x: 6.35, y: 0, z: 6.9 },
		"petshop-yarn": { x: 3.7, y: 0, z: 7.2 },
		"petshop-carrot": { x: 9.35, y: 0, z: 4.85 },
		"petshop-fishfood": { x: 3.2, y: 1, z: 1.4 },
		"petshop-collar": { x: 0.75, y: 0.86, z: 6.62 },
	},
};
