import { FINISH, glossy } from "@jade/gloss";
import * as THREE from "three";
import blob from "./assets/models/blob.webp";
import builder from "./assets/models/builder.webp";
import cat from "./assets/models/cat.webp";
import rabbit from "./assets/models/rabbit.webp";
import windigo from "./assets/models/windigo.webp";
import { toys } from "./workshop";

// All motion is parallel to the chamber glass. Sculpt the visible surface in
// texture space so the face, chest and limbs catch light independently as they turn.
// Each relief uses [center x, center y from top, radius x, radius y, depth].
type Relief = [number, number, number, number, number];
const cast = {
	builder: {
		url: builder,
		width: 0.97,
		forms: [
			[0.5, 0.12, 0.19, 0.11, 0.19],
			[0.5, 0.36, 0.34, 0.21, 0.19],
			[0.28, 0.73, 0.15, 0.27, 0.13],
			[0.72, 0.73, 0.15, 0.27, 0.13],
			[0.1, 0.47, 0.091, 0.16, 0.12],
			[0.9, 0.47, 0.091, 0.16, 0.12],
		],
	},
	windigo: {
		url: windigo,
		width: 1.52,
		forms: [
			[0.66, 0.2, 0.12, 0.075, 0.31],
			[0.45, 0.27, 0.21, 0.13, 0.24],
			[0.49, 0.43, 0.13, 0.17, 0.16],
			[0.13, 0.45, 0.052, 0.13, 0.075],
			[0.83, 0.45, 0.052, 0.13, 0.075],
			[0.08, 0.69, 0.064, 0.1, 0.08],
			[0.91, 0.69, 0.064, 0.1, 0.08],
			[0.36, 0.61, 0.08, 0.18, 0.12],
			[0.63, 0.61, 0.08, 0.18, 0.12],
		],
	},
	blob: { url: blob, width: 1.5, forms: [[0.5, 0.56, 0.46, 0.58, 0.38]] },
	cat: {
		url: cat,
		width: 1.02,
		forms: [
			[0.39, 0.25, 0.28, 0.2, 0.25],
			[0.39, 0.63, 0.36, 0.33, 0.23],
			[0.31, 0.84, 0.09, 0.14, 0.11],
			[0.47, 0.84, 0.09, 0.14, 0.11],
			[0.8, 0.89, 0.19, 0.1, 0.1],
		],
	},
	rabbit: {
		url: rabbit,
		width: 0.92,
		forms: [
			[0.36, 0.36, 0.21, 0.15, 0.21],
			[0.52, 0.64, 0.37, 0.25, 0.23],
			[0.75, 0.76, 0.18, 0.18, 0.19],
			[0.22, 0.15, 0.091, 0.14, 0.07],
			[0.54, 0.15, 0.091, 0.14, 0.07],
			[0.34, 0.91, 0.1, 0.08, 0.09],
		],
	},
} satisfies Record<string, { url: string; width: number; forms: Relief[] }>;
export type Character = keyof typeof cast;
export function isCharacter(kind: string): kind is Character {
	return Object.hasOwn(cast, kind);
}

export function portraitUrl(kind: Character) {
	return cast[kind].url;
}

const loader = new THREE.TextureLoader();
const materials = new Map<string, THREE.Material>();
export const charactersReady = Promise.all(
	Object.entries(cast).map(async ([name, { url }]) => {
		const map = await loader.loadAsync(url);
		map.colorSpace = THREE.SRGBColorSpace;
		// Preserve studio fill in the dark corners of the room. Alpha coverage
		// keeps fine fur and antlers without sorting transparent meshes over gear.
		const surface = new THREE.MeshLambertMaterial({
			map,
			emissiveMap: map,
			emissive: 0xffffff,
			emissiveIntensity: 0.78,
			color: 0x494949,
			alphaTest: 0.35,
			alphaToCoverage: true,
		});
		materials.set(name, glossy(surface, FINISH.matte));
	}),
);

export function character(kind: Character) {
	const { width, forms } = cast[kind];
	const group = new THREE.Group();
	group.name = kind;
	// Compensate for the transparent texel gutter around each cutout.
	const geometry = new THREE.PlaneGeometry(width * 1.04, toys[kind][2] * 1.03, 24, 32);
	const position = geometry.getAttribute("position"),
		uv = geometry.getAttribute("uv");
	for (let i = 0; i < position.count; i++) {
		const u = uv.getX(i),
			v = 1 - uv.getY(i);
		let z = 0;
		for (const [x, y, rx, ry, depth] of forms) {
			const dome = Math.max(0, 1 - ((u - x) / rx) ** 2 - ((v - y) / ry) ** 2);
			z = Math.max(z, dome * depth);
		}
		position.setZ(i, z);
	}
	geometry.computeVertexNormals();
	group.add(new THREE.Mesh(geometry, materials.get(kind)));
	return group;
}
