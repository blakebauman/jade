import { hex, ITEM, type Look, type Slot } from "@jade/core/roxy";
import { createContext, type ReactNode, use } from "react";
import {
	type BufferGeometry,
	CanvasTexture,
	Color,
	DoubleSide,
	LatheGeometry,
	LinearMipmapLinearFilter,
	RepeatWrapping,
	Shape,
	SRGBColorSpace,
	type Texture,
	Vector2,
} from "three";
import { StuffMat } from "./part.tsx";
import { forgetPrint, type SurfaceName } from "./surface.ts";

/**
 * Building blocks for 3D Roxy: a note of what each shape is made of (`Mat`), fabric patterns drawn in code, and a few
 * soft shapes. The modelled pieces (`G`) come from `sculpt.ts`. Everything is made here, so there are no model files.
 */

/** What everything inside is made of, unless it says: `<Of value="metal">` round a crown. */
export const Of = createContext<SurfaceName | undefined>(undefined);

export type V3 = [number, number, number];

/** The colours a worn item was given, as hex (c1, c2), falling back to grey. */
export function colours(look: Look, slot: Slot): { c1: string; c2: string } {
	const worn = look.slots[slot];
	const item = worn && ITEM.get(worn.item);
	const [p1, p2] = item?.colors ?? [];
	return { c1: p1 ? hex(p1, worn?.c1) : "#9aa3ad", c2: p2 ? hex(p2, worn?.c2) : "#f7f3ea" };
}

export const darker = (c: string, amount = 0.25) => `#${new Color(c).multiplyScalar(1 - amount).getHexString()}`;
export const lighter = (c: string, amount = 0.35) => `#${new Color(c).lerp(new Color("#ffffff"), amount).getHexString()}`;

/** What a shape is: its colour, what it's made of (`SURFACES`) and any print. Only inside a `Part`, which bakes it. */
export function Mat({ c, of, map, side }: { c: string; of?: SurfaceName; map?: Texture | null; side?: "double" }) {
	const around = use(Of);
	return <StuffMat color={c} of={of ?? around ?? "cotton"} {...(map && { map })} {...(side && { side: DoubleSide })} />;
}

/** A modelled piece from `sculpt.ts`. */
export function G({ g, p, r, s, ...mat }: { g: BufferGeometry; p?: V3; r?: V3; s?: V3 | number } & Parameters<typeof Mat>[0]) {
	return (
		<mesh geometry={g} {...(p && { position: p })} {...(r && { rotation: r })} {...(s !== undefined && { scale: s })}>
			<Mat {...mat} />
		</mesh>
	);
}

// ── Fabric patterns ──

export type Pattern =
	| "plain"
	| "stripes"
	| "dots"
	| "zigzag"
	| "check"
	| "kente"
	| "sequin"
	| "hearts"
	| "stars"
	| "splash"
	| "flowers"
	| "bands"
	| "pleats"
	| "ribs";

const patterns = new Map<string, CanvasTexture>();
/** Prints kept at once: more than a full town place wears. The one used longest ago makes room for the next. */
const MOST = 24;
/** A small repeating fabric texture in the item's colours. Cached, since many figures share them. */
export function fabric(pattern: Pattern, c1: string, c2: string, repeat: [number, number] = [6, 3]): CanvasTexture | null {
	if (pattern === "plain") return null;
	const key = `${pattern}|${c1}|${c2}|${repeat}`;
	const hit = patterns.get(key);
	if (hit) {
		patterns.delete(key);
		patterns.set(key, hit);
		return hit;
	}
	const canvas = document.createElement("canvas");
	canvas.width = 64;
	canvas.height = 64;
	const ctx = canvas.getContext("2d")!;
	ctx.fillStyle = c1;
	ctx.fillRect(0, 0, 64, 64);
	ctx.fillStyle = c2;
	ctx.strokeStyle = c2;
	const shape = (draw: () => void) => {
		ctx.beginPath();
		draw();
		ctx.closePath();
		ctx.fill();
	};
	switch (pattern) {
		case "stripes":
			ctx.fillRect(0, 0, 64, 22);
			break;
		case "bands":
			ctx.fillRect(0, 32, 64, 32);
			break;
		case "pleats":
			ctx.fillStyle = darker(c1, 0.18);
			for (let x = 0; x < 64; x += 16) ctx.fillRect(x, 0, 3, 64);
			break;
		case "ribs":
			ctx.fillStyle = darker(c1, 0.15);
			for (let y = 0; y < 64; y += 16) ctx.fillRect(0, y, 64, 3);
			break;
		case "dots":
			shape(() => ctx.arc(16, 16, 8, 0, Math.PI * 2));
			shape(() => ctx.arc(48, 48, 8, 0, Math.PI * 2));
			break;
		case "sequin":
			ctx.fillStyle = lighter(c1, 0.5);
			for (let y = 4; y < 64; y += 10) for (let x = (y / 10) % 2 ? 4 : 9; x < 64; x += 10) shape(() => ctx.arc(x, y, 3, 0, Math.PI * 2));
			break;
		case "zigzag":
			ctx.lineWidth = 7;
			ctx.beginPath();
			ctx.moveTo(0, 40);
			for (let x = 0; x <= 64; x += 16) ctx.lineTo(x + 8, x % 32 ? 40 : 24);
			ctx.stroke();
			break;
		case "check":
			ctx.globalAlpha = 0.65;
			ctx.fillRect(0, 0, 64, 14);
			ctx.fillRect(0, 32, 64, 14);
			ctx.fillRect(0, 0, 14, 64);
			ctx.fillRect(32, 0, 14, 64);
			break;
		case "kente":
			for (let y = 0; y < 4; y++)
				for (let x = 0; x < 4; x++) {
					ctx.fillStyle = ["#2f9e6b", "#b3263f", "#2b2b33", "#e0a526"][(x + y) % 4]!;
					ctx.fillRect(x * 16, y * 16, 16, 9);
				}
			break;
		case "hearts":
			for (const [x, y] of [
				[16, 18],
				[48, 50],
			])
				shape(() => {
					ctx.moveTo(x!, y! + 9);
					ctx.bezierCurveTo(x! - 13, y!, x! - 8, y! - 10, x!, y! - 3);
					ctx.bezierCurveTo(x! + 8, y! - 10, x! + 13, y!, x!, y! + 9);
				});
			break;
		case "stars":
			for (const [x, y] of [
				[16, 16],
				[48, 48],
			])
				shape(() => {
					for (let i = 0; i < 10; i++) {
						const a = (Math.PI / 5) * i - Math.PI / 2;
						const r = i % 2 ? 4 : 10;
						ctx.lineTo(x! + Math.cos(a) * r, y! + Math.sin(a) * r);
					}
				});
			break;
		case "splash":
			for (const [x, y, c] of [
				[14, 14, "#e85d75"],
				[46, 20, "#f2c94c"],
				[24, 46, "#5fc9a3"],
				[52, 52, "#a873d9"],
			] as const) {
				ctx.fillStyle = c;
				shape(() => ctx.arc(x, y, 9, 0, Math.PI * 2));
			}
			break;
		case "flowers":
			for (const [x, y] of [
				[16, 16],
				[48, 46],
			]) {
				ctx.fillStyle = c2;
				for (let i = 0; i < 5; i++) {
					const a = (i / 5) * Math.PI * 2;
					shape(() => ctx.arc(x! + Math.cos(a) * 5, y! + Math.sin(a) * 5, 4, 0, Math.PI * 2));
				}
				ctx.fillStyle = "#f2c94c";
				shape(() => ctx.arc(x!, y!, 3, 0, Math.PI * 2));
			}
			break;
	}
	const t = new CanvasTexture(canvas);
	t.colorSpace = SRGBColorSpace;
	t.wrapS = RepeatWrapping;
	t.wrapT = RepeatWrapping;
	t.minFilter = LinearMipmapLinearFilter;
	t.anisotropy = 4;
	t.repeat.set(...repeat);
	patterns.set(key, t);
	if (patterns.size > MOST) {
		const [oldest, gone] = patterns.entries().next().value!;
		patterns.delete(oldest);
		// If it's still worn somewhere it's simply sent to the graphics chip again.
		gone.dispose();
		forgetPrint(gone);
	}
	return t;
}

// ── Shapes ──

const lathes = new Map<string, LatheGeometry>();
/**
 * A body-shaped shell turned around the y axis from a (radius, height) profile. `open` leaves a gap at the front
 * (an open jacket); `back` keeps only the back half (a cape).
 */
export function lathe(profile: [number, number][], opts: { open?: number; back?: boolean; seg?: number } = {}) {
	const key = `${profile.map((p) => p.map((n) => n.toFixed(3)).join(",")).join(";")}|${opts.open ?? 0}|${opts.back ?? false}|${opts.seg ?? 40}`;
	let g = lathes.get(key);
	if (!g) {
		const points = profile.map(([r, y]) => new Vector2(r, y));
		g = opts.back
			? new LatheGeometry(points, 24, Math.PI / 2, Math.PI)
			: new LatheGeometry(points, opts.seg ?? 40, opts.open ?? 0, Math.PI * 2 - 2 * (opts.open ?? 0));
		lathes.set(key, g);
	}
	return g;
}

/** A mesh made of something. */
export function M({
	children,
	p,
	r,
	s,
	c,
	map,
	side,
	of,
	onClick,
}: {
	children: ReactNode;
	p?: V3;
	r?: V3;
	s?: V3 | number;
	c: string;
	map?: Texture | null;
	side?: "double";
	of?: SurfaceName;
	onClick?: () => void;
}) {
	return (
		<mesh position={p} rotation={r} scale={s} onClick={onClick}>
			{children}
			<Mat c={c} {...(map !== undefined && { map })} {...(side && { side })} {...(of && { of })} />
		</mesh>
	);
}

/** A capsule hanging down from its top end (limbs, sleeves, strands of hair). */
export function Hang({
	r,
	len,
	c,
	p,
	rot,
	map,
	of,
}: {
	r: number;
	len: number;
	c: string;
	p?: V3;
	rot?: V3;
	map?: Texture | null;
	of?: SurfaceName;
}) {
	return (
		<group position={p} rotation={rot}>
			<M p={[0, -len / 2, 0]} c={c} {...(map !== undefined && { map })} {...(of && { of })}>
				<capsuleGeometry args={[r, Math.max(0.001, len - 2 * r), r < 0.05 ? 3 : 6, r < 0.05 ? 8 : 14]} />
			</M>
		</group>
	);
}

export function Ball({ r, p, c, s, of }: { r: number; p?: V3; c: string; s?: V3; of?: SurfaceName }) {
	return (
		<mesh position={p} scale={s}>
			{/* Small balls (curls, beads, buttons) need far fewer sides; the shading stays smooth. */}
			<sphereGeometry args={r < 0.06 ? [r, 12, 8] : r < 0.15 ? [r, 16, 11] : [r, 22, 16]} />
			<Mat c={c} {...(of && { of })} />
		</mesh>
	);
}

export function Cone({
	r,
	h,
	p,
	c,
	of,
	rot,
	r2 = 0,
	seg = 18,
}: {
	r: number;
	h: number;
	p?: V3;
	c: string;
	of?: SurfaceName;
	rot?: V3;
	r2?: number;
	seg?: number;
}) {
	return (
		<mesh position={p} rotation={rot}>
			<cylinderGeometry args={[r2, r, h, seg]} />
			<Mat c={c} {...(of && { of })} />
		</mesh>
	);
}

export function Ring({
	r,
	tube,
	p,
	c,
	of,
	rot,
	arc = Math.PI * 2,
	seg = 28,
}: {
	r: number;
	tube: number;
	p?: V3;
	c: string;
	of?: SurfaceName;
	rot?: V3;
	arc?: number;
	seg?: number;
}) {
	return (
		<mesh position={p} rotation={rot}>
			<torusGeometry args={[r, tube, tube < 0.03 ? 6 : 10, seg, arc]} />
			<Mat c={c} {...(of && { of })} />
		</mesh>
	);
}

/** Flat shapes for motifs on clothes and frames: a heart and a star, extruded a little. */
export function heartShape(s: number) {
	const sh = new Shape();
	sh.moveTo(0, -s * 0.9);
	sh.bezierCurveTo(-s * 1.4, 0, -s * 0.9, s * 1.1, 0, s * 0.35);
	sh.bezierCurveTo(s * 0.9, s * 1.1, s * 1.4, 0, 0, -s * 0.9);
	return sh;
}
export function starShape(r: number, points = 5, inner = 0.45) {
	const sh = new Shape();
	for (let i = 0; i < points * 2; i++) {
		const a = (Math.PI / points) * i + Math.PI / 2;
		const rr = i % 2 ? r * inner : r;
		const x = Math.cos(a) * rr;
		const y = Math.sin(a) * rr;
		if (i === 0) sh.moveTo(x, y);
		else sh.lineTo(x, y);
	}
	sh.closePath();
	return sh;
}
export function Flat({
	shape,
	c,
	of,
	p,
	rot,
	depth = 0.02,
}: {
	shape: Shape;
	c: string;
	of?: SurfaceName;
	p?: V3;
	rot?: V3;
	depth?: number;
}) {
	return (
		<mesh position={p} rotation={rot}>
			<extrudeGeometry args={[shape, { depth, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 10 }]} />
			<Mat c={c} {...(of && { of })} />
		</mesh>
	);
}
