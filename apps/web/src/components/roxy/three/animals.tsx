import type { Animal } from "@jade/core/roxy";
import type { ReactNode } from "react";
import { CatmullRomCurve3, Vector2, Vector3 } from "three";
import { ShapedEar } from "./accessories.tsx";
import { HEAD_R, onFace } from "./body.tsx";
import { Bowl } from "./bowl.tsx";
import { Bow } from "./clothes.tsx";
import { GENERATED_PETS, GeneratedPet } from "./GeneratedPet.tsx";
import { puff } from "./hair.tsx";
import { Part } from "./part.tsx";
import { bump, emblem, grid, heartEdge, hoop, keep, type P3, smooth, starEdge, taper, tube } from "./sculpt.ts";
import { Ball, Cone, darker, G, lighter, M, Mat, Of, Ring, type V3 } from "./shapes.tsx";
import type { SurfaceName } from "./surface.ts";

/**
 * Animals in 3D: a small gem's ears and tail on Roxy as she is, the moon gem's whole animal head, and pets. Pets
 * are drawn in their own coordinates (feet at the origin, facing +z) with a neck and head point for accessories.
 */

const R = HEAD_R;
const TAU = Math.PI * 2;
const INK = "#2b2b33";
const PINK = "#f2a7b5";

/** Ear outlines, from the foot (0) to the tip (1). */
const pointed = (v: number) => (1 - v ** 1.5) ** 0.85 * (0.92 + 0.16 * bump(v, 0.25, 0.25));
const rounded = (v: number) => Math.sqrt(Math.max(0, 1 - Math.max(0, v * 1.35 - 0.35) ** 2));
const long = (v: number) => (0.5 + 0.5 * smooth(0, 0.4, v)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.5) / 0.5) ** 2.4));

/** Ears on top of the head (head coordinates), `out` times further out on big hair. */
export function Ears({ animal, fur, patch, out = 1 }: { animal: Animal; fur: string; patch: string; out?: number }) {
	/** An ear standing on the head, `a` round from the top. */
	const stand = (s: number, a: number, lean: number, ear: ReactNode, r = 0.98) => (
		<group
			key={s}
			position={[s * Math.sin(a) * R * r * out, Math.cos(a) * R * r * out + 0.03, -0.02]}
			rotation={[0.06, s * 0.28, -s * lean]}
		>
			{ear}
		</group>
	);
	switch (animal) {
		case "cat":
			return <>{[-1, 1].map((s) => stand(s, 0.68, 0.36, <ShapedEar id="cat" h={0.37} w={0.185} c={fur} inner={PINK} wide={pointed} />))}</>;
		case "fox":
			return (
				<>
					{[-1, 1].map((s) =>
						stand(
							s,
							0.62,
							0.3,
							<>
								<ShapedEar id="fox" h={0.5} w={0.2} c={fur} inner="#fbe9dc" wide={pointed} />
								{/* Dipped in black. */}
								<group position={[0, 0.335, -0.052]} scale={[1.06, 1, 1.12]} rotation={[-0.12, 0, 0]}>
									<ShapedEar id="tip" h={0.175} w={0.112} c={INK} wide={(v) => (1 - v ** 1.2) ** 0.9} deep={0.36} />
								</group>
							</>,
						),
					)}
				</>
			);
		case "bunny":
			return <>{[-1, 1].map((s) => stand(s, 0.36, 0.16, <ShapedEar id="bunny" h={0.8} w={0.135} c={fur} inner={PINK} wide={long} />))}</>;
		case "puppy":
			return (
				<>
					{[-1, 1].map((s) => (
						<G
							key={s}
							g={keep(`floppy${s}${out}`, () =>
								tube(
									(
										[
											[0.34, 0.5, 0],
											[0.47, 0.53, 0.01],
											[0.6, 0.37, 0.03],
											[0.685, 0.08, 0.06],
											[0.695, -0.18, 0.08],
											[0.65, -0.33, 0.09],
										] as P3[]
									).map(([x, y, z], i): P3 => [s * x * (i < 3 ? out : 0.5 + out / 2), y * (i < 3 ? out : 1), z]),
									{
										r: (t) => 0.19 * (0.45 + 0.55 * smooth(0, 0.55, t)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2)),
										h: (t) => 0.05 * (1 + 0.5 * bump(t, 0.2, 0.2)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2)),
										up: (t) => new Vector3(s, 1.2 - t * 2.4, 0),
										sides: 14,
										steps: 20,
									},
								),
							)}
							c={darker(fur, 0.25)}
							of="fur"
						/>
					))}
				</>
			);
		case "panda":
		case "bear":
			return (
				<>
					{[-1, 1].map((s) =>
						stand(
							s,
							0.76,
							0.62,
							<ShapedEar
								id="round"
								h={0.28}
								w={0.17}
								c={animal === "panda" ? patch : fur}
								inner={animal === "bear" ? lighter(fur, 0.35) : lighter(patch, 0.12)}
								wide={rounded}
								deep={0.46}
							/>,
							0.96,
						),
					)}
				</>
			);
	}
}

const TAILS: Partial<Record<Animal, { path: P3[]; r: (t: number) => number; tip?: string; steps?: number }>> = {
	cat: {
		path: [
			[0, 1.0, -0.22],
			[0.06, 0.97, -0.42],
			[0.24, 1.02, -0.62],
			[0.38, 1.24, -0.68],
			[0.36, 1.48, -0.62],
			[0.24, 1.62, -0.6],
		],
		r: (t) => 0.066 * (1 + 0.12 * t) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.93) / 0.07) ** 2)),
	},
	puppy: {
		path: [
			[0, 1.02, -0.22],
			[0.03, 1.05, -0.42],
			[0.09, 1.2, -0.56],
			[0.13, 1.38, -0.54],
			[0.12, 1.5, -0.46],
		],
		r: (t) => 0.082 * (1 - 0.25 * t) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.88) / 0.12) ** 2)),
	},
	fox: {
		path: [
			[0, 0.98, -0.2],
			[0.08, 0.93, -0.42],
			[0.26, 1.02, -0.68],
			[0.44, 1.26, -0.8],
			[0.52, 1.56, -0.74],
		],
		r: (t) => 0.062 + 0.15 * bump(t, 0.62, 0.3) - 0.2 * smooth(0.82, 1.02, t),
		tip: "#fbf4ec",
		steps: 26,
	},
};
const part = (path: P3[], from: number, to: number, n = 7) => {
	const c = new CatmullRomCurve3(
		path.map((p) => new Vector3(...p)),
		false,
		"centripetal",
	);
	return Array.from({ length: n }, (_, i): P3 => c.getPoint(from + ((to - from) * i) / (n - 1)).toArray() as P3);
};

/** A tail from the back of the hips (body coordinates). */
export function Tail({ animal, fur, patch }: { animal: Animal; fur: string; patch: string }) {
	const t = TAILS[animal];
	if (t)
		return (
			<>
				<G
					g={keep(`tail${animal}`, () => tube(t.path, { r: (k) => Math.max(0.0001, t.r(k)), sides: 14, steps: t.steps ?? 22 }))}
					c={fur}
					of="fur"
				/>
				{/* A pale tip, its edge in points. */}
				{t.tip && (
					<G
						g={keep(`tail-tip${animal}`, () => {
							const path = part(t.path, 0.6, 1);
							const c = new CatmullRomCurve3(
								path.map((p) => new Vector3(...p)),
								false,
								"centripetal",
							);
							return grid(
								20,
								9,
								(u, v) => {
									const k = Math.min(1, v + (1 - v) * 0.3 * Math.abs(((u * 5) % 1) * 2 - 1));
									const q = c.getPoint(k);
									const d = c.getTangent(k);
									const side = new Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize();
									const up = new Vector3().crossVectors(d, side);
									const r = Math.max(0.0001, t.r(0.6 + 0.4 * k)) + 0.016 * (1 - v ** 6);
									const a = u * TAU;
									return [
										q.x + (side.x * Math.cos(a) + up.x * Math.sin(a)) * r,
										q.y + (side.y * Math.cos(a) + up.y * Math.sin(a)) * r,
										q.z + (side.z * Math.cos(a) + up.z * Math.sin(a)) * r,
									];
								},
								{ closed: true },
							);
						})}
						c={t.tip}
						of="fur"
					/>
				)}
			</>
		);
	return (
		<G
			g={puff("tail")}
			s={animal === "bunny" ? 0.15 : 0.115}
			p={[0, 1.03, animal === "bunny" ? -0.4 : -0.37]}
			c={animal === "bunny" ? "#fbf7f1" : animal === "panda" ? patch : fur}
			of="fur"
		/>
	);
}

/** Fur for the body; a panda is white with dark patches. */
export const fur3 = (animal: Animal, c1: string) => (animal === "panda" ? "#f4f1ea" : c1);

/** An animal's head: how wide, tall and deep, and how full its cheeks are. */
const SKULL: Record<Animal, [V3, number]> = {
	cat: [[1.06, 0.97, 1], 0.045],
	bunny: [[1.02, 1, 1], 0.05],
	fox: [[1.06, 0.96, 1], 0.06],
	puppy: [[1.03, 0.99, 1], 0.03],
	panda: [[1.08, 0.98, 1], 0.06],
	bear: [[1.06, 0.98, 1], 0.05],
};
/** A point on it, in the direction of (x, y) seen from the front: how far round, and how far up. */
const onSkull = (animal: Animal, across: number, up: number, out = 0): P3 => {
	const [[sx, sy, sz], cheek] = SKULL[animal];
	const x = Math.sin(across) * Math.cos(up);
	const y = Math.sin(up);
	const z = Math.cos(across) * Math.cos(up);
	const r = R + out + cheek * bump(Math.abs(across), 1.15, 0.6) * bump(up, -0.38, 0.42);
	return [x * r * sx, y * r * sy, z * r * sz];
};
/** Fur of another colour on the head, inside `edge` (in radians round `at`), a hair above the rest and thin at its edge. */
const marking = (key: string, animal: Animal, at: [number, number], edge: (u: number) => [number, number], lift = 0.014) =>
	keep(`marking${key}${animal}`, () =>
		grid(
			40,
			9,
			(u, v) => {
				const [x, y] = edge(u);
				const k = 1 - v;
				return onSkull(animal, at[0] + x * k, at[1] + y * k, v < 0.01 ? -0.006 : lift * Math.min(1, 0.4 + v * 4));
			},
			{ closed: true },
		),
	);

/** The moon gem's animal head (head coordinates). Roxy's eyes and brows still go on top; the muzzle covers the mouth. */
export function AnimalHead({ animal, fur, patch }: { animal: Animal; fur: string; patch: string }) {
	const muzzle = animal === "panda" ? "#ffffff" : animal === "fox" ? "#fbf4ec" : lighter(fur, 0.5);
	const nose = animal === "cat" || animal === "bunny" ? "#e98a9c" : INK;
	return (
		<>
			<G
				g={keep(`skull${animal}`, () => grid(40, 26, (u, v) => onSkull(animal, (u - 0.5) * TAU, (v - 0.5) * Math.PI), { closed: true }))}
				c={fur}
				of="fur"
			/>
			{animal === "panda" &&
				[-1, 1].map((s) => {
					// Eye patches droop outward, as a panda's do.
					const [c, n] = [Math.cos(s * 0.55), Math.sin(s * 0.55)];
					return (
						<G
							key={s}
							g={marking(
								`eye${s}`,
								animal,
								[s * 0.41, -0.0],
								(u) => {
									const [x, y] = [Math.cos(u * TAU) * 0.225, Math.sin(u * TAU) * 0.31];
									return [x * c - y * n, x * n + y * c];
								},
								0.008,
							)}
							c={patch}
							of="fur"
						/>
					);
				})}
			{animal === "fox" &&
				[-1, 1].map((s) => (
					// White from the snout across each cheek to a point.
					<G
						key={s}
						g={marking(`cheek${s}`, animal, [s * 0.62, -0.46], (u) => {
							// Drawn the other way round on the other side.
							const a = s * u * TAU;
							const x = Math.cos(a);
							return [s * (x > 0 ? 0.78 * x ** 1.5 : 0.62 * x), Math.sin(a) * (0.36 - 0.16 * Math.max(0, x)) + 0.16 * Math.max(0, x) ** 2];
						})}
						c={muzzle}
						of="fur"
					/>
				))}
			{/* Tufts at the cheeks. */}
			{animal === "fox" &&
				[-1, 1].flatMap((s) =>
					[0, 1, 2].map((i) => {
						const from = onSkull(animal, s * 1.3, -0.2 - i * 0.2, -0.05);
						const l = 0.2 - 0.03 * i;
						return (
							<G
								key={`${s}${i}`}
								g={keep(`tuft${animal}${s}${i}`, () =>
									tube(
										[
											from,
											[from[0] + s * l * 0.55, from[1] - l * 0.25, from[2] - 0.05],
											[from[0] + s * l * 1.05, from[1] - l * (0.25 + i * 0.22), from[2] - 0.12],
										],
										{
											r: taper(0.12, 0.9, 0.05),
											h: taper(0.07, 0.9, 0.05),
											up: () => new Vector3(0, 0, 1),
											sides: 8,
											steps: 8,
										},
									),
								)}
								c={muzzle}
								of="fur"
							/>
						);
					}),
				)}
			<Muzzle animal={animal} c={muzzle} fur={fur} nose={nose} />
			<Ears animal={animal} fur={fur} patch={patch} />
		</>
	);
}

/** A soft rounded shape, wide by tall by deep, its middle at the origin. */
const lump = (key: string, w: number, h: number, d: number, shape?: (x: number, y: number, z: number) => P3) =>
	keep(`lump${key}`, () =>
		grid(
			24,
			14,
			(u, v) => {
				const b = (v - 0.5) * Math.PI;
				const [x, y, z] = [Math.sin(u * TAU) * Math.cos(b), Math.sin(b), Math.cos(u * TAU) * Math.cos(b)];
				const p = shape?.(x, y, z) ?? [x, y, z];
				return [p[0] * w, p[1] * h, p[2] * d];
			},
			{ closed: true },
		),
	);
/** A nose: broad on top, coming down to a point, with a shine. */
const Nose = ({ p, s, c }: { p: V3; s: number; c: string }) => (
	<G g={lump("nose", 0.078, 0.052, 0.05, (x, y, z) => [x * (0.72 + 0.34 * y), y - 0.12 * (1 - x * x), z])} s={s} p={p} c={c} of="patent" />
);
/** The line from the nose down to a smile each side. */
const smile = (key: string, at: P3, w: number, drop: number, back: number) =>
	[-1, 1].map((s) => (
		<G
			key={s}
			g={keep(`smile${key}${s}`, () =>
				tube(
					[
						[at[0], at[1], at[2]],
						[at[0] + s * w * 0.06, at[1] - drop, at[2] - back * 0.05],
						[at[0] + s * w * 0.5, at[1] - drop * 1.35, at[2] - back * 0.35],
						[at[0] + s * w, at[1] - drop * 0.85, at[2] - back],
					],
					{ r: taper(0.0095, 0.9, 0.7, 0.4), sides: 6, steps: 12 },
				),
			)}
			c={INK}
			of="skin"
		/>
	));

/** Each animal's snout: a cat's and a bunny's whisker pads, a fox's point, a puppy's and a bear's round one. */
function Muzzle({ animal, c, fur, nose }: { animal: Animal; c: string; fur: string; nose: string }) {
	const [x, y, z] = onFace(200, 232, -0.04);
	if (animal === "cat" || animal === "bunny")
		return (
			<>
				{[-1, 1].map((s) => (
					<group key={s}>
						<G g={lump("whisker", 0.128, 0.105, 0.1)} p={[x + s * 0.088, y - 0.005, z + 0.012]} r={[0, s * 0.25, 0]} c={c} of="fur" />
						{/* Whiskers fan out from each pad. */}
						{[-0.2, 0, 0.2].map((a) => (
							<G
								key={a}
								g={keep(`whiskers${s}${a}`, () =>
									tube(
										[
											[x + s * 0.15, y + a * 0.12, z + 0.07],
											[x + s * 0.3, y + 0.02 + a * 0.35, z + 0.07],
											[x + s * 0.45, y + a * 0.62, z],
										],
										{ r: taper(0.0062, 1, 0.3, 0.3), sides: 5, steps: 8 },
									),
								)}
								c={darker(fur, 0.35)}
								of="plastic"
							/>
						))}
					</group>
				))}
				<G g={lump("chin", 0.08, 0.06, 0.06)} p={[x, y - 0.1, z + 0.005]} c={c} of="fur" />
				<Nose p={[x, y + 0.062, z + 0.095]} s={0.72} c={nose} />
				{animal === "bunny" && (
					<G
						g={lump("teeth", 0.034, 0.038, 0.014, (a, b, d) => [Math.sign(a) * Math.abs(a) ** 0.5, Math.sign(b) * Math.abs(b) ** 0.6, d])}
						p={[x, y - 0.075, z + 0.075]}
						c="#ffffff"
						of="plastic"
					/>
				)}
				{smile("cat", [x, y + 0.035, z + 0.11], 0.085, 0.045, 0.012)}
			</>
		);
	if (animal === "fox")
		return (
			<>
				{/* A snout that runs out to a point, fur coloured along the top. */}
				<G
					g={lump("fox", 0.2, 0.135, 0.3, (a, b, d) => [
						a * (1 - 0.5 * smooth(-0.1, 1, d)),
						b * (1 - 0.35 * smooth(0, 1, d)) - 0.1 * smooth(0, 1, d),
						d,
					])}
					p={[x, y - 0.01, z + 0.01]}
					c={c}
					of="fur"
				/>
				<G
					g={lump("fox-top", 0.115, 0.06, 0.27, (a, b, d) => [a * (1 - 0.55 * smooth(-0.1, 1, d)), b - 0.55 * smooth(-0.2, 1, d), d])}
					p={[x, y + 0.097, z - 0.01]}
					c={fur}
					of="fur"
				/>
				<Nose p={[x, y + 0.03, z + 0.3]} s={0.92} c={nose} />
				{[-1, 1].flatMap((s) =>
					[-0.2, 0, 0.2].map((a) => (
						<G
							key={`${s}${a}`}
							g={keep(`fox-whisker${s}${a}`, () =>
								tube(
									[
										[x + s * 0.12, y + a * 0.1, z + 0.12],
										[x + s * 0.27, y + 0.02 + a * 0.35, z + 0.13],
										[x + s * 0.42, y + a * 0.62, z + 0.06],
									],
									{ r: taper(0.0062, 1, 0.3, 0.3), sides: 5, steps: 8 },
								),
							)}
							c={INK}
							of="plastic"
						/>
					)),
				)}
				{smile("fox", [x, y - 0.005, z + 0.31], 0.1, 0.055, 0.1)}
			</>
		);
	const puppy = animal === "puppy";
	return (
		<>
			<G
				g={lump(puppy ? "pup" : "bear", puppy ? 0.25 : 0.225, puppy ? 0.175 : 0.165, puppy ? 0.2 : 0.17, (a, b, d) => [
					a,
					b - (puppy ? 0.14 : 0.06) * Math.abs(a) ** 1.5,
					d + 0.06 * bump(a, 0, 0.5) * Math.max(0, d),
				])}
				p={[x, y - 0.012, z + 0.01]}
				c={c}
				of="fur"
			/>
			<Nose p={[x, y + 0.085, z + (puppy ? 0.185 : 0.155)]} s={1.12} c={nose} />
			{smile(puppy ? "pup" : "bear", [x, y + 0.045, z + (puppy ? 0.215 : 0.187)], 0.1, 0.06, 0.035)}
			{puppy && (
				<G
					g={lump("tongue", 0.05, 0.062, 0.02, (a, b, d) => [a * (1 - 0.15 * b), b, d - 0.4 * bump(a, 0, 0.25)])}
					p={[x, y - 0.1, z + 0.185]}
					r={[-0.25, 0, 0]}
					c="#e9798c"
					of="skin"
				/>
			)}
		</>
	);
}

// ── Pets ──

/**
 * `bib` is for chubby pets (the generated ones), whose chest is wider than a neck ring: how far forward the chest is
 * under the collar (`z`) and how big a bandana fits there (`r`). The bandana then hangs from the collar line and
 * stands upright on the chest instead of sloping back into the body.
 */
type PetDef = {
	draw: (c1: string, c2: string) => ReactNode;
	neck: V3;
	neckR: number;
	head: V3;
	bib?: { z: number; r: number };
	/** How far a collar tips forward, for pets that go on all fours with their neck stretched out. */
	tilt?: number;
};
/** A bright eye with two catchlights; `side` turns it out on the side of a head. */
const eye = (p: V3, r = 0.035, side = 0) => (
	<group position={p} rotation={[-0.1, side * 0.75, 0]}>
		<Ball r={r} c={INK} of="patent" />
		<Ball r={r * 0.32} p={[r * 0.3, r * 0.38, r * 0.76]} c="#ffffff" of="plastic" />
		<Ball r={r * 0.16} p={[-r * 0.32, -r * 0.3, r * 0.86]} c="#ffffff" of="plastic" />
	</group>
);
/** What a pet is covered in, where its drawing doesn't say. */
const COAT: Record<string, SurfaceName> = { "pet-goldfish": "scales", "pet-turtle": "rubber", "pet-frog": "rubber" };

export const PETS_3D: Record<string, PetDef> = {
	"pet-cat": {
		neck: [0, 0.36, 0.1],
		neckR: 0.12,
		head: [0, 0.66, 0.12],
		draw: (c1, c2) => (
			<>
				<Ball r={0.2} p={[0, 0.2, -0.02]} c={c1} s={[1, 1.05, 1.15]} />
				<Ball r={0.11} p={[0, 0.2, 0.13]} c={c2} s={[1, 1.3, 0.6]} />
				<Ball r={0.17} p={[0, 0.5, 0.08]} c={c1} />
				{[-1, 1].map((s) => (
					<Cone key={s} r={0.07} h={0.14} p={[s * 0.1, 0.65, 0.06]} rot={[0, 0, -s * 0.3]} c={c1} />
				))}
				{eye([-0.06, 0.53, 0.23])}
				{eye([0.06, 0.53, 0.23])}
				<Ball r={0.02} p={[0, 0.48, 0.25]} c="#e98a9c" />
				<mesh>
					<tubeGeometry
						args={[
							new CatmullRomCurve3([new Vector3(0, 0.08, -0.2), new Vector3(0.2, 0.1, -0.3), new Vector3(0.25, 0.35, -0.32)]),
							12,
							0.035,
							8,
							false,
						]}
					/>
					<Mat c={c1} />
				</mesh>
			</>
		),
	},
	"pet-dog": {
		neck: [0, 0.38, 0.12],
		neckR: 0.13,
		head: [0, 0.72, 0.14],
		draw: (c1, c2) => (
			<>
				<Ball r={0.21} p={[0, 0.21, -0.02]} c={c1} s={[1, 1, 1.2]} />
				<Ball r={0.19} p={[0, 0.52, 0.1]} c={c1} />
				{[-1, 1].map((s) => (
					<Ball key={s} r={0.07} p={[s * 0.17, 0.5, 0.08]} c={c2} s={[0.6, 1.6, 1]} />
				))}
				<Ball r={0.09} p={[0, 0.46, 0.25]} c={lighter(c1, 0.4)} s={[1.1, 0.8, 1]} />
				<Ball r={0.03} p={[0, 0.5, 0.33]} c={INK} of="patent" />
				{eye([-0.07, 0.57, 0.25])}
				{eye([0.07, 0.57, 0.25])}
				<Cone r={0.04} h={0.2} p={[0, 0.3, -0.26]} rot={[-0.8, 0, 0]} c={c1} />
			</>
		),
	},
	"pet-bunny": {
		neck: [0, 0.32, 0.08],
		neckR: 0.11,
		head: [0, 0.62, 0.1],
		draw: (c1, c2) => (
			<>
				<Ball r={0.2} p={[0, 0.18, -0.02]} c={c1} s={[1, 0.95, 1.1]} />
				<Ball r={0.07} p={[0, 0.15, -0.24]} c="#fbf7f1" />
				<Ball r={0.15} p={[0, 0.45, 0.08]} c={c1} />
				{[-1, 1].map((s) => (
					<group key={s} position={[s * 0.06, 0.7, 0.04]} rotation={[0, 0, -s * 0.15]}>
						<Ball r={0.05} c={c1} s={[1, 3, 0.6]} />
						<Ball r={0.025} p={[0, 0, 0.025]} c={c2 === c1 ? PINK : c2} s={[1, 3.3, 0.4]} />
					</group>
				))}
				{eye([-0.055, 0.48, 0.2], 0.03)}
				{eye([0.055, 0.48, 0.2], 0.03)}
				<Ball r={0.018} p={[0, 0.43, 0.22]} c="#e98a9c" />
			</>
		),
	},
	"pet-hamster": {
		neck: [0, 0.2, 0.1],
		neckR: 0.15,
		head: [0, 0.38, 0.05],
		draw: (c1, c2) => (
			<>
				<Ball r={0.2} p={[0, 0.18, 0]} c={c1} s={[1.1, 0.9, 1]} />
				<Ball r={0.14} p={[0, 0.13, 0.08]} c={c2} s={[1, 0.8, 0.8]} />
				{[-1, 1].map((s) => (
					<Ball key={s} r={0.05} p={[s * 0.12, 0.34, 0]} c={c1} />
				))}
				{eye([-0.07, 0.24, 0.17], 0.028)}
				{eye([0.07, 0.24, 0.17], 0.028)}
				<Ball r={0.015} p={[0, 0.2, 0.2]} c="#e98a9c" />
			</>
		),
	},
	"pet-goldfish": {
		neck: [0, 0.5, 0],
		neckR: 0.2,
		head: [0, 0.52, 0],
		draw: (c1, c2) => (
			<>
				<Bowl />
				<Ball r={0.08} p={[0, 0.28, 0.02]} c={c1} s={[1.4, 1, 0.7]} />
				<Cone r={0.06} h={0.08} p={[-0.13, 0.28, 0.02]} rot={[0, 0, Math.PI / 2]} c={c2} />
				{eye([0.08, 0.3, 0.07], 0.016)}
			</>
		),
	},
	"pet-turtle": {
		neck: [0, 0.14, 0.24],
		neckR: 0.06,
		head: [0, 0.26, 0.32],
		draw: (c1, c2) => (
			<>
				<M c={c1} p={[0, 0.08, 0]} s={[1, 0.65, 1.15]}>
					<sphereGeometry args={[0.26, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
				</M>
				<Ring r={0.26} tube={0.03} p={[0, 0.08, 0]} c={darker(c1, 0.25)} rot={[Math.PI / 2, 0, 0]} />
				<Ball r={0.09} p={[0, 0.14, 0.3]} c={c2} />
				{[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Ball key={`${sx}${sz}`} r={0.05} p={[sx * 0.2, 0.04, sz * 0.2]} c={c2} />))}
				{eye([-0.04, 0.17, 0.37], 0.02)}
				{eye([0.04, 0.17, 0.37], 0.02)}
			</>
		),
	},
	"pet-frog": {
		neck: [0, 0.2, 0.08],
		neckR: 0.16,
		head: [0, 0.38, 0.05],
		draw: (c1, c2) => (
			<>
				<Ball r={0.2} p={[0, 0.16, 0]} c={c1} s={[1.25, 0.8, 1]} />
				<Ball r={0.13} p={[0, 0.12, 0.08]} c={c2} s={[1.2, 0.7, 0.8]} />
				{[-1, 1].map((s) => (
					<group key={s}>
						<Ball r={0.07} p={[s * 0.1, 0.3, 0.06]} c={c1} />
						<Ball r={0.045} p={[s * 0.1, 0.31, 0.11]} c="#ffffff" />
						{eye([s * 0.1, 0.31, 0.14], 0.025)}
						<Ball r={0.07} p={[s * 0.18, 0.04, 0.1]} c={c1} s={[1.2, 0.4, 1.4]} />
					</group>
				))}
			</>
		),
	},
	"pet-hedgehog": {
		neck: [0, 0.15, 0.2],
		neckR: 0.142,
		head: [0, 0.27, 0.2],
		bib: { z: 0.35, r: 0.1 },
		tilt: 1,
		draw: (c1, c2) => (
			<>
				<G g={lump("hog", 0.235, 0.19, 0.28, (x, y, z) => [x, Math.max(-0.82, y), z])} p={[0, 0.17, -0.04]} c={c2} of="fur" />
				{/* Quills in rows, lying back, each darker than the last where it's rooted. */}
				{Array.from({ length: 11 }, (_, row) => {
					const a = 0.62 + row * 0.225;
					const n = Math.round(4 + 11 * Math.sin(a));
					return Array.from({ length: n }, (_, i) => {
						const b = ((i + (row % 2) * 0.5) / n - 0.5) * Math.PI * 1.36;
						// Round the back from the brow: a is front to back, b is over the top.
						const d: P3 = [Math.sin(a) * Math.sin(b), Math.sin(a) * Math.cos(b), Math.cos(a)];
						if (d[1] < -0.45) return null;
						const at: P3 = [d[0] * 0.225, 0.17 + d[1] * 0.18, -0.04 + d[2] * 0.265];
						const out = new Vector3(d[0], d[1] * 1.1 + 0.12, d[2] - 0.75).normalize();
						const e = new Vector3(0, 1, 0);
						const turn = Math.acos(Math.max(-1, Math.min(1, e.dot(out))));
						const axis = e.cross(out).normalize();
						return (
							<mesh
								key={`${row}${i}`}
								geometry={quill()}
								position={at}
								quaternion={[axis.x * Math.sin(turn / 2), axis.y * Math.sin(turn / 2), axis.z * Math.sin(turn / 2), Math.cos(turn / 2)]}
							>
								<Mat c={(row + i) % 3 ? darker(c2, 0.12) : lighter(c2, 0.22)} of="hair" />
							</mesh>
						);
					});
				})}
				{/* A long, tilted snout, soft cheeks and little round ears. */}
				<G
					g={lump("hog-face", 0.14, 0.13, 0.2, (x, y, z) => [
						x * (1 - 0.62 * smooth(0, 1, z)),
						y * (1 - 0.58 * smooth(0, 1, z)) - 0.1 * smooth(0, 1, z),
						z,
					])}
					p={[0, 0.14, 0.18]}
					c={c1}
					of="fur"
				/>
				<Ball r={0.031} p={[0, 0.135, 0.375]} c={INK} of="patent" s={[1.1, 0.95, 0.9]} />
				{[-1, 1].map((s) => (
					<group key={s}>
						<group position={[s * 0.1, 0.22, 0.17]} rotation={[0.1, s * 0.4, -s * 0.6]}>
							<ShapedEar id="hog" h={0.085} w={0.048} c={darker(c1, 0.12)} inner={PINK} wide={rounded} />
						</group>
						{eye([s * 0.068, 0.178, 0.268], 0.025)}
						<Ball r={0.03} p={[s * 0.1, 0.12, 0.24]} c={PINK} s={[1, 0.7, 0.6]} of="fur" />
						{[0.14, -0.14].map((z) => (
							<Paw key={z} p={[s * 0.105, 0.025, z]} r={0.042} c={c1} />
						))}
					</group>
				))}
				{smile("hog", [0, 0.11, 0.365], 0.04, 0.012, 0.045)}
			</>
		),
	},
	"pet-parrot": {
		neck: [0, 0.85, 0.02],
		neckR: 0.088,
		head: [0, 1.015, 0.03],
		bib: { z: 0.12, r: 0.08 },
		draw: (c1, c2) => (
			<>
				{/* A turned perch on a round foot. */}
				<M c="#8a5a3c" of="wood" p={[0, 0, 0]}>
					<latheGeometry
						args={[
							(
								[
									[0.17, 0.0],
									[0.175, 0.02],
									[0.15, 0.04],
									[0.06, 0.05],
									[0.034, 0.08],
									[0.027, 0.2],
									[0.034, 0.3],
									[0.024, 0.33],
									[0.024, 0.55],
									[0.04, 0.585],
									[0.0001, 0.62],
								] as const
							).map(([x, y]) => new Vector2(x, y)),
							20,
						]}
					/>
				</M>
				<G
					g={keep("perch", () =>
						tube(
							[
								[-0.23, 0.6, 0],
								[0, 0.6, 0],
								[0.23, 0.6, 0],
							],
							{
								r: (t) => 0.026 * (1 + 0.5 * bump(t, 0.02, 0.03) + 0.5 * bump(t, 0.98, 0.03)) * (t < 0.004 || t > 0.996 ? 0.01 : 1),
								sides: 10,
								steps: 24,
							},
						),
					)}
					c="#8a5a3c"
					of="wood"
				/>
				{/* Body and head in one line, feathered. */}
				<G
					g={keep("parrot", () =>
						tube(
							[
								[0, 0.615, -0.05],
								[0, 0.7, -0.005],
								[0, 0.8, 0.02],
								[0, 0.9, 0.022],
								[0, 1.012, 0.02],
							],
							{
								r: (t) =>
									(0.04 + 0.085 * bump(t, 0.4, 0.3) + 0.052 * bump(t, 0.8, 0.16)) *
									Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 2.4)),
								sides: 18,
								steps: 22,
							},
						),
					)}
					c={c1}
					of="scales"
				/>
				{/* Tail feathers, and three rows of them on each wing. */}
				{[-0.5, 0, 0.5].map((x, i) => (
					<Feather
						key={x}
						from={[x * 0.05, 0.66, -0.075]}
						to={[x * 0.09, 0.36 + Math.abs(x) * 0.08, -0.15 - (i % 2) * 0.012]}
						w={0.036}
						c={i % 2 ? c2 : darker(c2, 0.14)}
						face={[0, 0.3, -1]}
					/>
				))}
				{[-1, 1].map((s) => (
					<group key={s}>
						{[0, 1, 2, 3, 4, 5].map((i) => {
							const row = i < 3 ? 0 : i < 5 ? 1 : 2;
							const k = i < 3 ? i : i < 5 ? i - 3 : 0;
							return (
								<Feather
									key={i}
									from={[s * (0.088 + row * 0.01), 0.79 + row * 0.03, 0.025 - k * 0.032 - row * 0.008]}
									to={[s * (0.104 + row * 0.005 - k * 0.012), 0.6 + row * 0.075 - k * 0.012 + (row === 2 ? 0.015 : 0), -0.02 - k * 0.042]}
									w={0.036}
									c={row === 2 ? lighter(c2, 0.2) : row ? c2 : darker(c2, 0.14)}
									face={[s, 0.15, 0.1 - k * 0.3]}
								/>
							);
						})}
						{/* A pale ring round each eye. */}
						<Ball r={0.031} p={[s * 0.066, 0.94, 0.062]} s={[0.55, 1, 1]} c="#fbf4ec" of="skin" />
						{eye([s * 0.08, 0.942, 0.07], 0.018, s)}
						{/* Toes over the front of the perch. */}
						{[-1, 0, 1].map((k) => (
							<G
								key={k}
								g={keep(`toe${s}${k}`, () =>
									tube(
										[
											[s * 0.04, 0.638, -0.012],
											[s * 0.04 + k * 0.014, 0.638, 0.02],
											[s * 0.04 + k * 0.018, 0.61, 0.036],
											[s * 0.04 + k * 0.018, 0.585, 0.03],
										],
										{ r: taper(0.011, 1, 0.6, 0.4), sides: 6, steps: 8 },
									),
								)}
								c="#e8822e"
								of="leather"
							/>
						))}
					</group>
				))}
				{/* A hooked beak, the lower half tucked under. */}
				<G
					g={keep("beak", () =>
						tube(
							[
								[0, 0.945, 0.075],
								[0, 0.95, 0.12],
								[0, 0.93, 0.152],
								[0, 0.888, 0.15],
							],
							{ r: taper(0.036, 0.95, 0.15, 0.08), sides: 10, steps: 12 },
						),
					)}
					c="#f2c94c"
					of="plastic"
				/>
				<G
					g={keep("beak-low", () =>
						tube(
							[
								[0, 0.905, 0.08],
								[0, 0.895, 0.11],
								[0, 0.893, 0.13],
							],
							{ r: taper(0.024, 1, 0.2, 0.2), sides: 8, steps: 6 },
						),
					)}
					c="#d9a934"
					of="plastic"
				/>
				{[-1, 0, 1].map((k) => (
					<G
						key={k}
						g={keep(`crest${k}`, () =>
							tube(
								[
									[k * 0.016, 0.995, 0.03],
									[k * 0.026, 1.035, 0.0],
									[k * 0.034, 1.05 - Math.abs(k) * 0.012, -0.045],
								],
								{ r: taper(0.016, 0.7, 0.2), sides: 6, steps: 7 },
							),
						)}
						c={darker(c1, 0.1)}
						of="scales"
					/>
				))}
			</>
		),
	},
	"pet-gecko": {
		neck: [0, 0.105, 0.2],
		neckR: 0.082,
		head: [0, 0.185, 0.3],
		bib: { z: 0.29, r: 0.07 },
		tilt: 0.95,
		draw: (c1, c2) => {
			// From the curl at the end of the tail to the nose.
			const line: P3[] = [
				[0.17, 0.11, -0.5],
				[0.12, 0.13, -0.54],
				[0.075, 0.1, -0.5],
				[0.1, 0.06, -0.44],
				[0.13, 0.05, -0.38],
				[0.06, 0.07, -0.27],
				[0, 0.09, -0.14],
				[0, 0.095, 0.05],
				[0, 0.105, 0.2],
				[0, 0.12, 0.3],
				[0, 0.11, 0.41],
			];
			return (
				<>
					<G
						g={keep("gecko", () =>
							tube(line, {
								r: (t) =>
									(0.026 + 0.026 * smooth(0, 0.45, t) + 0.052 * bump(t, 0.68, 0.13) + 0.052 * bump(t, 0.9, 0.075)) *
									Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.93) / 0.07) ** 2)) *
									Math.min(1, 0.3 + t * 12),
								h: (t) =>
									(0.026 + 0.02 * smooth(0, 0.45, t) + 0.03 * bump(t, 0.68, 0.14) + 0.03 * bump(t, 0.9, 0.08)) *
									Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.93) / 0.07) ** 2)) *
									Math.min(1, 0.3 + t * 12),
								up: () => new Vector3(0, 1, 0),
								sides: 14,
								steps: 52,
							}),
						)}
						c={c1}
						of="scales"
					/>
					{(
						[
							[0, 0.163, 0.14, 0.026],
							[0.035, 0.158, 0.05, 0.022],
							[-0.04, 0.156, 0.075, 0.022],
							[0, 0.163, -0.02, 0.026],
							[0.035, 0.143, -0.1, 0.018],
							[-0.03, 0.143, -0.12, 0.018],
							[0.04, 0.112, -0.24, 0.018],
							[0.115, 0.098, -0.36, 0.015],
						] as const
					).map(([x, y, z, r], i) => (
						<Ball key={i} r={r} p={[x, y + 0.004, z]} s={[1, 0.5, 1]} c={c2} of="scales" />
					))}
					{[-1, 1].flatMap((s) =>
						[0.14, -0.12].map((z) => (
							<Leg
								key={`${s}${z}`}
								id={`gecko${s}${z}`}
								from={[s * 0.06, 0.09, z]}
								knee={[s * 0.155, 0.1, z + (z > 0 ? -0.02 : 0.03)]}
								to={[s * 0.18, 0.016, z + (z > 0 ? 0.06 : -0.01)]}
								r={0.026}
								c={c1}
								pads
							/>
						)),
					)}
					{[-1, 1].map((s) => (
						<group key={s}>
							<Ball r={0.04} p={[s * 0.062, 0.165, 0.325]} c={c1} of="scales" />
							{eye([s * 0.075, 0.172, 0.34], 0.03, s)}
						</group>
					))}
					{grin("gecko", 0.098, 0.315, 0.088, 0.098)}
				</>
			);
		},
	},
	"pet-snake": {
		neck: [-0.012, 0.366, 0.075],
		neckR: 0.06,
		head: [0, 0.465, 0.155],
		bib: { z: 0.2, r: 0.07 },
		tilt: 1,
		draw: (c1, c2) => {
			// Two and a half turns up from the end of its tail, then its neck.
			const line: P3[] = [
				...Array.from({ length: 21 }, (_, i): P3 => {
					const t = i / 20;
					const a = -0.6 + t * TAU * 2.4;
					const r = 0.235 - 0.1 * t;
					return [Math.cos(a) * r, 0.062 + 0.155 * smooth(0.25, 1, t), Math.sin(a) * r];
				}),
				[-0.02, 0.27, -0.07],
				[-0.03, 0.33, 0.0],
				[-0.01, 0.37, 0.08],
				[0, 0.405, 0.15],
				[0, 0.395, 0.25],
			];
			const body = (t: number) => 0.062 * smooth(-0.02, 0.22, t) - 0.012 * smooth(0.72, 0.88, t);
			return (
				<>
					<G
						g={keep("snake", () =>
							tube(line, {
								r: (t) => (body(t) + 0.03 * bump(t, 0.955, 0.024)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.965) / 0.035) ** 2)),
								h: (t) => (body(t) + 0.002 * bump(t, 0.955, 0.024)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.965) / 0.035) ** 2)),
								up: () => new Vector3(0, 1, 0),
								sides: 12,
								steps: 110,
							}),
						)}
						c={c1}
						of="scales"
					/>
					{/* Saddles across its back. */}
					{Array.from({ length: 15 }, (_, i) => {
						const t = 0.12 + i * 0.052;
						return (
							<G
								key={i}
								g={keep(`saddle${i}`, () =>
									tube(part(line, t, t + 0.017, 5), {
										r: (k) => (body(t) + 0.003) * (0.9 + 0.1 * Math.sin(k * Math.PI)),
										h: (k) => (body(t) + 0.003) * (0.9 + 0.1 * Math.sin(k * Math.PI)),
										up: () => new Vector3(0, 1, 0),
										sides: 12,
										steps: 5,
									}),
								)}
								c={c2}
								of="scales"
							/>
						);
					})}
					{[-1, 1].map((s) => (
						<group key={s}>{eye([s * 0.062, 0.43, 0.185], 0.021, s)}</group>
					))}
					{grin("snake", 0.388, 0.18, 0.066, 0.072)}
					{[-1, 1].map((s) => (
						<G
							key={s}
							g={keep(`forked${s}`, () =>
								tube(
									[
										[0, 0.385, 0.245],
										[0, 0.375, 0.29],
										[s * 0.004, 0.36, 0.31],
										[s * 0.018, 0.345, 0.325],
									],
									{ r: taper(0.0062, 1, 0.5, 0.3), sides: 5, steps: 9 },
								),
							)}
							c="#e85d75"
							of="skin"
						/>
					))}
				</>
			);
		},
	},
	"pet-dragon": {
		neck: [0, 0.13, 0.17],
		neckR: 0.105,
		head: [0, 0.238, 0.29],
		bib: { z: 0.3, r: 0.1 },
		tilt: 0.95,
		draw: (c1, c2) => {
			const line: P3[] = [
				[0.2, 0.03, -0.72],
				[0.1, 0.035, -0.58],
				[0, 0.06, -0.42],
				[0, 0.095, -0.24],
				[0, 0.11, 0],
				[0, 0.125, 0.18],
				[0, 0.15, 0.3],
				[0, 0.13, 0.46],
			];
			const end = (t: number) => Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.93) / 0.07) ** 2));
			const wide = (t: number) =>
				(0.012 + 0.062 * smooth(0, 0.45, t) + 0.085 * bump(t, 0.63, 0.14) + 0.046 * bump(t, 0.885, 0.06)) * end(t);
			const tall = (t: number) => (0.012 + 0.052 * smooth(0, 0.45, t) + 0.022 * bump(t, 0.63, 0.14) + 0.02 * bump(t, 0.885, 0.07)) * end(t);
			const c = new CatmullRomCurve3(
				line.map((p) => new Vector3(...p)),
				false,
				"centripetal",
			);
			return (
				<>
					<G
						g={keep("dragon", () => tube(line, { r: wide, h: tall, up: () => new Vector3(0, 1, 0), sides: 16, steps: 54 }))}
						c={c1}
						of="scales"
					/>
					{/* Spines: a row down the middle and one along each side. */}
					{Array.from({ length: 12 }, (_, i) => {
						const t = 0.32 + i * 0.041;
						const p = c.getPoint(t);
						return (
							<Cone
								key={i}
								r={0.019}
								h={0.05 + 0.022 * bump(t, 0.62, 0.15)}
								p={[p.x, p.y + tall(t) + 0.014, p.z]}
								rot={[-0.35, 0, 0]}
								c={darker(c1, 0.2)}
								of="scales"
								seg={6}
							/>
						);
					})}
					{[-1, 1].flatMap((s) =>
						Array.from({ length: 9 }, (_, i) => {
							const t = 0.44 + i * 0.043;
							const p = c.getPoint(t);
							return (
								<Cone
									key={`${s}${i}`}
									r={0.015}
									h={0.05}
									p={[p.x + s * (wide(t) + 0.008), p.y - 0.004, p.z]}
									rot={[-0.4, 0, -s * 1.4]}
									c={lighter(c1, 0.25)}
									of="scales"
									seg={6}
								/>
							);
						}),
					)}
					{/* The beard: two rows of soft points under the chin. */}
					{[0, 1].flatMap((row) =>
						Array.from({ length: 9 - row * 2 }, (_, i) => {
							const n = 8 - row * 2;
							const a = (i / n - 0.5) * 2.7;
							const z = 0.265 + row * 0.05;
							return (
								<Cone
									key={`${row}${i}`}
									r={0.027}
									h={0.095 - row * 0.02}
									p={[Math.sin(a) * (0.112 - row * 0.02), 0.095 - Math.cos(a) * 0.022, z + Math.cos(a) * 0.05]}
									rot={[Math.PI - 0.5 * Math.cos(a), 0, Math.sin(a) * 0.95]}
									c={row ? c2 : darker(c2, 0.12)}
									of="scales"
									seg={7}
								/>
							);
						}),
					)}
					{[-1, 1].flatMap((s) =>
						[0.13, -0.17].map((z) => (
							<Leg
								key={`${s}${z}`}
								id={`dragon${s}${z}`}
								from={[s * 0.1, 0.09, z]}
								knee={[s * 0.215, 0.11, z + (z > 0 ? -0.03 : 0.04)]}
								to={[s * 0.24, 0.018, z + (z > 0 ? 0.06 : 0)]}
								r={0.034}
								c={c1}
							/>
						)),
					)}
					{[-1, 1].map((s) => (
						<group key={s}>
							{/* A brow over each eye. */}
							<Ball r={0.036} p={[s * 0.078, 0.192, 0.325]} s={[0.9, 0.7, 1.2]} c={darker(c1, 0.08)} of="scales" />
							{eye([s * 0.092, 0.178, 0.345], 0.025, s)}
							<Ball r={0.006} p={[s * 0.022, 0.165, 0.45]} c={INK} of="skin" />
						</group>
					))}
					{grin("dragon", 0.118, 0.33, 0.095, 0.13)}
				</>
			);
		},
	},
};

/** A hedgehog's quill, from its root up to a point. */
const quill = () =>
	keep("quill", () =>
		tube(
			[
				[0, 0, 0],
				[0, 0.06, 0.004],
				[0, 0.125, 0],
			],
			{ r: taper(0.0135, 1, 0.1, 0.05), sides: 4, steps: 3 },
		),
	);

/** One feather, from its root to its tip, its flat side facing `face`. */
function Feather({ from, to, w, c, face }: { from: P3; to: P3; w: number; c: string; face: P3 }) {
	const g = keep(`feather${from}${to}`, () =>
		tube([from, [(from[0] + to[0]) / 2 + face[0] * 0.012, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2 + face[2] * 0.012], to], {
			r: (t) => w * (0.5 + 0.5 * smooth(0, 0.4, t)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.62) / 0.38) ** 2)),
			h: (t) => 0.012 * Math.sqrt(Math.max(0, 1 - t ** 6)),
			up: () => new Vector3(...face),
			sides: 8,
			steps: 10,
		}),
	);
	return <G g={g} c={c} of="hair" />;
}
/** A foot with its toes. */
function Paw({ p, r, c }: { p: V3; r: number; c: string }) {
	return (
		<group position={p}>
			<Ball r={r} s={[1, 0.62, 1.25]} c={c} of="fur" />
			{[-1, 0, 1].map((k) => (
				<Ball key={k} r={r * 0.36} p={[k * r * 0.52, -r * 0.12, r * (1.08 - Math.abs(k) * 0.12)]} c={c} of="fur" />
			))}
		</group>
	);
}
/** A lizard's leg, bent at the knee, with toes spread at the end (round pads on a gecko's). */
function Leg({ id, from, knee, to, r, c, pads }: { id: string; from: P3; knee: P3; to: P3; r: number; c: string; pads?: boolean }) {
	const s = Math.sign(to[0]);
	return (
		<>
			<G
				g={keep(`leg${id}`, () =>
					tube([from, knee, [(knee[0] + to[0]) / 2 + s * 0.012, (knee[1] + to[1]) / 2, (knee[2] + to[2]) / 2], to], {
						r: (t) => r * (1.15 - 0.4 * t),
						sides: 9,
						steps: 12,
					}),
				)}
				c={c}
				of="scales"
			/>
			{[-0.9, -0.3, 0.3, 0.9].map((a) => {
				const l = r * (pads ? 1.5 : 1.7);
				const tip: P3 = [to[0] + s * Math.cos(a) * l * 0.7, 0.009, to[2] + 0.01 + Math.sin(a + 0.5) * l];
				return (
					<group key={a}>
						<G
							g={keep(`digit${id}${a}`, () =>
								tube([to, [(to[0] + tip[0]) / 2, 0.014, (to[2] + tip[2]) / 2], tip], {
									r: taper(r * 0.32, 1, 0.5, 0.35),
									sides: 6,
									steps: 5,
								}),
							)}
							c={c}
							of="scales"
						/>
						{pads && <Ball r={r * 0.4} p={tip} s={[1, 0.55, 1]} c={lighter(c, 0.18)} of="scales" />}
					</group>
				);
			})}
		</>
	);
}
/** A wide lizard's smile round the front of its head at height `y`: from `z` at the sides to `z + deep` at the nose. */
const grin = (key: string, y: number, z: number, w: number, deep: number) => (
	<G
		g={keep(`grin${key}`, () =>
			tube(
				Array.from({ length: 11 }, (_, i): P3 => {
					const a = (i / 10 - 0.5) * Math.PI * 0.94;
					return [Math.sin(a) * w, y + 0.014 * Math.abs(Math.sin(a)) ** 3, z + Math.cos(a) * deep * 0.94];
				}),
				{ r: 0.0048, sides: 5, steps: 24 },
			),
		)}
		c={INK}
		of="skin"
	/>
);

type Neck = Pick<PetDef, "neck" | "neckR" | "head" | "bib" | "tilt">;
/** A band round a pet's neck, lower at the front where its chest is. */
const collar = (p: Neck, w: number, h: number, out = 0): ReturnType<typeof tube> =>
	keep(`collar${p.neck}${p.neckR}${w}${out}`, () =>
		tube(
			Array.from({ length: 16 }, (_, i): P3 => {
				const a = (i / 16) * TAU;
				return [
					p.neck[0] + Math.sin(a) * (p.neckR + out),
					p.neck[1] - 0.12 * p.neckR * Math.cos(a),
					p.neck[2] + Math.cos(a) * (p.neckR + out),
				];
			}),
			{ r: h, h: w, up: (_, q) => new Vector3(q.x - p.neck[0], 0, q.z - p.neck[2]), sides: 10, steps: 36, closed: true },
		),
	);
/** The front of a collar, where a tag hangs. */
const front = (p: Neck): V3 => [p.neck[0], p.neck[1] - 0.12 * p.neckR, p.neck[2] + p.neckR];

/** A bandana: a rolled edge round the neck, and the point lying on the chest. */
function Bandana({ p, c, star }: { p: Neck; c: string; star?: boolean }) {
	const r = p.neckR;
	const deep = p.bib ? p.bib.r * 0.85 : r * 1.2;
	const chest = Math.max(p.bib?.z ?? 0, p.neck[2] + r) + 0.014;
	const top = (a: number): P3 => [
		p.neck[0] + Math.sin(a) * (r + 0.012),
		p.neck[1] - 0.12 * r * Math.cos(a),
		p.neck[2] + Math.cos(a) * (r + 0.012),
	];
	const on = (s: number, t: number): P3 => {
		const q = top(s * 1.25 * (1 - t));
		const k = Math.sin(t * Math.PI * 0.5);
		const z = q[2] + (chest - (p.neck[2] + r)) * k + 0.012 * Math.sin(t * Math.PI) + 0.008 * Math.sin(s * 5) * (1 - t);
		return [q[0], q[1] - t * deep, z];
	};
	return (
		<>
			<G g={collar(p, 0.018, 0.024)} c={darker(c, 0.08)} of="cotton" />
			<G
				g={keep(`bandana${p.neck}${r}${deep}`, () =>
					grid(14, 10, (u, v) => on(u * 2 - 1, 1 - v), { shade: (_, v) => 1 - 0.3 * smooth(0.85, 1, v) }),
				)}
				c={c}
				of="cotton"
				side="double"
			/>
			{star && (
				<G
					g={keep(`pet-star${p.neck}${r}`, () =>
						emblem(
							starEdge(deep * 0.17, 0.48),
							(x, y) => ({ p: [p.neck[0] + x, p.neck[1] - deep * 0.42 + y, on(0, 0.42)[2]], n: [0, 0, 1] }),
							0.007,
							30,
						),
					)}
					c={INK}
					of="canvas"
				/>
			)}
			{/* Knotted behind. */}
			<Ball r={0.03} p={[p.neck[0], p.neck[1] + 0.12 * r, p.neck[2] - r - 0.012]} s={[1.1, 0.9, 0.8]} c={c} of="cotton" />
		</>
	);
}
/** How big a hat is for a pet: from its neck, which goes with its head. */
const hatFor = (p: Neck) => Math.max(0.7, Math.min(1.25, p.neckR / 0.15));

const PETWEAR: Record<string, (pet: Neck, c1: string) => ReactNode> = {
	"petwear-collar": (p, c1) => {
		const [x, y, z] = front(p);
		return (
			<>
				<G g={collar(p, 0.011, 0.02)} c={c1} of="leather" />
				<G
					g={keep("tag-ring", () => hoop((a) => [Math.sin(a) * 0.013, Math.cos(a) * 0.013, 0], 0.004, { n: 10, steps: 14 }))}
					p={[x, y - 0.02, z + 0.012]}
					c="#c9ccd3"
					of="metal"
				/>
				<M c="#e8b93c" of="metal" p={[x, y - 0.048, z + 0.014]} r={[Math.PI / 2, 0, 0]}>
					<cylinderGeometry args={[0.026, 0.026, 0.009, 20]} />
				</M>
			</>
		);
	},
	"petwear-bow": (p, c1) => (
		<Bow p={[p.head[0] + 0.075 * hatFor(p), p.head[1] + 0.015, p.head[2] + 0.02]} c={c1} size={0.085 * hatFor(p)} tilt={-0.3} />
	),
	"petwear-bandana": (p, c1) => <Bandana p={p} c={c1} />,
	"petwear-scarf": (p, c1) => {
		const [x, y, z] = front(p);
		const chest = Math.max(p.bib?.z ?? 0, z) + 0.02;
		const w = Math.min(0.036, p.neckR * 0.3);
		const len = p.bib ? p.bib.r * 0.85 : p.neckR * 1.1;
		return (
			<>
				<G g={collar(p, w * 0.9, w * 1.15, 0.008)} c={c1} of="knit" />
				{(
					[
						[0, 1, 0, c1],
						[0.62, 0.8, 0.004, "#f7f3ea"],
					] as const
				).map(([a, b, more, c]) => (
					<G
						key={a}
						g={keep(`pet-scarf${p.neck}${a}${len}`, () =>
							tube(
								[a, (a + b) / 2, b].map(
									(t): P3 => [x + p.neckR * 0.42 + 0.01 * t, y - t * len, z + (chest - z) * smooth(0, 0.6, t) - 0.012],
								),
								{ r: w * 0.95 + more, h: w * 0.42 + more, up: () => new Vector3(0, 0, 1), sides: 10, steps: 8 },
							),
						)}
						c={c}
						of="knit"
					/>
				))}
			</>
		);
	},
	"petwear-partyhat": (p) => (
		<group position={p.head} rotation={[-0.05, 0, -0.08]} scale={hatFor(p)}>
			<G
				g={keep("party", () =>
					grid(
						28,
						8,
						(u, v) => {
							const r = 0.075 * (1 - v) + 0.002;
							return [Math.sin(u * TAU) * r, -0.02 + v * 0.19, Math.cos(u * TAU) * r];
						},
						{ closed: true },
					),
				)}
				c="#8a5bd1"
				of="satin"
			/>
			{[0.02, 0.08, 0.13].map((y, i) => (
				<G
					key={y}
					g={keep(`party-band${i}`, () =>
						hoop(
							(a) => {
								const r = 0.075 * (1 - (y + 0.02) / 0.19) + 0.003;
								return [Math.sin(a) * r, y + 0.006 * Math.sin(a * 2), Math.cos(a) * r];
							},
							0.0055,
							{ n: 14, steps: 26, sides: 5 },
						),
					)}
					c="#f2c94c"
					of="satin"
				/>
			))}
			<G g={puff("party")} s={0.029} p={[0, 0.175, 0]} c="#f2c94c" of="fleece" />
			<G g={collarFrill()} c="#f7f3ea" of="satin" p={[0, -0.014, 0]} />
		</group>
	),
	"petwear-crown": (p) => (
		<group position={p.head} scale={hatFor(p)} rotation={[-0.04, 0, 0]}>
			<G
				g={keep("pet-crown", () =>
					grid(
						40,
						4,
						(u, v) => {
							const y = v * (0.05 + 0.055 * Math.abs(((u * 5) % 1) * 2 - 1) ** 1.2);
							const r = 0.075 + y * 0.18;
							return [Math.sin(u * TAU) * r, y - 0.018, Math.cos(u * TAU) * r];
						},
						{ closed: true },
					),
				)}
				c="#e8b93c"
				of="metal"
				side="double"
			/>
			<G
				g={keep("pet-crown-rim", () => hoop((a) => [Math.sin(a) * 0.076, -0.014, Math.cos(a) * 0.076], 0.007, { steps: 26 }))}
				c="#e8b93c"
				of="metal"
			/>
			{Array.from({ length: 5 }, (_, i) => {
				const a = (i / 5) * TAU;
				return (
					<group key={i}>
						<Ball r={0.011} p={[Math.sin(a) * 0.094, 0.092, Math.cos(a) * 0.094]} c="#e8b93c" of="metal" />
						<Ball r={0.012} p={[Math.sin(a) * 0.081, 0.012, Math.cos(a) * 0.081]} c={["#e85d75", "#5fa3e0", "#5fc9a3"][i % 3]!} of="gem" />
					</group>
				);
			})}
		</group>
	),
	"petwear-hearts": (p) => {
		const [x, y, z] = front(p);
		return (
			<>
				<G g={collar(p, 0.011, 0.02)} c="#e85d75" of="leather" />
				<G
					g={keep("tag-ring", () => hoop((a) => [Math.sin(a) * 0.013, Math.cos(a) * 0.013, 0], 0.004, { n: 10, steps: 14 }))}
					p={[x, y - 0.02, z + 0.012]}
					c="#e8b93c"
					of="metal"
				/>
				<G
					g={keep("tag-heart", () => emblem(heartEdge(0.036), (a, b) => ({ p: [a, b, 0], n: [0, 0, 1] }), 0.013, 32))}
					p={[x, y - 0.058, z + 0.012]}
					c="#e85d75"
					of="patent"
				/>
				{[-0.9, -0.45, 0.45, 0.9].map((a) => (
					<group
						key={a}
						position={[
							p.neck[0] + Math.sin(a) * (p.neckR + 0.01),
							p.neck[1] - 0.12 * p.neckR * Math.cos(a),
							p.neck[2] + Math.cos(a) * (p.neckR + 0.01),
						]}
						rotation={[0, a, 0]}
					>
						<G
							g={keep("stud-heart", () => emblem(heartEdge(0.013), (x2, y2) => ({ p: [x2, y2, 0], n: [0, 0, 1] }), 0.005, 20))}
							c="#f7f3ea"
							of="metal"
						/>
					</group>
				))}
			</>
		);
	},
	"petwear-pumpkin": (p) => <Bandana p={p} c="#f08a3c" star />,
	"petwear-santa": (p) => (
		<group position={p.head} scale={hatFor(p)}>
			<G
				g={keep("pet-santa", () =>
					tube(
						[
							[0, -0.03, 0],
							[0, 0.03, 0],
							[0.012, 0.085, 0],
							[0.06, 0.125, 0],
							[0.11, 0.1, 0],
							[0.13, 0.055, 0],
						],
						{ r: (t) => 0.082 * (1 - t) ** 0.75 + 0.01, sides: 16, steps: 20 },
					),
				)}
				c="#d8413c"
				of="fleece"
			/>
			<G
				g={keep("pet-santa-trim", () => hoop((a) => [Math.sin(a) * 0.083, -0.016, Math.cos(a) * 0.083], 0.021, { steps: 32, sides: 9 }))}
				c="#f7f3ea"
				of="fleece"
			/>
			<G g={puff("santa")} s={0.028} p={[0.134, 0.042, 0]} c="#f7f3ea" of="fleece" />
		</group>
	),
};
/** The ruffle round the bottom of a party hat. */
const collarFrill = () =>
	keep("frill-pet", () =>
		hoop(
			(a) => [Math.sin(a) * (0.077 + 0.006 * Math.sin(a * 14)), 0.005 * Math.cos(a * 14), Math.cos(a) * (0.077 + 0.006 * Math.sin(a * 14))],
			0.008,
			{ n: 70, steps: 100, sides: 5 },
		),
	);

/** What goes on the head rather than round the neck. */
const ON_HEAD = new Set(["petwear-bow", "petwear-partyhat", "petwear-crown", "petwear-santa"]);
/** An accessory on a pet, tipped with its neck. */
function PetWear({ item, on, c }: { item: string; on: Neck; c: string }) {
	const draw = PETWEAR[item];
	if (!draw) return null;
	if (!on.tilt || ON_HEAD.has(item)) return draw(on, c);
	const [x, y, z] = on.neck;
	return (
		<group position={on.neck} rotation={[on.tilt, 0, 0]}>
			<group position={[-x, -y, -z]}>{draw(on, c)}</group>
		</group>
	);
}
export const PETWEAR_3D = new Set(Object.keys(PETWEAR));

/** A pet, two and a half times life size next to Roxy (toy proportions), with its accessory: generated if it has a model. */
export function Pet3D({ item, c1, c2, wear, wearC }: { item: string; c1: string; c2: string; wear?: string; wearC: string }) {
	const pet = PETS_3D[item];
	if (!pet) return null;

	const generated = GENERATED_PETS[item];
	const drawn = (
		<Part>
			<Of value={COAT[item] ?? "fur"}>{pet.draw(c1, c2)}</Of>
			{wear && <PetWear item={wear} on={pet} c={wearC} />}
		</Part>
	);
	return (
		<group scale={1.5}>
			{generated ? (
				<GeneratedPet
					def={generated}
					c1={c1}
					c2={c2}
					{...(wear && {
						wear: (
							<Part>
								<PetWear item={wear} on={{ ...pet, ...(generated.anchors ?? {}) }} c={wearC} />
							</Part>
						),
					})}
					fallback={drawn}
				/>
			) : (
				drawn
			)}
		</group>
	);
}
