import type { Look } from "@jade/core/roxy";
import { type CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat } from "three";
import { CX, EYE_DX, EYE_Y, MOUTH_Y, NOSE_Y } from "../geometry.ts";
import { figureTexture } from "../world/texture.ts";

/**
 * The face in relief. The studio's art gives the colours; this gives the shape under them, so eyes are wet domes
 * behind a lid, the nose is a nose, the lips part and the brows stand proud, whichever ones are chosen. Eyes and
 * noses are shaped from a few numbers for each item, and mouths and brows from their own art, so a new one needs
 * nothing here. Heights are in Roxy's units, on a grid of one step to each unit of the SVG.
 */

export const FACE_VIEW = { x: 100, y: 112, w: 200, h: 166 };
const { w: W, h: H } = FACE_VIEW;
/** How far apart two steps are on her head. */
const STEP = 0.0048;

/** Each eye's half-width and half-height, as drawn; `lid` is how far down it's covered (sleepy eyes). */
export const EYE: Record<string, { rx: number; ry: number; lid?: number }> = {
	"eyes-round": { rx: 17, ry: 20 },
	"eyes-almond": { rx: 19, ry: 14 },
	"eyes-big": { rx: 20, ry: 24 },
	"eyes-sleepy": { rx: 17, ry: 20, lid: -1 },
	"eyes-lashes": { rx: 17, ry: 20 },
	"eyes-wide": { rx: 19, ry: 22 },
	"eyes-star": { rx: 18, ry: 21 },
};
const NOSE: Record<string, { rx: number; ry: number; out: number; bridge?: number }> = {
	"nose-button": { rx: 11, ry: 9, out: 0.042 },
	"nose-round": { rx: 15, ry: 11, out: 0.045 },
	"nose-dot": { rx: 11, ry: 8, out: 0.022 },
	"nose-line": { rx: 9, ry: 9, out: 0.034, bridge: 0.02 },
};

export type Relief = { height: Float32Array; gloss: Float32Array; ball: Float32Array };

const gauss = (x: number) => Math.exp(-x * x);

/** The last few faces sculpted, so a crowd (or changing her clothes) doesn't do it all again. They're never written to. */
const sculpted = new Map<string, Relief>();
const FACES_KEPT = 8;
/** The parts that come from numbers: eyes, lids and nose. `plain` faces (an animal's) have no nose of their own. */
export function sculptFace(look: Look, plain: boolean): Relief {
	const key = `${look.slots.eyes?.item}|${look.slots.nose?.item}|${plain}`;
	const face = sculpted.get(key) ?? sculpt(look, plain);
	sculpted.delete(key);
	sculpted.set(key, face);
	if (sculpted.size > FACES_KEPT) sculpted.delete(sculpted.keys().next().value!);
	return face;
}
function sculpt(look: Look, plain: boolean): Relief {
	const height = new Float32Array(W * H);
	const gloss = new Float32Array(W * H);
	const ball = new Float32Array(W * H);
	const eye = EYE[look.slots.eyes?.item ?? ""];
	const nose = plain ? undefined : NOSE[look.slots.nose?.item ?? ""];
	for (let j = 0; j < H; j++)
		for (let i = 0; i < W; i++) {
			const x = i + 0.5 + FACE_VIEW.x;
			const y = j + 0.5 + FACE_VIEW.y;
			let z = 0;
			const k = j * W + i;
			if (eye)
				for (const s of [-1, 1]) {
					const ex = (x - CX - s * EYE_DX) / eye.rx;
					const ey = (y - EYE_Y) / eye.ry;
					const d = Math.hypot(ex, ey);
					if (d > 2) continue;
					const covered = eye.lid !== undefined && y < EYE_Y + eye.lid;
					if (d < 1) {
						z += 0.028 * (1 - d * d) ** 0.75 + (covered ? 0.008 : 0);
						if (!covered) {
							gloss[k] = Math.min(1, (1 - d) * 9);
							ball[k] = Math.min(1, (1 - d * d) * 1.6);
						}
					}
					// The lids: a soft fold over the top, a fainter one below, and a hollow round the whole eye.
					const top = 0.65 - 0.35 * Math.max(-1, Math.min(1, ey * 2));
					z += 0.016 * top * gauss((d - 1.13) / 0.13) - 0.007 * gauss((d - 1.45) / 0.3);
				}
			if (nose) {
				const nx = (x - CX) / nose.rx;
				const ny = (y - NOSE_Y) / (y < NOSE_Y ? nose.ry * 1.35 : nose.ry);
				const d = Math.hypot(nx, ny);
				z += nose.out * (d < 1.6 ? Math.cos((Math.min(1.6, d) / 1.6) * (Math.PI / 2)) ** 1.5 : 0);
				// Nostrils' wings, and the bridge running up between the eyes.
				for (const s of [-1, 1]) z += nose.out * 0.1 * gauss(Math.hypot((x - CX - s * nose.rx * 0.8) / 5, (y - NOSE_Y - 3) / 5));
				z += (nose.bridge ?? 0.007) * gauss((x - CX) / 7) * gauss((y - NOSE_Y + 24) / 17);
			}
			if (!plain) {
				// Under the lower lip, the chin's dip; and the corners of a smile.
				z +=
					0.003 * gauss(Math.hypot((x - CX) / 20, (y - MOUTH_Y - 15) / 6)) -
					0.002 * gauss(Math.hypot((x - CX) / 16, (y - MOUTH_Y - 25) / 6));
				// The lips themselves, a fuller one below.
				z +=
					0.008 * gauss(Math.hypot((x - CX) / 15, (y - MOUTH_Y - 9) / 4.5)) +
					0.005 * gauss(Math.hypot((x - CX) / 17, (y - MOUTH_Y + 1) / 4));
				for (const s of [-1, 1]) z += 0.006 * gauss(Math.hypot((x - CX - s * 36) / 15, (y - MOUTH_Y + 6) / 12));
			}
			// Flush with the head by the edge of the patch.
			const e = Math.min(1, Math.min(i, W - 1 - i, j, H - 1 - j) / 10);
			height[k] = z * e;
		}
	return { height, gloss, ball };
}

/** A soft copy of a mask, `r` steps wide. */
function blur(a: Float32Array, r: number) {
	let from = a;
	for (const [dx, dy] of [
		[1, 0],
		[0, 1],
		[1, 0],
		[0, 1],
	] as const) {
		const to = new Float32Array(W * H);
		for (let j = 0; j < H; j++)
			for (let i = 0; i < W; i++) {
				let s = 0;
				for (let k = -r; k <= r; k++) s += from[Math.min(H - 1, Math.max(0, j + dy * k)) * W + Math.min(W - 1, Math.max(0, i + dx * k))]!;
				to[j * W + i] = s / (2 * r + 1);
			}
		from = to;
	}
	return from;
}

function mask(texture: CanvasTexture) {
	const from = texture.image as HTMLCanvasElement;
	const small = document.createElement("canvas");
	small.width = W;
	small.height = H;
	const ctx = small.getContext("2d", { willReadFrequently: true });
	const out = new Float32Array(W * H);
	if (!ctx || !from.width) return out;
	ctx.drawImage(from, 0, 0, W, H);
	const { data } = ctx.getImageData(0, 0, W, H);
	for (let i = 0; i < W * H; i++) out[i] = data[i * 4 + 3]! / 255;
	return out;
}

type Pressed = { whole: Float32Array; near: Float32Array; far: Float32Array };
const pressed = new Map<string, Promise<Pressed>>();
/** The shape of a mouth or some brows from their art, sharp and softened. Its colours don't matter, so there's one for each item. */
function press(look: Look, slot: "mouth" | "brows"): Promise<Pressed> {
	const item = look.slots[slot]?.item ?? "";
	const hit = pressed.get(item);
	if (hit) return hit;
	const art = figureTexture(look, FACE_VIEW, { only: [slot] });
	const made = art.ready.then(() => {
		const whole = mask(art.texture);
		art.texture.dispose();
		// Art that didn't draw is tried again next time.
		if (!whole.some((v) => v > 0)) pressed.delete(item);
		return { whole, near: blur(whole, 1), far: slot === "mouth" ? blur(whole, 4) : whole };
	});
	pressed.set(item, made);
	return made;
}

function pack({ height, gloss, ball }: Relief, into: Uint8Array) {
	const at = (i: number, j: number) => height[Math.min(H - 1, Math.max(0, j)) * W + Math.min(W - 1, Math.max(0, i))]!;
	const to = (v: number) => Math.max(0, Math.min(255, Math.round(127.5 + (v / 1.5) * 127.5)));
	for (let j = 0; j < H; j++)
		for (let i = 0; i < W; i++) {
			// The texture's first row is the bottom of the face.
			const k = ((H - 1 - j) * W + i) * 4;
			into[k] = to((at(i - 1, j) - at(i + 1, j)) / (2 * STEP));
			into[k + 1] = to((at(i, j + 1) - at(i, j - 1)) / (2 * STEP));
			into[k + 2] = Math.round(gloss[j * W + i]! * 255);
			into[k + 3] = Math.round(ball[j * W + i]! * 255);
		}
}

/** The relief as a texture: slopes in red and green, how wet in blue and how deep an eye in alpha. Dispose of it when done. */
export function reliefTexture(look: Look, plain: boolean, face: Relief, ready: () => void) {
	const data = new Uint8Array(W * H * 4);
	pack(face, data);
	const t = new DataTexture(data, W, H, RGBAFormat);
	t.minFilter = LinearMipmapLinearFilter;
	t.magFilter = LinearFilter;
	t.generateMipmaps = true;
	t.anisotropy = 4;
	t.needsUpdate = true;
	// Mouths and brows are pressed from their own art, once it's drawn.
	let gone = false;
	Promise.all([plain ? null : press(look, "mouth"), press(look, "brows")]).then(([mouth, brows]) => {
		if (gone) return;
		const { height, gloss, ball } = face;

		const h = height.slice();
		const g = gloss.slice();
		for (let i = 0; i < h.length; i++) h[i]! += 0.013 * brows.near[i]!;
		if (mouth) {
			const { whole: m, near, far } = mouth;
			const lips = !!look.slots.lips;
			for (let i = 0; i < h.length; i++) {
				h[i]! += lips ? 0.02 * near[i]! : 0.012 * far[i]! - 0.02 * near[i]!;
				if (lips) g[i] = Math.max(g[i]!, m[i]! * (look.slots.lips!.item === "lips-gloss" ? 0.95 : 0.6));
			}
		}
		pack({ height: h, gloss: g, ball }, data);
		t.needsUpdate = true;
		ready();
	});
	t.addEventListener("dispose", () => {
		gone = true;
	});
	return t;
}

/** Heights between the steps, for the mesh itself (what shows from the side). */
export function heightAt(r: Relief, u: number, v: number) {
	const x = Math.max(0, Math.min(W - 1.001, u * W - 0.5));
	const y = Math.max(0, Math.min(H - 1.001, (1 - v) * H - 0.5));
	const i = Math.floor(x);
	const j = Math.floor(y);
	const at = (a: number, b: number) => r.height[b * W + a]!;
	const top = at(i, j) + (at(i + 1, j) - at(i, j)) * (x - i);
	const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * (x - i);
	return top + (low - top) * (y - j);
}
