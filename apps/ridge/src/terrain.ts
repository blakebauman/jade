import * as T from "three";
import type { Ride } from "./ride.ts";
import { profile } from "./surface.ts";

type Trail = Ride["trail"];
const smooth = T.MathUtils.smoothstep;
const palettes = {
	Alpine: [0xbd824c, 0xe2b478, 0x896034, 0x729139, 0xb2aa4a],
	Snowline: [0x859da9, 0xb9d5de, 0x92adbf, 0xe2f3ff, 0xfeffff],
	Autumn: [0x9e5329, 0xd69b5b, 0x754022, 0xa44416, 0xe19b32],
	Sedona: [0xb86439, 0xfab377, 0x934229, 0xb44c27, 0xde7942],
} as const;

// Each row follows the worn centre and its independently varying edges.
// Both sides share vertices with the rut, including where the trail widens.
export function terrainGeometry(t: Trail, start: number) {
	const [rut, dirt, edge, shade, sun] = palettes[t.biome].map((c) => new T.Color(c)) as [T.Color, T.Color, T.Color, T.Color, T.Color];
	const positions: number[] = [],
		colors: number[] = [],
		uv: number[] = [],
		indices: number[] = [];
	const color = new T.Color(),
		verge = new T.Color();
	const slab = new T.Color(t.biome === "Sedona" ? 0xbe6049 : t.biome === "Snowline" ? 0x748592 : 0x88776a);
	let stride = 0;
	for (let row = 0; row <= 96; row++) {
		const d = start + row * 0.5,
			{ line, left, right, ground, split, alternate, half, lip } = profile(t, d);
		const distances = (width: number) => [
			0.095,
			0.23,
			width * 0.68,
			width * 0.91,
			width + 0.08,
			width + 0.28,
			width + 0.63,
			...[0.2, 0.4, 0.6, 0.8].map((k) => T.MathUtils.lerp(width + 0.63, 2.7, k)),
			2.7,
			3.7,
			5,
			7,
			10,
			15,
			23,
			35,
			58,
		];
		const xs = [
			...distances(left)
				.reverse()
				.map((x) => -x),
			0,
			...distances(right),
		];
		stride = xs.length;
		for (let j = 0; j < stride; j++) {
			const u = xs[j]!,
				x = line * (1 - smooth(Math.abs(u), 2.3, 7)) + u,
				w = u < 0 ? left : right;
			const a = Math.abs(u),
				margin = a - w;
			const speckle = Math.sin(33 * d + 17 * x) * Math.sin(13 * d - 42 * x);
			const patch = 0.5 + 0.24 * Math.sin(x * 1.3 + d * 0.45) + 0.18 * Math.cos(d * 0.27 - x * 2.4) + 0.08 * speckle;
			verge.copy(shade).lerp(sun, patch);
			color.copy(rut).lerp(dirt, smooth(a, 0.015, 0.23));
			color.lerp(edge, smooth(margin, -w * 0.52, 0.04));
			// Break the dirt/grass boundary into short scoured pockets.
			const erosion = 0.12 * speckle + 0.1 * Math.sin(d * 3.1 + u * 5.4);
			color.lerp(verge, smooth(margin + erosion, -0.14, 0.27));
			color.multiplyScalar(1 - 0.23 * (1 - smooth(Math.abs(margin + erosion), 0, 0.37)));
			const branchDistance = Math.abs(x - alternate);
			const branch = split * (1 - smooth(branchDistance, half - 0.12, half + 0.16));
			color.lerp(rut, branch).lerp(dirt, branch * smooth(branchDistance, 0, 0.18) * 0.72);
			color.lerp(slab, branch * smooth(lip, 0.1, 0.58) * (0.82 + 0.16 * speckle));
			color.multiplyScalar(0.98 + 0.09 * speckle + 0.065 * Math.sin(2.45 * x + d * 0.64));
			colors.push(color.r, color.g, color.b);
			positions.push(t.x(d) + x, ground(x), -d);
			// Only the centre strip samples the tread in the soil atlas. Beyond the
			// edges mirror a track-free portion so no parallel tire paths appear.
			const v = margin < 0 ? 0.5 + (0.14 * u) / w : 0.5 + Math.sign(u) * (0.14 + 0.1 * (1 - Math.cos(margin * 2)));
			uv.push(T.MathUtils.lerp(v, 0.5 + (0.14 * (x - alternate)) / half, branch), -d / 3.8);
			if (row && j) {
				const i = row * stride + j;
				indices.push(i - stride - 1, i - stride, i - 1, i - 1, i - stride, i);
			}
		}
	}
	const geo = new T.BufferGeometry();
	geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
	geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
	geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
	geo.setIndex(indices);
	geo.computeVertexNormals();
	// Adjacent chunks share a central slope at the seam, independent of which
	// triangles happen to lie inside each chunk.
	const normals = geo.getAttribute("normal");
	for (const row of [0, 96]) {
		const d = start + row * 0.5;
		const { ground } = profile(t, d);
		const behind = profile(t, d - 0.5),
			ahead = profile(t, d + 0.5);
		for (let j = 0; j < stride; j++) {
			const i = row * stride + j;
			const x = positions[i * 3]! - t.x(d);
			const dx = (ground(x + 0.08) - ground(x - 0.08)) / 0.16;
			const dz = ahead.ground(x) - behind.ground(x) - dx * t.slope(d);
			const length = Math.hypot(dx, 1, dz);
			normals.setXYZ(i, -dx / length, 1 / length, dz / length);
		}
	}
	return geo;
}
