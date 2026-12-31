import { FINISH } from "@jade/gloss";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AdditiveBlending, type Group, InstancedMesh, MeshBasicMaterial, Object3D, ShaderMaterial, SphereGeometry } from "three";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { Model } from "../../world/Model.tsx";
import { useWake } from "../../world/pace.tsx";
import { Built } from "../paint.tsx";
import { DOOR, type Palette, plate, shell } from "../room.ts";
import { ball, bend, box, cyl, group, type Piece, part, ring, round, turned, type V3 } from "../sculpt.ts";
import { Floor } from "./Floor.tsx";
import { Bot, BRASS, BUTTER, CORAL, CREAM, LILAC, MINT, PEARL, secretShelves } from "./kit.tsx";
import type { MachineState, SkyPlace } from "./types.ts";

/** The Sky Park: a garden on its own island, with a fountain that blows bubbles and a grotto behind the hedge. */

const { wet, vinyl, satin, matte } = FINISH;
const palette: Palette = {
	wall: "#a9dca0",
	side: "#a9dca0",
	trim: "#f3b29f",
	base: "#a5dc97",
	hull: "#f6efe6",
	accent: "#f3a394",
	nook: "#9a8be0",
	panel: "#c6ecbb",
};
const HEDGE = ["#6fc08a", "#83cf97", "#97dba2"] as const;

/** Leafy mounds along a line: three greens, sunniest on top. */
function hedge(x0: number, z0: number, x1: number, z1: number, h: number, n: number): Piece[] {
	const out: Piece[] = [];
	for (let i = 0; i < n; i++) {
		const k = n > 1 ? i / (n - 1) : 0.5;
		const wob = Math.sin(i * 2.7) * 0.12;
		const x = x0 + (x1 - x0) * k;
		const z = z0 + (z1 - z0) * k;
		out.push(
			part(ball(0.5, 14), HEDGE[0], { p: [x, h * 0.38, z], s: [1.05, (h * 0.8) / 0.5 / 1.1, 0.9] }, matte),
			part(ball(0.36, 12), HEDGE[1], { p: [x + 0.12, h * 0.85 + wob, z + 0.08] }, matte),
			part(ball(0.22, 10), HEDGE[2], { p: [x - 0.12, h * 0.98 + wob, z + 0.14] }, matte),
		);
	}
	return out;
}
const flower = (x: number, z: number, h: number, c: string, s = 1): Piece[] =>
	group(
		[
			part(cyl(0.018, 0.024, h, 6), "#5aa86c", { p: [0, h / 2, 0] }, matte),
			...round(5, (a) => part(ball(0.075, 10), c, { p: [Math.cos(a) * 0.09, h, Math.sin(a) * 0.09], s: [1, 0.5, 1] }, satin)),
			part(ball(0.055, 10), "#fff1bd", { p: [0, h + 0.03, 0] }, wet, "glow"),
		],
		{ p: [x, 0, z], s },
	);

function garden(): Piece[] {
	const out = shell(palette, [], [], { open: true });
	// ── A low white railing along the back, with brass knobs ──
	out.push(
		part(box(10.2, 0.1, 0.16, 0.45), PEARL, { p: [4.95, 0.92, -0.1] }, wet),
		part(box(10.2, 0.12, 0.2, 0.4), CORAL, { p: [4.95, 0.1, -0.1] }, vinyl),
	);
	for (let x = 0; x <= 10; x += 0.5) out.push(part(cyl(0.045, 0.06, 0.8, 10), PEARL, { p: [x, 0.5, -0.1] }, wet));
	for (let x = 0; x <= 10; x += 2.5)
		out.push(part(cyl(0.12, 0.15, 1.05, 16), PEARL, { p: [x, 0.52, -0.1] }, wet), part(ball(0.15, 16), BRASS, { p: [x, 1.14, -0.1] }, wet));
	// ── The hedge down the left, and the grotto its door hides ──
	out.push(...hedge(-0.25, 0.5, -0.25, 2.5, 1.35, 5), ...hedge(-0.25, 5.7, -0.25, 7.7, 1.25, 5));
	for (const y of [0.35, 1.15, 1.95, 2.7])
		out.push(...[2.95, 3.7, 4.5, 5.25].map((z, i) => part(ball(0.62, 14), HEDGE[(i + Math.round(y)) % 2]!, { p: [-2.05, y, z] }, matte)));
	for (const x of [-1.75, -1.15, -0.55])
		out.push(
			...[2.95, 3.7, 4.5, 5.25].map((z, i) => part(ball(0.56, 14), HEDGE[1 + (i % 2)]!, { p: [x, 3.12, z] }, matte)),
			...[0.4, 1.2, 2, 2.75].map((y, i) => part(ball(0.55, 14), HEDGE[i % 2]!, { p: [x, y, 5.38] }, matte)),
		);
	const arch: V3[] = [];
	const top = DOOR.y1 - DOOR.w / 2;
	for (const y of [0, 0.6, 1.2]) arch.push([0, y, DOOR.at - 1.14]);
	for (let i = 0; i <= 8; i++) arch.push([0, top + Math.sin((i / 8) * Math.PI) * 1.14, DOOR.at - Math.cos((i / 8) * Math.PI) * 1.14]);
	for (const y of [1.2, 0.6, 0]) arch.push([0, y, DOOR.at + 1.14]);
	arch.forEach(([, y, z], i) => {
		out.push(
			part(ball(0.4, 14), HEDGE[i % 2 ? 0 : 1], { p: [-0.12, y + 0.12, z], s: [0.95, 1, 1] }, matte),
			part(ball(0.24, 12), HEDGE[2], { p: [0.12, y + 0.22, z + Math.sin(i * 2.1) * 0.12] }, matte),
		);
		if (i % 2) out.push(part(ball(0.1, 10), i % 4 === 1 ? "#ffb9cf" : "#fff1cf", { p: [0.3, y + 0.24, z] }, satin));
	});
	// ── Trees at the corners (the leafy ones are models), flower beds, a winding path ──
	out.push(
		part(plate(3.9, 0.35, 6, 1.1, 0.34, 0.16, 0.05), CORAL, { p: [0, 0.16, 0] }, vinyl),
		part(plate(4.02, 0.46, 5.88, 0.99, 0.26, 0.05, 0.02), "#8a6a5a", { p: [0, 0.18, 0] }, matte),
		...flower(4.3, 0.74, 0.55, "#ff9ec1"),
		...flower(4.72, 0.66, 0.72, "#ffd76a"),
		...flower(5.15, 0.78, 0.58, LILAC),
		...flower(5.58, 0.68, 0.7, "#ff9ec1"),
		...flower(9.4, 4.9, 0.34, "#fff1cf", 0.8),
		...flower(9.55, 7.5, 0.4, "#ff9ec1", 0.8),
		...flower(0.5, 7.5, 0.4, LILAC, 0.8),
		...flower(0.5, 2.9, 0.34, "#ffd76a", 0.8),
	);
	for (const [x, z, r] of [
		[1.1, 4.1, 0.42],
		[2.1, 4.35, 0.36],
		[3, 4.9, 0.42],
		[4, 5.1, 0.36],
		[4.9, 5.6, 0.44],
		[5.6, 6.3, 0.36],
		[6, 7.2, 0.42],
	] as const)
		out.push(part(cyl(r * 0.93, r, 0.06, 28), "#fff3e2", { p: [x, 0.03, z] }, satin));
	// ── A floating bench ──
	out.push(
		part(box(2, 0.14, 0.62, 0.4), CREAM, { p: [3.1, 0.43, 1.7] }, wet),
		part(box(2, 0.62, 0.13, 0.4), MINT, { p: [3.1, 0.86, 1.38], r: [-0.14, 0, 0] }, wet),
		part(box(1.5, 0.05, 0.3, 0.4), "#8ff1ff", { p: [3.1, 0.06, 1.7] }, wet, "glow"),
		...[-0.86, 0.86].flatMap((x) => [
			part(box(0.13, 0.3, 0.6, 0.4), BRASS, { p: [3.1 + x, 0.62, 1.68] }, wet),
			part(cyl(0.05, 0.12, 0.3, 14), BRASS, { p: [3.1 + x * 0.6, 0.24, 1.7] }, wet),
		]),
	);
	// ── A flower stand in two steps, and a picnic ──
	out.push(
		...[
			[0.4, 3.38],
			[0.78, 2.94],
		].flatMap(([y, z]) => [
			part(box(1.96, 0.1, 0.5, 0.4), CREAM, { p: [3.9, y! - 0.05, z!] }, wet),
			part(box(1.96, 0.13, 0.05, 0.4), CORAL, { p: [3.9, y! - 0.06, z! + 0.25] }, wet),
			...[3.05, 4.75].map((x) => part(box(0.1, y! - 0.06, 0.42, 0.3), MINT, { p: [x, (y! - 0.06) / 2, z!] }, vinyl)),
		]),
		part(plate(2.3, 6.25, 4.7, 7.65, 0.2, 0.03, 0.01), CORAL, { p: [0, 0.03, 0] }, matte),
		...Array.from({ length: 5 }, (_, i) => part(box(0.2, 0.012, 1.36, 0.1), "#fff3e2", { p: [2.62 + i * 0.44, 0.034, 6.95] }, matte)),
		...Array.from({ length: 3 }, (_, i) => part(box(2.36, 0.012, 0.18, 0.1), "#ffd9c9", { p: [3.5, 0.037, 6.5 + i * 0.45] }, matte)),
	);
	// ── The swing's arch: two pearly legs and a glowing band ──
	out.push(
		part(
			bend(
				[
					[1.7, 0, 4.75],
					[1.7, 1.6, 4.72],
					[1.7, 2.75, 5.1],
					[1.7, 3.02, 5.7],
					[1.7, 2.75, 6.3],
					[1.7, 1.6, 6.68],
					[1.7, 0, 6.65],
				],
				0.1,
				44,
			),
			PEARL,
			{},
			wet,
		),
		part(ring(0.17, 0.05), BRASS, { p: [1.7, 2.98, 5.7], r: [0, Math.PI / 2, 0] }, wet),
		...[4.75, 6.65].map((z) => part(cyl(0.2, 0.26, 0.12, 20), CORAL, { p: [1.7, 0.06, z] }, vinyl)),
	);
	// ── The fountain: a basin, and a stem of three flower bowls ──
	out.push(
		...group(
			[
				part(
					turned(
						[
							[1.05, 0.05],
							[1.05, 0.44],
							[1.1, 0.52],
							[1.24, 0.55],
							[1.34, 0.5],
							[1.36, 0.42],
							[1.28, 0.36],
							[1.24, 0.12],
							[1.34, 0.06],
							[1.34, 0],
						],
						48,
					),
					PEARL,
					{},
					wet,
				),
				part(ring(1.2, 0.09, Math.PI * 2, 48), CORAL, { p: [0, 0.5, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.7] }, wet),
				...round(10, (a) => part(ball(0.06, 10), BRASS, { p: [Math.cos(a) * 1.28, 0.24, Math.sin(a) * 1.28] }, wet)),
				...bowl(0.95, 0.66, MINT),
				...bowl(1.42, 0.44, CORAL),
				...bowl(1.8, 0.27, BUTTER),
				part(cyl(0.13, 0.22, 0.95, 20), BRASS, { p: [0, 0.48, 0] }, wet),
				part(cyl(0.09, 0.12, 0.5, 18), PEARL, { p: [0, 1.2, 0] }, wet),
				part(cyl(0.06, 0.08, 0.4, 16), PEARL, { p: [0, 1.62, 0] }, wet),
				part(cyl(0.03, 0.03, 0.3, 10), BRASS, { p: [0, 1.98, 0] }, wet),
			],
			{ p: [7.5, 0, 3] },
		),
	);
	// ── Lamps: dandelion clocks of light ──
	for (const [x, z] of [
		[9.6, 0.6],
		[0.65, 0.6],
	] as const)
		out.push(
			part(cyl(0.04, 0.06, 2.5, 10), PEARL, { p: [x, 1.25, z] }, wet),
			part(ball(0.27, 20), "#fff3d6", { p: [x, 2.68, z] }, wet, "glass"),
			part(ball(0.13, 14), "#ffe9a8", { p: [x, 2.68, z] }, wet, "glow"),
			part(cyl(0.17, 0.22, 0.1, 18), CORAL, { p: [x, 0.05, z] }, vinyl),
		);
	out.push(...secretShelves("#c79bd8", ["#9ff5c4", "#ffb9cf", "#ffe08a", "#8ff1ff", "#c9b8ff"]));
	return out;
}
/** A bowl like an open flower. */
const bowl = (y: number, r: number, c: string): Piece[] => [
	part(
		turned(
			[
				[0.05, 0],
				[r * 0.6, 0.05],
				[r * 0.95, 0.17],
				[r, 0.21],
				[r * 0.93, 0.2],
				[r * 0.55, 0.1],
				[0.04, 0.07],
			],
			36,
		),
		c,
		{ p: [0, y, 0] },
		wet,
	),
	...round(9, (a) => part(ball(r * 0.21, 10), c, { p: [Math.cos(a) * r * 0.97, y + 0.19, Math.sin(a) * r * 0.97], s: [1, 0.55, 1] }, wet)),
];

const RIPPLE = `varying vec2 at; uniform float t; uniform float busy;
void main() {
	float r = length( at );
	float a = atan( at.y, at.x );
	float w = sin( r * 22.0 - t * 3.0 + sin( a * 5.0 + t ) * 0.5 ) * 0.5 + 0.5;
	vec3 c = mix( vec3( 0.18, 0.62, 0.68 ), vec3( 0.5, 0.9, 0.9 ), smoothstep( 0.2, 1.0, r ) );
	c = mix( c, vec3( 1.0 ), smoothstep( 0.86, 1.0, w ) * 0.5 + busy * 0.12 );
	gl_FragColor = vec4( c, 1.0 );
	#include <colorspace_fragment>
}`;
const FALL = `varying vec2 at; varying vec3 n; uniform float t; uniform float busy;
void main() {
	float s = sin( at.x * 113.0 ) * 0.5 + 0.5;
	float run = fract( at.y * 1.6 + t * ( 1.1 + busy ) + s * 0.7 );
	float a = smoothstep( 0.35, 0.9, s ) * ( 0.25 + 0.6 * smoothstep( 0.5, 1.0, run ) );
	gl_FragColor = vec4( vec3( 0.82, 0.98, 1.0 ), a * 0.8 );
	#include <colorspace_fragment>
}`;
const BUBBLES = 16;
const TINT: Record<string, string> = {
	flower: "#ffb9cf",
	ball: "#8ec5f2",
	kite: "#c9b8ff",
	banana: "#ffe88f",
	cookie: "#ffd9a8",
	bone: "#fff6e8",
};
const o = new Object3D();

/** The water, and the bubbles that drift up off the top: faster and brighter while it's making something. */
function Water({ inside, busy }: MachineState) {
	const reduced = useMemo(prefersReducedMotion, []);
	const wake = useWake();
	const { pool, fall, bubbles, wand } = useMemo(() => {
		const uniforms = { t: { value: 0 }, busy: { value: 0 } };
		const pool = new ShaderMaterial({
			uniforms,
			vertexShader:
				"varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
			fragmentShader: RIPPLE,
		});
		const fall = new ShaderMaterial({
			uniforms,
			transparent: true,
			depthWrite: false,
			vertexShader:
				"varying vec2 at; varying vec3 n; void main() { at = uv; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
			fragmentShader: FALL,
		});
		const bubbles = new InstancedMesh(
			new SphereGeometry(0.13, 14, 10),
			new ShaderMaterial({
				transparent: true,
				depthWrite: false,
				blending: AdditiveBlending,
				vertexShader:
					"varying vec3 n; varying vec3 v; void main() { n = normalMatrix * mat3( instanceMatrix ) * normal; vec4 p = modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); v = -p.xyz; gl_Position = projectionMatrix * p; }",
				fragmentShader:
					"varying vec3 n; varying vec3 v; void main() { vec3 m = normalize( n + 1e-5 ); float e = 1.0 - abs( dot( m, normalize( v ) ) ); vec3 film = 0.6 + 0.4 * cos( vec3( 0.0, 2.1, 4.2 ) + e * 7.0 + m.y * 3.0 ); float a = e * e * 0.75 + smoothstep( 0.9, 0.97, dot( m, normalize( vec3( -0.4, 0.7, 0.6 ) ) ) ) * 0.8; gl_FragColor = vec4( film * a, a ); }",
			}),
			BUBBLES,
		);
		bubbles.frustumCulled = false;
		bubbles.userData.noShadow = true;
		bubbles.renderOrder = 3;
		return { pool, fall, bubbles, wand: new MeshBasicMaterial({ color: "#8ff1ff" }) };
	}, []);
	useEffect(
		() => () => {
			for (const m of [pool, fall, wand, bubbles.material as ShaderMaterial]) m.dispose();
			bubbles.geometry.dispose();
			bubbles.dispose();
		},
		[pool, fall, wand, bubbles],
	);
	useEffect(() => void wand.color.set(inside.length ? (TINT[inside.at(-1)!] ?? "#c9b8ff") : "#8ff1ff"), [inside, wand]);
	const hoop = useRef<Group>(null);
	const clockAt = useRef(0);
	useFrame((_, raw) => {
		const dt = Math.min(raw, 0.05);
		const u = pool.uniforms;
		u.busy!.value += ((busy ? 1 : 0) - (u.busy!.value as number)) * Math.min(1, dt * 6);
		if (!reduced) clockAt.current += dt * (1 + (u.busy!.value as number) * 2.4);
		const t = clockAt.current;
		u.t!.value = t;
		for (let i = 0; i < BUBBLES; i++) {
			const k = (t * 0.11 + i / BUBBLES) % 1;
			const a = i * 2.4 + t * 0.3;
			o.position.set(7.5 + Math.cos(a) * (0.15 + k * 1.1), 2.35 + k * 2.6, 3 + Math.sin(a) * (0.15 + k * 0.9));
			o.scale.setScalar(Math.sin(Math.min(1, k * 1.08) * Math.PI) ** 0.5 * (0.5 + (i % 4) * 0.28));
			o.updateMatrix();
			bubbles.setMatrixAt(i, o.matrix);
		}
		bubbles.instanceMatrix.needsUpdate = true;
		if (hoop.current && !reduced) hoop.current.rotation.y = Math.sin(t * 0.9) * 0.5;
		if (busy) wake();
		else if (!reduced) wake("ambient");
	});
	return (
		<>
			<mesh position={[7.5, 0.42, 3]} material={pool} userData={{ noShadow: true }} scale={[1.08, 1, 1.08]}>
				<cylinderGeometry args={[1, 1, 0.004, 48]} />
			</mesh>
			{[
				[0.8, 0.64, 0.72, 0.68],
				[1.3, 0.42, 0.42, 0.46],
				[1.69, 0.25, 0.32, 0.29],
			].map(([y, r, h, low]) => (
				<mesh key={y} position={[7.5, y!, 3]} material={fall} userData={{ noShadow: true }} renderOrder={2}>
					<cylinderGeometry args={[r!, low!, h!, 40, 1, true]} />
				</mesh>
			))}
			<group ref={hoop} position={[7.5, 2.3, 3]} userData={{ noCast: true }}>
				<Built make={hoopRing} cast={false} />
				<mesh material={wand} userData={{ noShadow: true }}>
					<torusGeometry args={[0.17, 0.018, 8, 30]} />
				</mesh>
			</group>
			<primitive object={bubbles} />
		</>
	);
}
const hoopRing = () => [part(ring(0.23, 0.04, Math.PI * 2, 32), BRASS, {}, wet)];

const swingSeat = (): Piece[] => [
	part(box(0.62, 0.13, 0.72, 0.45), CORAL, { p: [0, 0, 0] }, satin),
	part(box(0.13, 0.5, 0.72, 0.45), CORAL, { p: [-0.3, 0.27, 0], r: [0, 0, 0.16] }, satin),
	part(box(0.5, 0.05, 0.56, 0.45), "#8ff1ff", { p: [0, -0.11, 0] }, wet, "glow"),
	...[-0.38, 0.38].map((z) => part(cyl(0.018, 0.018, 2.44, 8), BRASS, { p: [-0.02, 1.22, z * 0.72], r: [-z * 0.28, 0, 0] }, wet)),
];

const treeStandIn = (): Piece[] => [
	part(cyl(0.14, 0.2, 1.3, 12), "#b98560", { p: [0, 0.65, 0] }, matte),
	part(ball(0.9, 18), HEDGE[1], { p: [0, 2, 0] }, matte),
	part(ball(0.6, 16), HEDGE[2], { p: [0.35, 2.6, 0.2] }, matte),
];
const bedStandIn = (): Piece[] => [
	part(box(2.4, 0.5, 1.7, 0.3), CORAL, { p: [0, 0.25, 0] }, satin),
	part(box(2.2, 0.2, 1.5, 0.4), LILAC, { p: [0, 0.55, 0] }, matte),
];

function Room({ machine }: { machine: MachineState; open: boolean }) {
	return (
		<>
			<Floor kind="grass" base="#a5dc97" second="#c2ecb0" />
			<Built make={garden} />
			<Water {...machine} />
			<group position={[1.7, 0.5, 5.7]}>
				<Built make={swingSeat} />
			</group>
			<Model id="park-tree" height={3.5} at={[9, 0, 1.25]} rot={0.6} fallback={<At p={[9, 0, 1.25]} />} />
			<Model id="park-tree" height={3} at={[0.85, 0, 0.95]} rot={2.4} fallback={<At p={[0.85, 0, 0.95]} />} />
			<Model
				id="sky-cloudbed"
				height={1.5}
				at={[8.2, 0, 6.3]}
				rot={Math.PI}
				fallback={
					<group position={[8.2, 0, 6.3]}>
						<Built make={bedStandIn} />
					</group>
				}
			/>
			<Bot at={GARDENER} height={1.4} />
		</>
	);
}
const At = ({ p }: { p: V3 }) => (
	<group position={p}>
		<Built make={treeStandIn} />
	</group>
);
const GARDENER: V3 = [5.5, 0.4, 1.9];

export const park: SkyPlace = {
	palette,
	near: 1.28,
	Room,
	friend: { at: { x: GARDENER[0], y: 1.1, z: GARDENER[2] }, r: 0.6 },
	finds: {
		"park-acorn": { x: 1.7, y: 0, z: 1.5 },
		"park-shell": { x: 9.35, y: 0, z: 3.7 },
		"park-kite": { x: 9.5, y: 2.5, z: 2.1, turn: 0.6 },
		"park-ladybug": { x: 5.35, y: 0.17, z: 0.95 },
		"park-feather": { x: 7.5, y: 0.75, z: 6.75 },
	},
};
