import type { Look, Slot } from "@jade/core/roxy";
import { hex } from "@jade/core/roxy";
import { useFrame, useThree } from "@react-three/fiber";
import { createContext, type RefObject, useContext, useEffect, useMemo, useRef } from "react";
import { BufferAttribute, Color, LinearMipmapLinearFilter, SRGBColorSpace, type Texture, Vector3 } from "three";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { CX, EYE_DX, EYE_Y, INK, MOUTH_Y } from "../geometry.ts";
import { useWake } from "../world/pace.tsx";
import { figureTexture } from "../world/texture.ts";
import { type Shade, shaded } from "./part.tsx";
import { EYE, FACE_VIEW, heightAt, type Relief, reliefTexture, sculptFace } from "./relief.ts";
import { bump, smooth as ease, grid, keep, type P3, tube } from "./sculpt.ts";
import { Ball, colours, darker, G, type V3 } from "./shapes.tsx";
import { RoxyMaterial, type SurfaceName, surfaceIndex } from "./surface.ts";

/**
 * 3D Roxy's proportions: a chunky toy about 2.9 units tall (the same height as the world's squares expect), with a
 * big head. Clothes are shells around the same body, so they fit every shape.
 */

export type Shape3 = "slim" | "mid" | "round";
export type Dims3 = {
	shoulder: number;
	waist: number;
	hip: number;
	leg: number;
	legX: number;
	arm: number;
	depth: number;
	/** Clothes that hang straight down past the hips, like a coat, are cut round a body that does too. */
	hang?: boolean;
};

export const DIMS3: Record<Shape3, Dims3> = {
	slim: { shoulder: 0.3, waist: 0.24, hip: 0.27, leg: 0.095, legX: 0.12, arm: 0.075, depth: 0.72 },
	mid: { shoulder: 0.33, waist: 0.29, hip: 0.31, leg: 0.11, legX: 0.135, arm: 0.085, depth: 0.74 },
	round: { shoulder: 0.38, waist: 0.38, hip: 0.39, leg: 0.125, legX: 0.15, arm: 0.095, depth: 0.78 },
};

export const Y = { ankle: 0.13, knee: 0.55, hip: 1.0, waist: 1.28, shoulder: 1.52, neck: 1.66, head: 2.2 } as const;
/** What her body is covered in: skin, or an animal form's fur. */
export const Hide = createContext<SurfaceName>("skin");
export const HEAD_R = 0.6;
/** Where the cheeks are in the SVG face: how far either side of the middle, and how far down. */
const CHEEK_X = 58;
const CHEEK_Y = 218;
/** How big the whole head is drawn, and how far it moves down to sit on the neck. Hair, hats and glasses go with it. */
export const HEAD_SIZE = 0.87;
export const HEAD_DROP = 0.035;

const smooth = (a: number, b: number, t: number) => a + (b - a) * (t * t * (3 - 2 * t));

/** The body's radius at height y (before squashing front to back by `depth`). */
export function radiusAt(d: Dims3, y: number) {
	if (d.hang && y <= Y.hip) return d.hip + 0.14 * (Y.hip - y);
	if (y <= Y.hip) return d.hip * Math.sqrt(Math.max(0, 1 - ((Y.hip - y) / 0.09) ** 2));
	if (y <= Y.waist) return smooth(d.hip, d.waist, (y - Y.hip) / (Y.waist - Y.hip));
	if (y <= Y.shoulder) return smooth(d.waist, d.shoulder, (y - Y.waist) / (Y.shoulder - Y.waist));
	// Round over the shoulders to the neck.
	const t = Math.min(1, (y - Y.shoulder) / (Y.neck - Y.shoulder));
	return 0.11 + (d.shoulder - 0.11) * Math.sqrt(Math.max(0, 1 - t * t));
}

/** A lathe profile for the body between two heights, `extra` further out (clothes sit just outside the skin). */
export function bodyProfile(d: Dims3, y0: number, y1: number, extra = 0, steps = 14): [number, number][] {
	const pts: [number, number][] = [];
	for (let i = 0; i <= steps; i++) {
		const y = y0 + ((y1 - y0) * i) / steps;
		pts.push([Math.max(0.01, radiusAt(d, y) + extra), y]);
	}
	return pts;
}

/** A point on the body, `a` round from the front (towards her left) at height `y`, `extra` out from the skin. */
export const onBody =
	(d: Dims3, extra: number | ((a: number, y: number) => number) = 0) =>
	(a: number, y: number): P3 => {
		const r = Math.max(0.01, radiusAt(d, y) + (typeof extra === "number" ? extra : extra(a, y)));
		return [Math.sin(a) * r, y, Math.cos(a) * r * d.depth];
	};
export const dimsKey = (d: Dims3) => `${d.shoulder}${d.waist}${d.hip}${d.hang ? "h" : ""}`;

/** The torso in skin, with collarbones and a neck that runs up into the head. */
export function Torso({ d, skin }: { d: Dims3; skin: string }) {
	const torso = keep(`torso${dimsKey(d)}`, () => {
		const at = onBody(d, (a, y) => 0.008 * bump(y, 1.575, 0.02) * bump(Math.abs(Math.sin(a)), 0.55, 0.35) * Math.max(0, Math.cos(a)));
		return grid(24, 12, (u, v) => at(u * Math.PI * 2, Y.hip - 0.088 + v * (Y.neck - Y.hip + 0.088)), { closed: true });
	});
	const neck = keep("neck", () =>
		grid(
			14,
			3,
			(u, v) => {
				const a = u * Math.PI * 2;
				const r = 0.108 + 0.035 * (1 - v) ** 3 + 0.02 * v ** 3;
				return [Math.sin(a) * r, Y.neck - 0.05 + v * 0.2, Math.cos(a) * r * 0.86];
			},
			{ closed: true },
		),
	);
	const hide = useContext(Hide);
	return (
		<>
			<G g={torso} c={skin} of={hide} />
			<G g={neck} c={skin} of={hide} />
		</>
	);
}

// ── Arms, legs and hands ──

export const ARM_LEN = 0.52;
/** Arms hang with a little bend at the elbow: how far forward they are, this far down. Sleeves and hands follow it. */
export const armBend = (y: number) => 0.055 * ease(-0.2, -ARM_LEN, y);

/** An arm or a leg hanging from its joint, a little fuller above the elbow or knee and at the calf. */
export function Limb({ r, len, c, arm }: { r: number; len: number; c: string; arm?: boolean }) {
	const g = keep(`limb${r}${len}${!!arm}`, () =>
		grid(
			14,
			12,
			(u, v) => {
				const a = u * Math.PI * 2;
				// A leg runs straight on into the foot; an arm is round at the wrist, inside the hand.
				const y = (arm ? -len : -len - 0.045) * (1 - v);
				const near = Math.min(r, arm ? len * v : r, len * (1 - v));
				const end = Math.sqrt(Math.max(0, 1 - ((r - near) / r) ** 2));
				const shape = Math.min(1, (arm ? 0.9 : 0.93) + (arm ? 0.1 : 0.07) * v - 0.07 * Math.cos(v * Math.PI * 4) * (1 - v * 0.6));
				const k = r * end * shape;
				return [Math.sin(a) * k, y, Math.cos(a) * k + (arm ? armBend(y) : 0)];
			},
			{ closed: true },
		),
	);
	return <G g={g} c={c} of={useContext(Hide)} />;
}

/** A toy's hand: a soft palm, four chubby fingers curling in, and a thumb. `side` is which arm it's on. */
export function Hand({ r, side, skin }: { r: number; side: number; skin: string }) {
	const finger = (i: number) =>
		keep(`finger${r}${i}`, () => {
			const len = r * [1.2, 1.4, 1.3, 1.05][i]!;
			return tube(
				[
					[0, r * 0.2, 0],
					[0, -len * 0.45, 0],
					[-r * 0.12, -len * 0.8, 0],
					[-r * 0.32, -len, 0],
				],
				{
					r: (t) => r * 0.27 * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2)) * (1 - 0.1 * bump(t, 0.5, 0.12)),
					sides: 7,
					steps: 8,
				},
			);
		});
	const palm = keep(`palm${r}`, () =>
		grid(
			12,
			8,
			(u, v) => {
				const a = u * Math.PI * 2;
				const b = (v - 0.5) * Math.PI;
				// Flatter on the inside, wide across the knuckles.
				const wide = r * (0.94 + 0.16 * bump(v, 0.3, 0.2));
				return [Math.sin(a) * Math.cos(b) * r * 0.62, Math.sin(b) * r * 1.05, Math.cos(a) * Math.cos(b) * wide];
			},
			{ closed: true },
		),
	);
	const thumb = keep(`thumb${r}`, () =>
		tube(
			[
				[0, r * 0.45, r * 0.5],
				[-r * 0.1, r * 0.1, r * 1.05],
				[-r * 0.22, -r * 0.42, r * 1.2],
				[-r * 0.3, -r * 0.72, r * 1.1],
			],
			{ r: (t) => r * 0.29 * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.7) / 0.3) ** 2)), sides: 7, steps: 8 },
		),
	);
	const hide = useContext(Hide);
	return (
		<group position={[0, -ARM_LEN - r * 0.45, armBend(-ARM_LEN)]} rotation={[-0.12, side * 0.62, 0]} scale={[side, 1, 1]}>
			<G g={palm} c={skin} of={hide} />
			{[0, 1, 2, 3].map((i) => (
				<G key={i} g={finger(i)} c={skin} of={hide} p={[0, -r * 0.62, (1.5 - i) * r * 0.49]} r={[(1.5 - i) * -0.07, 0, 0]} />
			))}
			<G g={thumb} c={skin} of={hide} />
		</group>
	);
}

// ── The head ──

/** Face shapes are small changes to the head's proportions, and to how the cheeks come down to the chin. */
export const HEAD_SCALE: Record<string, V3> = {
	"face-oval": [0.97, 1.05, 0.95],
	"face-round": [1.04, 0.99, 1],
	"face-heart": [1, 1.03, 0.95],
	"face-square": [1.03, 0.98, 0.98],
};
/** How much narrower the jaw is than a ball's, how far the chin comes forward, and how full the cheeks are. */
const JAW: Record<string, [number, number, number]> = {
	"face-oval": [0.07, 0.02, 0.03],
	"face-round": [-0.02, 0.01, 0.042],
	"face-heart": [0.2, 0.05, 0.03],
	"face-square": [-0.04, 0.035, 0.022],
};
export type FaceShape = keyof typeof HEAD_SCALE | undefined;

const near = (x: number, y: number, z: number, at: P3, w: number) => {
	const c = Math.max(-1, Math.min(1, x * at[0] + y * at[1] + z * at[2]));
	return Math.exp(-((Math.acos(c) / w) ** 2));
};
const unit = (p: P3): P3 => {
	const l = Math.hypot(...p);
	return [p[0] / l, p[1] / l, p[2] / l];
};
const CHEEK = [-1, 1].map((s) => unit([s * 0.6, -0.36, 0.72]));
const CHIN = unit([0, -0.8, 0.6]);

/** A point on her head in a direction, `out` further than the skin: cheeks, jaw and chin are here, features are relief. */
export function onHead(face: string | undefined, theta: number, phi: number, out = 0): P3 {
	const x = -Math.cos(phi) * Math.sin(theta);
	const y = Math.cos(theta);
	const z = Math.sin(phi) * Math.sin(theta);
	const [sx, sy, sz] = HEAD_SCALE[face ?? ""] ?? [1, 1, 1];
	const [jaw, chin, cheek] = JAW[face ?? ""] ?? [0, 0, 0];
	const r =
		HEAD_R +
		out +
		cheek * (near(x, y, z, CHEEK[0]!, 0.36) + near(x, y, z, CHEEK[1]!, 0.36)) +
		chin * near(x, y, z, CHIN, 0.34) -
		0.01 * near(x, y, z, [0, 0.12, 0.99], 0.4);
	const narrow = 1 - jaw * ease(-0.2, -0.92, y);
	// The jaw sits forward of the skull, so from the side there's a nape rather than a ball.
	const back = face ? 0.13 * ease(-0.1, -0.9, y) * (z < 0 ? 1 : 0.25) * HEAD_R : 0;
	return [x * r * sx * narrow, y * r * sy, z * r * sz + back];
}

const TAU = Math.PI * 2;
export function Head({ face, skin }: { face: string | undefined; skin: string }) {
	const g = keep(`head${face}`, () => grid(36, 24, (u, v) => onHead(face, Math.PI * (1 - v), Math.PI / 2 + u * TAU), { closed: true }));
	const helix = keep("helix", () =>
		tube(
			[
				[0.012, 0.028, 0.052],
				[0.03, 0.082, 0.03],
				[0.044, 0.092, -0.018],
				[0.05, 0.05, -0.058],
				[0.044, -0.012, -0.058],
				[0.03, -0.064, -0.03],
				[0.014, -0.082, 0.012],
				[0.004, -0.06, 0.036],
			],
			{ r: (t) => 0.021 + 0.006 * bump(t, 0.9, 0.12), sides: 8, steps: 20 },
		),
	);
	return (
		<>
			<G g={g} c={skin} of="skin" />
			{[-1, 1].map((s) => (
				<group key={s} position={[s * HEAD_R * 0.955, -0.05, -0.01]} rotation={[0, s * 0.28, 0]} scale={[s, 1.12, 1.12]}>
					<G g={helix} c={skin} of="skin" />
					<Ball r={0.075} c={darker(skin, 0.16)} of="skin" p={[0.004, 0.005, -0.006]} s={[0.42, 1, 0.78]} />
					<Ball r={0.026} c={skin} of="skin" p={[0.022, -0.012, 0.034]} s={[0.8, 1.2, 0.8]} />
				</group>
			))}
		</>
	);
}

// ── The face ──

/** Slots drawn on the face, from the studio's own art. */
const FACE_SLOTS: Slot[] = ["eyes", "brows", "nose", "mouth", "marks", "blush", "eyeshadow", "lips", "facepaint"];
/** The patch of the head's sphere the SVG face (`FACE_VIEW`) is wrapped onto. */
export const FACE_PATCH = { phiLength: 1.6, thetaStart: 1.02, thetaLength: 1.32 };

/** Where a point of the SVG face lands on the head (for glasses and earrings), relative to the head's centre. */
export function onFace(svgX: number, svgY: number, out = 0): V3 {
	const u = (svgX - FACE_VIEW.x) / FACE_VIEW.w;
	const v = (svgY - FACE_VIEW.y) / FACE_VIEW.h;
	const phi = Math.PI / 2 - FACE_PATCH.phiLength / 2 + u * FACE_PATCH.phiLength;
	const theta = FACE_PATCH.thetaStart + v * FACE_PATCH.thetaLength;
	const r = HEAD_R + out;
	return [-r * Math.cos(phi) * Math.sin(theta), r * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta)];
}

/** A little warmth in the cheeks, in the skin's own hue, so the face has form under the studio's flat art. */
function warmth(skin: string) {
	const c = new Color(skin).lerp(new Color("#d0452f"), 0.22);
	const { r, g: gr, b } = c.getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
	const rgb = `${Math.round(r * 255)}, ${Math.round(gr * 255)}, ${Math.round(b * 255)}`;
	return (ctx: CanvasRenderingContext2D) => {
		// Under everything already drawn.
		ctx.globalCompositeOperation = "destination-over";
		for (const s of [-1, 1]) {
			const x = CX + s * 60;
			const g = ctx.createRadialGradient(x, 222, 0, x, 222, 30);
			g.addColorStop(0, `rgba(${rgb}, 0.55)`);
			g.addColorStop(1, `rgba(${rgb}, 0)`);
			ctx.fillStyle = g;
			ctx.fillRect(x - 30, 192, 60, 60);
		}
		ctx.globalCompositeOperation = "source-over";
	};
}

/** Eyes that are already shut (happy arcs) don't blink. */
const NO_BLINK = new Set(["eyes-happy"]);

/** Closed eyes for a blink: a soft downward curve with a lash at the outer corner, where the open eyes were. */
function closedEyes(ctx: CanvasRenderingContext2D) {
	ctx.strokeStyle = INK;
	ctx.lineWidth = 3.5;
	ctx.lineCap = "round";
	for (const s of [-1, 1]) {
		const x = CX + s * EYE_DX;
		ctx.beginPath();
		ctx.moveTo(x - 15, EYE_Y + 1);
		ctx.quadraticCurveTo(x, EYE_Y + 11, x + 15, EYE_Y + 1);
		ctx.moveTo(x + s * 14, EYE_Y + 2);
		ctx.lineTo(x + s * 19, EYE_Y - 2);
		ctx.stroke();
	}
}

/** A big open mouth, far bolder than the studio's, so it reads from across the room; its lip shows on every skin. */
function openMouth(ctx: CanvasRenderingContext2D, kind: Mouth, skin: string) {
	ctx.save();
	// Seen from above, a mouth at its own size would be lost under the nose.
	ctx.translate(CX, MOUTH_Y);
	ctx.scale(1.35, 1.35);
	ctx.translate(-CX, -MOUTH_Y - 3);
	const y = MOUTH_Y + 2;
	const shape = new Path2D();
	if (kind === "oh") shape.ellipse(CX, y + 5, 12, 15, 0, 0, Math.PI * 2);
	else if (kind === "nibble") shape.ellipse(CX, y + 2, 10, 7, 0, 0, Math.PI * 2);
	else {
		const [w, h] = kind === "wide" ? [23, 34] : [21, 23];
		shape.moveTo(CX - w, y - 7);
		shape.quadraticCurveTo(CX, y - 2, CX + w, y - 7);
		shape.bezierCurveTo(CX + w, y + h * 0.75, CX - w, y + h * 0.75, CX - w, y - 7);
	}
	ctx.lineJoin = "round";
	ctx.lineWidth = 6;
	ctx.strokeStyle = `#${new Color(skin).lerp(new Color("#ff8f98"), 0.6).getHexString()}`;
	ctx.stroke(shape);
	ctx.fillStyle = "#5b1830";
	ctx.fill(shape);
	ctx.save();
	ctx.clip(shape);
	ctx.fillStyle = "#ff8296";
	ctx.beginPath();
	ctx.ellipse(CX, y + (kind === "wide" ? 21 : kind === "smile" ? 14 : kind === "oh" ? 19 : 9), 13, 9, 0, 0, Math.PI * 2);
	ctx.fill();
	if (kind === "wide" || kind === "smile") {
		ctx.fillStyle = "#ffffff";
		ctx.fillRect(CX - 16, y - 9, 32, 8);
	}
	ctx.restore();
	ctx.restore();
}

/** Blushes that are powder: how wide, how tall and how strong. The rest are drawn (hearts, stripes). */
const SOFT_BLUSH: Record<string, [number, number, number]> = { "blush-round": [24, 17, 0.5], "blush-soft": [31, 20, 0.42] };

/** A soft oval of colour, fading to nothing. */
function haze(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, colour: string, alpha: number) {
	const { r, g, b } = new Color(colour).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
	const rgb = [r, g, b].map((v) => Math.round(v * 255)).join(", ");
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(1, ry / rx);
	const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
	for (const [at, k] of [
		[0, 1],
		[0.4, 0.78],
		[0.7, 0.3],
		[1, 0],
	] as const)
		fade.addColorStop(at, `rgba(${rgb}, ${alpha * k})`);
	ctx.fillStyle = fade;
	ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
	ctx.restore();
}
const powder = (ctx: CanvasRenderingContext2D, c: string, [rx, ry, k]: [number, number, number]) => {
	for (const s of [-1, 1]) haze(ctx, CX + s * CHEEK_X, CHEEK_Y, rx, ry, c, k);
};

/** The lid's shadow across the top of each eye. */
function lidShade(ctx: CanvasRenderingContext2D, item: string) {
	const eye = EYE[item];
	if (!eye) return;
	for (const s of [-1, 1]) {
		const x = CX + s * EYE_DX;
		ctx.save();
		ctx.beginPath();
		ctx.ellipse(x, EYE_Y, eye.rx, eye.ry, 0, 0, Math.PI * 2);
		ctx.clip();
		const g = ctx.createLinearGradient(0, EYE_Y - eye.ry, 0, EYE_Y - eye.ry * 0.1);
		g.addColorStop(0, "rgba(58, 36, 44, 0.32)");
		g.addColorStop(1, "rgba(58, 36, 44, 0)");
		ctx.fillStyle = g;
		ctx.fillRect(x - eye.rx, EYE_Y - eye.ry, eye.rx * 2, eye.ry);
		ctx.restore();
	}
}

/** Bare lips: a little rosier and deeper than the skin round them, under the smile's own line. */
function lipTint(ctx: CanvasRenderingContext2D, skin: string) {
	const c = `#${new Color(skin).lerp(new Color("#b8434a"), 0.42).getHexString()}`;
	ctx.globalCompositeOperation = "destination-over";
	haze(ctx, CX, MOUTH_Y + 6, 21, 8, c, 0.75);
	ctx.globalCompositeOperation = "source-over";
}

/** Noses that are modelled, so their drawing would only stain them. */
const MODELLED = new Set(["nose-button"]);

/** What stands under the head and keeps the light off it. */
export const HEAD_SHADE: Shade[] = [{ p: [0, Y.shoulder - Y.head - 0.1, 0], r: 0.3, k: 0.55 }];

/** The front of the head, in relief, ready for the face's own material. */
function facePatch(face: string | undefined, relief: Relief) {
	const nu = 44;
	const nv = 36;
	const at = (u: number, v: number, out: number) =>
		onHead(face, FACE_PATCH.thetaStart + (1 - v) * FACE_PATCH.thetaLength, Math.PI / 2 + (u - 0.5) * FACE_PATCH.phiLength, out);
	const g = grid(nu, nv, (u, v) => at(u, v, (face ? 0.0025 : 0.014) + Math.max(0, heightAt(relief, u, v))));
	// Lit as the smooth head, right up to its edges, so no join shows: the relief is in its texture, finer than the mesh.
	const n = g.attributes.position!.count;
	const uv = g.attributes.uv!;
	const normals = new Float32Array(n * 3);
	const [e1, e2] = [new Vector3(), new Vector3()];
	for (let i = 0; i < n; i++) {
		const [u, v, e] = [uv.getX(i), uv.getY(i), 0.01];
		e1.set(...at(u + e, v, 0)).sub(e2.set(...at(u - e, v, 0)));
		const up = new Vector3(...at(u, v + e, 0)).sub(e2.set(...at(u, v - e, 0)));
		e1.cross(up)
			.normalize()
			.toArray(normals, i * 3);
	}
	g.setAttribute("normal", new BufferAttribute(normals, 3));
	g.setAttribute("color", new BufferAttribute(new Float32Array(n * 3).fill(1), 3));
	const surf = new Float32Array(n * 2);
	for (let i = 0; i < n; i++) {
		surf[i * 2] = surfaceIndex("skin");
		surf[i * 2 + 1] = shaded(g.attributes.position!.array, normals, i * 3, HEAD_SHADE);
	}
	g.setAttribute("surf", new BufferAttribute(surf, 2));
	g.setAttribute("weave", new BufferAttribute(new Float32Array(n * 2), 2));
	return g;
}

/** What someone's face is doing for a moment, over the one they were given. */
export type Mood = "own" | "surprised" | "yum" | "happy" | "sleep";
type Mouth = "oh" | "wide" | "smile" | "nibble";
const MOOD_MOUTH: Partial<Record<Mood, Mouth>> = { surprised: "oh", yum: "wide", happy: "smile" };
const CHEWING_MS = 1500;
type Mask = { texture: Texture; relief: Texture; open: boolean; ready: boolean };

/**
 * The eyes, brows, mouth and makeup, wrapped in relief onto the front of the head. Every few seconds, a blink; and with
 * `act`, a face that answers what's happening. Each other face is painted the first time it's needed.
 */
export function Face({ look, act }: { look: Look; act?: RefObject<{ mood: Mood; bite: number }> }) {
	const key = JSON.stringify([
		look.slots.eyes,
		look.slots.brows,
		look.slots.nose,
		look.slots.mouth,
		look.slots.marks,
		look.slots.blush,
		look.slots.eyeshadow,
		look.slots.lips,
		look.slots.facepaint,
		look.slots.form,
		look.slots.face,
		look.skin,
		look.slots.hair?.c1,
	]);
	const reduced = useMemo(() => prefersReducedMotion(), []);
	const blinks = !reduced && !!look.slots.eyes && !NO_BLINK.has(look.slots.eyes.item);
	const invalidate = useThree((s) => s.invalidate);
	// An animal's face is its own fur, with the eyes and paint laid over it and no blush.
	const animal = !!look.slots.form;
	// Everything the face is drawn from is in `key`.
	const made = useMemo(() => {
		const skin = hex("skin", look.skin);
		const cheeks = animal ? null : warmth(skin);
		const soft = SOFT_BLUSH[look.slots.blush?.item ?? ""];
		const only = FACE_SLOTS.filter((s) => (s !== "nose" || !MODELLED.has(look.slots.nose?.item ?? "")) && !(s === "blush" && soft));
		const flush = colours(look, "blush").c1;
		// Laid over the art: a shadow under each upper lid, and powder that fades out.
		const over = (ctx: CanvasRenderingContext2D, eyes: boolean, agape = false) => {
			if (soft) powder(ctx, flush, soft);
			if (eyes && look.slots.eyes) lidShade(ctx, look.slots.eyes.item);
			cheeks?.(ctx);
			if (!animal && !agape && !look.slots.lips) lipTint(ctx, skin);
		};
		const fill = animal ? {} : { fill: skin };
		const paint = (who: Look, shut: boolean, mouth?: Mouth) => {
			const t = figureTexture(who, FACE_VIEW, {
				only: only.filter((s) => !(shut && s === "eyes") && !(mouth && (s === "mouth" || s === "lips"))),
				...fill,
				after: (ctx) => {
					if (shut) closedEyes(ctx);
					over(ctx, !shut, !!mouth);
					if (mouth) openMouth(ctx, mouth, skin);
				},
			});
			t.texture.generateMipmaps = true;
			t.texture.minFilter = LinearMipmapLinearFilter;
			t.texture.anisotropy = 4;
			return t;
		};
		const open = paint(look, false);
		const shut = blinks ? paint(look, true) : null;
		const sculpted = sculptFace(look, animal);
		const relief = reliefTexture(look, animal, sculpted, invalidate);
		const material = new RoxyMaterial({ map: open.texture, relief: true, see: animal });
		if (animal) material.depthWrite = false;
		material.setFace(relief, true);
		const geometry = facePatch(animal ? undefined : look.slots.face?.item, sculpted);
		const masks = new Map<Mouth | "shut", Mask>();
		// With their own mouth gone, its bumps go too.
		const { mouth: _mouth, lips: _lips, ...bare } = look.slots;
		const plain = { ...look, slots: bare };
		let smooth: Texture | null = null;
		/** Another face for them: a different mouth, or their own with the eyes shut. */
		const mask = (kind: Mouth | "shut"): Mask => {
			const had = masks.get(kind);
			if (had) return had;
			const shutEyes = kind === "shut";
			const art = shutEyes ? paint(look, true) : paint(plain, false, kind);
			if (!shutEyes) smooth ??= reliefTexture(plain, animal, sculpted, invalidate);
			const m: Mask = { texture: art.texture, relief: shutEyes ? relief : smooth!, open: !shutEyes, ready: false };
			void art.ready.then(() => {
				m.ready = true;
				invalidate();
			});
			masks.set(kind, m);
			return m;
		};
		return { open, shut, relief, material, geometry, mask, masks };
	}, [key, blinks]);
	useEffect(
		() => () => {
			made.open.texture.dispose();
			made.shut?.texture.dispose();
			for (const m of made.masks.values()) {
				m.texture.dispose();
				if (m.relief !== made.relief) m.relief.dispose();
			}
			made.relief.dispose();
			made.material.dispose();
			made.geometry.dispose();
		},
		[made],
	);
	const next = useRef(2 + Math.random() * 3);
	const wake = useWake();
	useFrame(({ clock }) => {
		const { shut, open, material, relief } = made;
		const t = clock.elapsedTime;
		const show = (map: Texture, bumps: Texture, eyes: boolean) => {
			if (material.map === map) return;
			material.map = map;
			material.setFace(bumps, eyes);
		};
		const doing = act?.current;
		if (doing) {
			const since = performance.now() - doing.bite;
			const chewing = !reduced && doing.bite > 0 && since < CHEWING_MS;
			if (chewing) wake();
			// Chewing: open, shut, open, shut.
			const mouth = chewing ? (Math.floor(since / 170) % 2 ? undefined : "nibble") : MOOD_MOUTH[doing.mood];
			// A muzzle hides an animal's mouth, so its eyes do the smiling.
			const kind = doing.mood === "sleep" || (animal && mouth && mouth !== "oh") ? "shut" : animal ? undefined : mouth;
			if (kind) {
				const m = made.mask(kind);
				if (m.ready) return show(m.texture, m.relief, m.open);
			}
		}
		if (!shut) return show(open.texture, relief, true);
		// A blink is about a tenth of a second; now and then two in a row.
		if (t > next.current + 0.12) next.current = t + (Math.random() < 0.2 ? 0.25 : 2.5 + Math.random() * 3.5);
		const closed = t >= next.current && t < next.current + 0.12;
		if (closed || t > next.current - 0.1) wake();
		show(closed ? shut.texture : open.texture, relief, !closed);
	});
	return <mesh geometry={made.geometry} material={made.material} receiveShadow userData={NO_CAST} />;
}
const NO_CAST = { noCast: true };
