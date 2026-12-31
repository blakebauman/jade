import { FINISH } from "@jade/gloss";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AdditiveBlending, CanvasTexture, DoubleSide, type Group, type Mesh, type MeshBasicMaterial, SRGBColorSpace } from "three";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { Model } from "../../world/Model.tsx";
import { useWake } from "../../world/pace.tsx";
import { Built } from "../paint.tsx";
import { ball, bend, box, cyl, group, type Piece, part, ring, type V3 } from "../sculpt.ts";

/** What the city's places share: shelves, lamps, plants, the robots, and sheets of light. */

const { wet, vinyl, satin } = FINISH;
export const CORAL = "#f0897c";
export const MINT = "#93dbc6";
export const CREAM = "#fff6e8";
export const BRASS = "#dba94f";
export const LILAC = "#b9a2ec";
export const PEARL = "#fbf6f0";
export const BUTTER = "#ffe39d";
export const LEAF = "#6cc27a";

/** A little plant in a pot, standing at `p`. */
export const plant = (p: V3, pot: string, s = 1): Piece[] =>
	group(
		[
			part(cyl(0.13, 0.09, 0.17, 16), pot, { p: [0, 0.085, 0] }, satin),
			...[0, 1.26, 2.5, 3.77, 5.03].map((a) =>
				part(
					ball(0.12, 10),
					LEAF,
					{
						p: [Math.cos(a) * 0.09, 0.25, Math.sin(a) * 0.09],
						r: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6],
						s: [0.45, 1.3, 0.45],
					},
					satin,
				),
			),
		],
		{ p, s },
	);

/** Long shelves on the back wall from `x0` to `x1`, their tops at `ys`. What stands on them is real, and can be taken. */
export const longShelves = (x0: number, x1: number, ys: readonly number[], board: string, edge: string): Piece[] =>
	ys.flatMap((y) => [
		part(box(x1 - x0, 0.11, 0.6, 0.45), board, { p: [(x0 + x1) / 2, y - 0.055, 0.35] }, wet),
		part(box(x1 - x0, 0.05, 0.05, 0.4), edge, { p: [(x0 + x1) / 2, y - 0.06, 0.66] }, wet),
		...[x0 + 0.28, x1 - 0.28].map((x) =>
			part(
				bend(
					[
						[x, y - 0.42, 0.04],
						[x, y - 0.36, 0.3],
						[x, y - 0.1, 0.52],
					],
					0.032,
					10,
				),
				BRASS,
				{},
				wet,
			),
		),
	]);

/**
 * A low open unit against the left wall from `z0` to `z1`, with tops at 0.3 and `y`. Near the front it has to stay about
 * this low: anything taller stands between the camera and the secret room's floor.
 */
export const lowUnit = (z0: number, z1: number, y: number, frame: string, board: string, edge: string): Piece[] => {
	const [mid, len] = [(z0 + z1) / 2, z1 - z0];
	return [
		part(box(0.07, y + 0.3, len, 0.3), "#fff0d2", { p: [0.06, (y + 0.42) / 2, mid] }, satin),
		...[z0, z1].map((z) => part(box(0.74, y + 0.3, 0.13, 0.4), frame, { p: [0.4, (y + 0.34) / 2, z] }, wet)),
		part(box(0.76, 0.28, len + 0.06, 0.3), frame, { p: [0.4, 0.15, mid] }, wet),
		part(box(0.76, 0.11, len + 0.06, 0.4), board, { p: [0.4, y - 0.055, mid] }, wet),
		part(box(0.05, 0.12, len - 0.1, 0.4), edge, { p: [0.79, y - 0.055, mid] }, wet),
	];
};

const WALL_TOP = 4.25;
/** A glass globe lamp on a brass arm from the back wall. */
export const lamp = (x: number, reach: number, drop: number, r: number): Piece[] => [
	part(
		bend(
			[
				[x, WALL_TOP - 0.1, 0],
				[x, WALL_TOP + 0.05, reach * 0.4],
				[x, WALL_TOP, reach],
			],
			0.028,
			12,
		),
		BRASS,
		{},
		wet,
	),
	part(cyl(0.016, 0.016, drop, 6), BRASS, { p: [x, WALL_TOP - drop / 2, reach] }, wet),
	part(cyl(0.07, 0.1, 0.1, 14), BRASS, { p: [x, WALL_TOP - drop, reach] }, wet),
	part(ball(r, 20), "#fff3d6", { p: [x, WALL_TOP - drop - r * 0.92, reach] }, wet, "glass"),
	part(ball(r * 0.42, 12), "#ffe9a8", { p: [x, WALL_TOP - drop - r * 0.8, reach] }, wet, "glow"),
];

/** A picture in a frame on the left wall, `z` along it. */
export const print = (z: number, y: number, frame: string, picture: Piece[]): Piece[] => [
	part(box(0.06, 0.74, 0.62, 0.2), frame, { p: [0.04, y, z] }, wet),
	part(box(0.03, 0.58, 0.46, 0.15), CREAM, { p: [0.07, y, z] }, satin),
	...group(picture, { p: [0.085, y, z] }),
];

/** Jars of light on two boards at the back of the secret room. */
export const secretShelves = (board: string, jars: readonly string[]): Piece[] =>
	[1.15, 1.85].flatMap((y) => [
		part(box(0.4, 0.06, 2.1, 0.4), board, { p: [-1.74, y, 4.1] }, satin),
		...jars.flatMap((c, i) => [
			part(cyl(0.1, 0.1, 0.18, 14), c, { p: [-1.72, y + 0.13, 3.3 + i * 0.4] }, wet, i % 2 ? "glow" : "solid"),
			part(cyl(0.105, 0.105, 0.05, 14), BRASS, { p: [-1.72, y + 0.25, 3.3 + i * 0.4] }, wet),
		]),
	]);

/** A round rug: a band and its middle. */
export const rug = (x: number, z: number, r: number, edge: string, middle: string): Piece[] => [
	part(cyl(r, r, 0.02, 44), edge, { p: [x, 0.006, z] }, FINISH.matte),
	part(cyl(r - 0.17, r - 0.17, 0.022, 44), middle, { p: [x, 0.008, z] }, FINISH.matte),
];

const botStandIn = () => [part(ball(0.45, 20), CREAM, { p: [0, 0.5, 0] }, wet), part(ball(0.38, 20), CREAM, { p: [0, 1.1, 0] }, wet)];
/** One of the city's robots, hovering at its post and looking about. */
export function Bot({ at, face = 0.35, tint, height = 1.65 }: { at: V3; face?: number; tint?: string; height?: number }) {
	const g = useRef<Group>(null);
	const reduced = useMemo(prefersReducedMotion, []);
	const wake = useWake();
	useFrame(({ clock }) => {
		if (!g.current || reduced) return;
		const t = clock.elapsedTime;
		g.current.position.y = at[1] + Math.sin(t * 1.6 + at[0]) * 0.07;
		g.current.rotation.y = face + Math.sin(t * 0.5) * 0.25;
		wake("ambient");
	});
	return (
		<group ref={g} position={at} rotation={[0, face, 0]} userData={{ noCast: true }}>
			<Model
				id="sky-robot"
				height={height}
				at={[0, 0, 0]}
				rot={-Math.PI / 2}
				{...(tint && { tint })}
				fallback={<Built make={botStandIn} cast={false} />}
			/>
		</group>
	);
}

/** A sheet of light with line drawings on it, a slow scan running down. `draw` works on 512 across, in white. */
export function Holo({
	draw,
	at,
	size,
	turn = [0, 0, 0],
	colour = "#35c9c4",
}: {
	draw: (x: CanvasRenderingContext2D, w: number, h: number) => void;
	at: V3;
	size: [number, number];
	turn?: V3;
	colour?: string;
}) {
	const [w, h] = size;
	const map = useMemo(() => {
		const c = document.createElement("canvas");
		c.width = 512;
		c.height = Math.round((512 * h) / w);
		const x = c.getContext("2d");
		if (x) {
			x.strokeStyle = x.fillStyle = "#ffffff";
			x.lineWidth = 7;
			x.lineCap = x.lineJoin = "round";
			x.beginPath();
			x.roundRect(8, 8, 496, c.height - 16, 40);
			x.globalAlpha = 0.16;
			x.fill();
			x.globalAlpha = 0.9;
			x.stroke();
			draw(x, 512, c.height);
		}
		const t = new CanvasTexture(c);
		t.colorSpace = SRGBColorSpace;
		return t;
	}, [draw, w, h]);
	useEffect(() => () => map.dispose(), [map]);
	const m = useRef<MeshBasicMaterial>(null);
	const scan = useRef<Mesh>(null);
	const reduced = useMemo(prefersReducedMotion, []);
	useFrame(({ clock }) => {
		if (!m.current || reduced) return;
		const t = clock.elapsedTime;
		// Mostly steady, with a stutter every few seconds.
		const glitch = t % 5.3 < 0.16 ? 0.45 + 0.4 * Math.abs(Math.sin(t * 90)) : 1;
		m.current.opacity = (0.86 + Math.sin(t * 2) * 0.06) * glitch;
		if (scan.current) scan.current.position.y = h * 0.42 - ((t * 0.3) % 1) * h * 0.84;
	});
	return (
		<group position={at} rotation={turn}>
			<mesh userData={{ noShadow: true }} renderOrder={3}>
				<planeGeometry args={size} />
				<meshBasicMaterial ref={m} map={map} color={colour} transparent depthWrite={false} side={DoubleSide} />
			</mesh>
			<mesh ref={scan} position={[0, 0, 0.01]} userData={{ noShadow: true }} renderOrder={4}>
				<planeGeometry args={[w * 0.945, 0.05]} />
				<meshBasicMaterial color="#8ffff6" transparent opacity={0.5} depthWrite={false} blending={AdditiveBlending} />
			</mesh>
		</group>
	);
}

/** A round stool, its seat at `y`. */
export const stool = (x: number, z: number, y: number, seat: string): Piece[] =>
	group(
		[
			part(cyl(0.34, 0.31, 0.14, 26), seat, { p: [0, y - 0.07, 0] }, satin),
			part(ring(0.33, 0.03), BRASS, { p: [0, y - 0.13, 0], r: [Math.PI / 2, 0, 0] }, wet),
			part(cyl(0.06, 0.08, y - 0.15, 14), BRASS, { p: [0, (y - 0.15) / 2, 0] }, wet),
			part(cyl(0.24, 0.29, 0.06, 24), PEARL, { p: [0, 0.03, 0] }, vinyl),
		],
		{ p: [x, 0, z] },
	);
