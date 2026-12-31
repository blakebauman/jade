import { FINISH } from "@jade/gloss";
import { useFrame } from "@react-three/fiber";
import { type Ref, useEffect, useMemo, useRef } from "react";
import { Color, DoubleSide, type Group, type Mesh, ShaderMaterial } from "three";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { Model } from "../../world/Model.tsx";
import { useWake } from "../../world/pace.tsx";
import { Built } from "../paint.tsx";
import { type Arch, type Palette, plate, shell } from "../room.ts";
import { ball, bend, box, cone, cyl, dome, group, type Piece, part, ring, turned, type V3 } from "../sculpt.ts";
import { Floor } from "./Floor.tsx";
import { Bot, BRASS, BUTTER, CORAL, CREAM, Holo, LILAC, lamp, longShelves, lowUnit, MINT, plant, secretShelves } from "./kit.tsx";
import type { MachineState, SkyPlace } from "./types.ts";

/** The Cloud Café: a smoothie machine, a pastry case, a curved booth, and a pantry behind the wall. */

const { wet, vinyl, satin, matte } = FINISH;
const palette: Palette = {
	wall: "#fffaf0",
	side: "#fcf4e4",
	trim: "#e9a996",
	base: "#efd9b4",
	hull: "#f6efe6",
	accent: "#8fd9c3",
	nook: "#b7a3e6",
	panel: "#dcefe4",
};

const BACK: Arch[] = [
	{ at: 1.35, w: 1.5, y0: 1.5, y1: 3.55 },
	{ at: 6.6, w: 1.7, y0: 1.65, y1: 3.55 },
];
const LEFT: Arch[] = [];

const table = (x: number, z: number): Piece[] =>
	group(
		[
			part(
				turned(
					[
						[0, 0.74],
						[0.68, 0.74],
						[0.73, 0.757],
						[0.73, 0.775],
						[0.7, 0.785],
						[0, 0.785],
					],
					40,
				),
				"#fff0bd",
				{},
				wet,
			),
			part(
				turned(
					[
						[0.42, 0],
						[0.42, 0.03],
						[0.32, 0.07],
						[0.12, 0.13],
						[0.085, 0.35],
						[0.1, 0.62],
						[0.2, 0.74],
					],
					28,
				),
				"#ffe39d",
				{},
				wet,
			),
		],
		{ p: [x, 0, z] },
	);

function room(): Piece[] {
	const out = shell(palette, BACK, LEFT);
	// ── The counter: panels between two coral bands under a pale stone top ──
	out.push(
		part(plate(0.9, 1.3, 5.5, 2.35, 0.36, 0.86, 0.03), MINT, { p: [0, 0.9, 0] }, vinyl),
		part(plate(0.86, 1.26, 5.54, 2.39, 0.4, 0.12, 0.03), CORAL, { p: [0, 0.15, 0] }, wet),
		part(plate(0.87, 1.27, 5.53, 2.38, 0.38, 0.06, 0.025), CORAL, { p: [0, 0.83, 0] }, wet),
		part(plate(0.8, 1.2, 5.6, 2.45, 0.42, 0.11, 0.035), "#fffaf0", { p: [0, 1, 0] }, wet),
	);
	for (let x = 1.55; x < 5.2; x += 0.62)
		out.push(
			part(box(0.46, 0.5, 0.05, 0.4), "#aee8d6", { p: [x, 0.48, 2.345] }, vinyl),
			part(ball(0.03, 8), BRASS, { p: [x + 0.15, 0.6, 2.385] }, wet),
		);
	// A till, jars, a sink and a bread bin along the back of it.
	out.push(
		part(box(0.42, 0.06, 0.34, 0.4), CREAM, { p: [4.95, 1.04, 1.75] }, wet),
		part(box(0.44, 0.32, 0.05, 0.3), CREAM, { p: [4.95, 1.24, 1.66], r: [-0.35, 0, 0] }, wet),
		part(box(0.36, 0.24, 0.02, 0.3), "#8ff1ff", { p: [4.95, 1.246, 1.692], r: [-0.35, 0, 0] }, wet, "glow"),
	);
	for (const [i, c] of (["#ff9ec1", "#a9e07a", "#b9a2ec"] as const).entries())
		out.push(
			part(cyl(0.085, 0.085, 0.16), c, { p: [3.45 + i * 0.25, 1.09, 1.45] }, satin),
			part(cyl(0.105, 0.105, 0.26), "#eafaff", { p: [3.45 + i * 0.25, 1.13, 1.45] }, wet, "glass"),
			part(cyl(0.11, 0.11, 0.05), "#d9a869", { p: [3.45 + i * 0.25, 1.28, 1.45] }, satin),
		);
	// ── The pastry case ──
	out.push(
		part(box(1.75, 0.6, 0.98, 0.14), MINT, { p: [6.6, 0.32, 1.7] }, vinyl),
		part(box(1.82, 0.1, 1.04, 0.4), CORAL, { p: [6.6, 0.08, 1.7] }, wet),
		part(box(1.82, 0.09, 1.04, 0.4), CORAL, { p: [6.6, 0.64, 1.7] }, wet),
		part(box(1.66, 0.02, 0.86, 0.3), CREAM, { p: [6.6, 0.7, 1.7] }, wet),
		part(box(1.7, 0.66, 0.05, 0.2), "#fff0e4", { p: [6.6, 1.02, 1.27] }, satin),
		part(box(1.82, 0.08, 1.02, 0.4), CORAL, { p: [6.6, 1.38, 1.7] }, wet),
	);
	for (const [x, z] of [
		[5.73, 1.22],
		[7.47, 1.22],
		[5.73, 2.18],
		[7.47, 2.18],
	] as const)
		out.push(part(cyl(0.035, 0.035, 0.72, 10), CORAL, { p: [x, 1.02, z] }, wet));
	out.push(...longShelves(2.82, 5.48, [2.05, 2.95], "#f3bf86", CORAL), ...fridge(), ...bunting());
	// Toys to borrow while they wait.
	out.push(...lowUnit(6.13, 7.93, 1.1, LILAC, "#d9ccf7", BUTTER));
	// ── Tables, a mat under each, and lamps ──
	out.push(
		part(cyl(1.75, 1.75, 0.02, 44), "#ffd9c7", { p: [3.2, 0.006, 5.4] }, matte),
		part(cyl(1.58, 1.58, 0.022, 44), "#ffe9da", { p: [3.2, 0.008, 5.4] }, matte),
		part(cyl(1.95, 1.95, 0.02, 44), "#cfeee3", { p: [7.4, 0.006, 5.2] }, matte),
		part(cyl(1.78, 1.78, 0.022, 44), "#e2f6ee", { p: [7.4, 0.008, 5.2] }, matte),
		...table(3.2, 5.4),
		...table(7.4, 5.7),
		...lamp(5.75, 1.25, 0.5, 0.22),
		...lamp(7.6, 1.25, 0.66, 0.22),
	);
	// ── A round clock over the toys ──
	out.push(
		part(ring(0.36, 0.055), BRASS, { p: [0.06, 2.75, 7], r: [0, Math.PI / 2, 0] }, wet),
		part(cyl(0.34, 0.34, 0.05, 30), CREAM, { p: [0.05, 2.75, 7], r: [0, 0, Math.PI / 2] }, satin),
		part(box(0.03, 0.23, 0.04, 0.4), "#5a4668", { p: [0.095, 2.85, 7] }, wet),
		part(box(0.03, 0.04, 0.17, 0.4), CORAL, { p: [0.095, 2.75, 6.93] }, wet),
		part(ball(0.04, 10), BRASS, { p: [0.1, 2.75, 7] }, wet),
	);
	// ── The pantry: shelves of glowing jars ──
	out.push(...secretShelves("#d9a869", ["#ff9ec1", "#8ff1ff", "#ffe08a", "#a9e07a", "#c9b8ff"]));
	return out;
}

/** A big fridge with its door left open. */
function fridge(): Piece[] {
	const c = "#9fcdf0";
	return [
		part(box(2.06, 2.75, 0.08, 0.3), "#eaf7ff", { p: [8.78, 1.42, 0.08] }, satin),
		...[7.79, 9.77].map((x) => part(box(0.14, 2.86, 0.86, 0.4), c, { p: [x, 1.45, 0.46] }, wet)),
		part(box(2.12, 0.2, 0.88, 0.4), c, { p: [8.78, 2.85, 0.46] }, wet),
		part(box(2.12, 0.3, 0.88, 0.35), c, { p: [8.78, 0.18, 0.46] }, wet),
		part(box(1.7, 0.05, 0.06, 0.4), "#fff8dc", { p: [8.78, 2.71, 0.72] }, wet, "glow"),
		...[1.15, 1.95].flatMap((y) => [
			part(box(1.84, 0.06, 0.68, 0.3), "#d3ecfb", { p: [8.78, y - 0.03, 0.45] }, wet),
			part(box(1.84, 0.08, 0.05, 0.4), "#ffffff", { p: [8.78, y - 0.02, 0.8] }, wet),
		]),
		// The door, swung right back, with bottles in its racks.
		...group(
			[
				part(box(0.14, 2.6, 1.02, 0.4), c, { p: [0, 1.5, 0.52] }, wet),
				part(box(0.05, 2.36, 0.86, 0.3), "#eaf7ff", { p: [0.075, 1.5, 0.52] }, satin),
				...[0.62, 1.42, 2.12].flatMap((y, j) => [
					part(box(0.17, 0.12, 0.8, 0.35), "#ffffff", { p: [0.15, y, 0.52] }, wet),
					...[0.26, 0.52, 0.78].map((z, i) =>
						part(
							cyl(0.05, 0.062, 0.27, 12),
							["#ffb3c7", BUTTER, "#a9e07a", LILAC, "#ffffff"][(i + j * 2) % 5]!,
							{ p: [0.15, y + 0.15, z] },
							wet,
						),
					),
				]),
			],
			{ p: [7.66, 0, 0.86], r: [0, -0.3, 0] },
		),
		...plant([8.2, 2.95, 0.45], CORAL, 1.25),
		...plant([9.3, 2.95, 0.45], LILAC, 1.25),
	];
}

const FLAGS = [CORAL, BUTTER, MINT, LILAC] as const;
/** Little flags on a string, along the back wall. */
function bunting(): Piece[] {
	const at = (i: number): V3 => [0.35 + i * 0.52, 3.86 - Math.sin(((i % 6) / 6) * Math.PI) * 0.17, 0.14];
	return [
		...[0, 6, 12].map((from) =>
			part(
				bend(
					[0, 1.5, 3, 4.5, 6].map((k) => at2(from, k)),
					0.012,
					20,
				),
				"#fffaf0",
				{},
				matte,
			),
		),
		...Array.from({ length: 18 }, (_, i) => {
			const [x, y, z] = at(i);
			return part(cone(0.17, 0.32, 3), FLAGS[i % 4]!, { p: [x, y - 0.17, z], r: [Math.PI, 0, 0], s: [1, 1, 0.16] }, satin);
		}),
	];
}
const at2 = (from: number, k: number): V3 => [0.35 + (from + k) * 0.52, 3.86 - Math.sin((k / 6) * Math.PI) * 0.17, 0.13];

function booth(): Piece[] {
	return [
		part(box(2.9, 0.5, 0.9, 0.3), CORAL, { p: [7.4, 0.25, 3.9] }, satin),
		part(box(2.9, 1.1, 0.3, 0.3), CORAL, { p: [7.4, 0.6, 3.4] }, satin),
	];
}
const chair = (c: string) => () => [
	part(dome(0.48), c, { p: [0, 0.75, 0], r: [Math.PI, 0, 0] }, wet),
	part(cyl(0.06, 0.06, 0.35), c, { p: [0, 0.2, 0] }, wet),
	part(cyl(0.3, 0.34, 0.05), c, { p: [0, 0.03, 0] }, wet),
];
const chairMint = chair("#93dbc6");
const chairPeach = chair("#ffbe9d");

function Room({ machine }: { machine: MachineState; open: boolean }) {
	return (
		<>
			<Floor kind="terrazzo" base="#fdf0dd" />
			<Built make={room} />
			<Model id="sky-booth" height={1.3} at={[7.4, 0, 4.1]} rot={-Math.PI / 2} fallback={<Built make={booth} />} />
			<Model
				id="sky-podchair"
				height={1.5}
				at={[1.72, 0, 5.4]}
				rot={0}
				fallback={
					<group position={[1.72, 0, 5.4]}>
						<Built make={chairMint} />
					</group>
				}
			/>
			<Model
				id="sky-podchair"
				height={1.5}
				at={[4.68, 0, 5.4]}
				rot={Math.PI}
				tint="#ffb793"
				fallback={
					<group position={[4.68, 0, 5.4]}>
						<Built make={chairPeach} />
					</group>
				}
			/>
			<Smoothies {...machine} />
			<Bot at={WAITER} />
			<Holo draw={menu} at={[0.22, 2.75, 1.5]} size={[2, 1]} turn={[0, Math.PI / 2, 0]} />
		</>
	);
}

/** What each thing turns the drink. */
const JUICE: Record<string, string> = {
	strawberry: "#ff5f7a",
	blueberry: "#7577ee",
	banana: "#ffdf6b",
	orange: "#ff9d45",
	kiwi: "#93d15a",
	donut: "#ff9ec1",
	cupcake: "#ffb3a6",
	cookie: "#e0b070",
	icecream: "#fbe9ff",
	milk: "#fffdf8",
};

/** The drink: a ball of it, cut off level, with a lighter swirl on top. */
function Drink({ ref }: { ref: Ref<Mesh> }) {
	const material = useMemo(
		() =>
			new ShaderMaterial({
				side: DoubleSide,
				uniforms: { tint: { value: new Color("#a9f3e6") }, level: { value: -0.12 }, t: { value: 0 }, busy: { value: 0 } },
				vertexShader: `varying vec3 at; varying vec3 n; varying vec3 v;
				void main() { at = position; n = normalize( normalMatrix * normal ); vec4 p = modelViewMatrix * vec4( position, 1.0 ); v = normalize( -p.xyz ); gl_Position = projectionMatrix * p; }`,
				fragmentShader: `uniform vec3 tint; uniform float level; uniform float t; uniform float busy; varying vec3 at; varying vec3 n; varying vec3 v;
				void main() {
					float wave = sin( at.x * 9.0 + t * 1.7 ) * 0.012 + sin( at.z * 11.0 - t ) * 0.01;
					if ( at.y > level + wave ) discard;
					vec3 c = tint * ( 0.72 + 0.4 * smoothstep( -0.55, 0.3, at.y ) );
					if ( gl_FrontFacing ) {
						// Streaks winding round the bowl.
						float s = sin( atan( at.z, at.x ) * 3.0 + at.y * 12.0 - t * 1.4 );
						c = mix( c, vec3( 1.0 ), smoothstep( 0.55, 1.0, s ) * ( 0.16 + busy * 0.3 ) );
						float edge = 1.0 - abs( dot( n, v ) );
						c = mix( c, vec3( 1.0 ), pow( max( edge, 0.0001 ), 4.0 ) * 0.35 );
						c = mix( c, vec3( 1.0 ), smoothstep( level - 0.045, level, at.y ) * 0.4 );
					} else {
						// Inside the far wall, seen through the surface: read as the top of the drink.
						float r = length( at.xz );
						float s = sin( atan( at.z, at.x ) * 2.0 + r * 14.0 - t * 2.0 );
						c = mix( tint, vec3( 1.0 ), 0.34 + 0.2 * s );
					}
					gl_FragColor = vec4( c, 1.0 );
					#include <colorspace_fragment>
				}`,
			}),
		[],
	);
	const top = useMemo(
		() =>
			new ShaderMaterial({
				uniforms: material.uniforms,
				vertexShader:
					"varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
				fragmentShader: `uniform vec3 tint; uniform float t; uniform float busy; varying vec2 at;
				void main() {
					float r = length( at );
					float s = sin( atan( at.y, at.x ) * 2.0 + r * 9.0 - t * 2.0 );
					vec3 c = mix( tint, vec3( 1.0 ), 0.3 + smoothstep( 0.2, 1.0, s ) * ( 0.25 + busy * 0.2 ) + smoothstep( 0.86, 0.98, r ) * 0.35 );
					gl_FragColor = vec4( c, 1.0 );
					#include <colorspace_fragment>
				}`,
			}),
		[material],
	);
	const lid = useRef<Mesh>(null);
	// The top is as wide as the bowl is where the drink comes up to.
	useFrame(() => {
		const y = material.uniforms.level!.value as number;
		const r = Math.sqrt(Math.max(0.01, 0.54 * 0.54 - y * y));
		lid.current?.position.setY(0.52 + y);
		lid.current?.scale.set(r, 1, r);
	});
	useEffect(
		() => () => {
			material.dispose();
			top.dispose();
		},
		[material, top],
	);
	return (
		<>
			<mesh ref={lid} material={top} userData={{ noShadow: true }}>
				<cylinderGeometry args={[1, 1, 0.004, 40]} />
			</mesh>
			<mesh ref={ref} position={[0, 0.52, 0]} material={material} userData={{ noShadow: true }}>
				<sphereGeometry args={[0.54, 32, 22]} />
			</mesh>
		</>
	);
}

const mixerStand = () => [
	part(cyl(0.42, 0.52, 0.8, 24), CREAM, { p: [0, 0.4, 0] }, wet),
	part(cyl(0.56, 0.6, 0.14, 24), CORAL, { p: [0, 0.07, 0] }, wet),
];
const bowl = (): Piece[] => [
	part(ball(0.6, 32), "#eafcff", { p: [0, 0.52, 0] }, wet, "glass"),
	part(ring(0.3, 0.055), BRASS, { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0] }, wet),
	part(cyl(0.25, 0.34, 0.12, 24), CORAL, { p: [0, 1.12, 0] }, wet),
	part(cyl(0.03, 0.03, 0.9, 10), "#fff6e8", { p: [0, 0.6, 0] }, wet),
	// The tubes that loop from the lid back into the base.
	part(
		bend(
			[
				[0, 1.16, 0],
				[-0.2, 1.42, 0],
				[-0.62, 1.36, 0.02],
				[-0.78, 0.9, 0.05],
				[-0.72, 0.2, 0.05],
				[-0.45, -0.25, 0.05],
			],
			0.07,
			40,
		),
		"#a9fff0",
		{},
		wet,
		"glass",
	),
	part(
		bend(
			[
				[0.45, 0.85, 0],
				[0.76, 0.86, 0],
				[0.86, 0.5, 0],
				[0.7, 0.15, 0],
				[0.42, -0.1, 0],
			],
			0.055,
			30,
		),
		"#ffd9f0",
		{},
		wet,
		"glass",
	),
	...[0.95, 0.65, 0.35].map((y) =>
		part(ring(0.085, 0.024), CORAL, { p: [-0.77 + (y - 0.95) * -0.03, y, 0.05], r: [Math.PI / 2, 0, 0] }, wet),
	),
];

/** The machine: its drink takes the colour of what's gone in, and swirls while it mixes. */
function Smoothies({ inside, busy }: MachineState) {
	const juice = useRef<Mesh>(null);
	const all = useRef<Group>(null);
	const bubbles = useRef<Group>(null);
	const reduced = useMemo(prefersReducedMotion, []);
	const wake = useWake();
	const want = useMemo(() => {
		if (!inside.length) return new Color("#a9f3e6");
		const c = new Color(JUICE[inside[0]!] ?? "#c9b8ff");
		return inside[1] ? c.lerp(new Color(JUICE[inside[1]] ?? "#c9b8ff"), 0.5) : c;
	}, [inside]);
	const level = useRef(-0.02);
	useFrame(({ clock }, raw) => {
		const dt = Math.min(raw, 0.05);
		const t = clock.elapsedTime;
		const j = juice.current;
		if (!j) return;
		const u = (j.material as ShaderMaterial).uniforms;
		const c = u.tint!.value as Color;
		const target = -0.02 + inside.length * 0.13;
		const moving = Math.abs(level.current - target) > 0.004 || Math.abs(c.r - want.r) + Math.abs(c.g - want.g) > 0.01;
		level.current += (target - level.current) * Math.min(1, dt * 5);
		c.lerp(want, Math.min(1, dt * 5));
		u.level!.value = level.current + (busy && !reduced ? Math.sin(t * 26) * 0.035 : 0);
		u.t!.value = reduced ? 0 : (u.t!.value as number) + dt * (busy ? 7 : 0.6);
		u.busy!.value += ((busy ? 1 : 0) - (u.busy!.value as number)) * Math.min(1, dt * 6);
		if (all.current) {
			all.current.rotation.z = busy && !reduced ? Math.sin(t * 38) * 0.018 : 0;
			all.current.position.y = 1 + (busy && !reduced ? Math.abs(Math.sin(t * 19)) * 0.03 : 0);
		}
		bubbles.current?.children.forEach((b, i) => {
			const k = reduced ? 0.4 : (t * (busy ? 1.5 : 0.35) + i * 0.21) % 1;
			const y = -0.42 + k * (level.current + 0.4);
			b.position.set(Math.sin(i * 2.4 + t) * 0.24, 0.52 + y, Math.cos(i * 2.4 + t * 0.7) * 0.24);
			b.scale.setScalar(Math.sin(k * Math.PI) * (busy ? 1.5 : 1));
		});
		if (moving || busy) wake();
		else if (!reduced) wake("ambient");
	});
	return (
		<group ref={all} position={[2.1, 1, 1.78]}>
			<Model id="sky-mixer" height={0.86} at={[0, 0, 0]} rot={-Math.PI / 2} fallback={<Built make={mixerStand} cast={false} />} />
			<group position={[0, 0.84, 0]}>
				<Built make={bowl} cast={false} />
				<Drink ref={juice} />
				<group ref={bubbles}>
					{Array.from({ length: 7 }, (_, i) => (
						<mesh key={i} userData={{ noShadow: true }} renderOrder={3}>
							<sphereGeometry args={[0.04, 8, 6]} />
							<meshBasicMaterial color="#ffffff" transparent opacity={0.8} />
						</mesh>
					))}
				</group>
			</group>
		</group>
	);
}

/** Behind the counter, by the till. */
const WAITER: V3 = [4.9, 0.4, 0.95];
/** The menu, in pictures: no words to read. */
function menu(x: CanvasRenderingContext2D) {
	// A tall glass, a cupcake and a star: no words to read.
	x.beginPath();
	x.moveTo(70, 90);
	x.lineTo(86, 200);
	x.lineTo(138, 200);
	x.lineTo(154, 90);
	x.closePath();
	x.moveTo(112, 88);
	x.lineTo(134, 40);
	x.lineTo(156, 36);
	x.moveTo(76, 130);
	x.lineTo(148, 130);
	x.stroke();
	x.beginPath();
	x.moveTo(214, 140);
	x.lineTo(230, 200);
	x.lineTo(290, 200);
	x.lineTo(306, 140);
	x.closePath();
	x.moveTo(206, 138);
	x.bezierCurveTo(204, 84, 316, 84, 314, 138);
	x.stroke();
	x.beginPath();
	x.arc(260, 78, 12, 0, 7);
	x.fill();
	x.beginPath();
	for (let i = 0; i < 10; i++) {
		const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
		const r = i % 2 ? 26 : 56;
		x.lineTo(412 + Math.cos(a) * r, 132 + Math.sin(a) * r);
	}
	x.closePath();
	x.stroke();
}

export const cafe: SkyPlace = {
	palette,
	near: 1.28,
	Room,
	friend: { at: { x: WAITER[0], y: 1.4, z: WAITER[2] }, r: 0.6 },
};
