import * as T from "three";
import { black, carbon, lime, Part, tau, violet, white } from "./parts.ts";

// Cross sections along the spine or bone, with an optional fore/aft offset.
type Section = [height: number, width: number, depth: number, offset?: number];
export function contour(rows: Section[], segments = 16) {
	const pos: number[] = [],
		uv: number[] = [],
		indices: number[] = [];
	for (const [i, [y, w, d, z = 0]] of rows.entries()) {
		for (let j = 0; j <= segments; j++) {
			const u = j / segments,
				a = (u - 0.5) * tau;
			pos.push(Math.sin(a) * w, y, Math.cos(a) * d + z);
			uv.push(u, (y - rows[0]![0]) / (rows[rows.length - 1]![0] - rows[0]![0]));
			if (i && j) {
				const end = pos.length / 3 - 1,
					start = end - segments - 2;
				indices.push(start, start + 1, end, start, end, end - 1);
			}
		}
	}
	const geometry = new T.BufferGeometry();
	geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
	geometry.setIndex(indices);
	geometry.computeVertexNormals();
	return geometry;
}

// Print the race graphics in the jersey UVs, so the number follows the back.
function jerseyTexture() {
	const sheet = document.createElement("canvas");
	sheet.width = 1024;
	sheet.height = 512;
	const ctx = sheet.getContext("2d")!;
	function panel(color: string, ...xy: number[]) {
		ctx.beginPath();
		for (let i = 0; i < xy.length; i += 2) ctx.lineTo(xy[i]!, xy[i + 1]!);
		ctx.closePath();
		ctx.fillStyle = color;
		ctx.fill();
	}
	const ink = "#101623",
		hi = "#d0ff18",
		frost = "#f4faf8",
		trim = "#7953ff";
	ctx.fillStyle = hi;
	ctx.fillRect(0, 0, 1024, 512);
	for (let i = 0; i < 2; i++) {
		ctx.save();
		if (i) {
			ctx.translate(1024, 0);
			ctx.scale(-1, 1);
		}
		panel(ink, 0, 0, 514, 0, 514, 70, 330, 112, 253, 267, 216, 437, 40, 231, 0, 227);
		panel(frost, 0, 95, 190, 140, 276, 207, 265, 229, 186, 158, 0, 128);
		panel(trim, 202, 430, 324, 197, 368, 142, 267, 388, 240, 484);
		panel(ink, 178, 372, 288, 314, 353, 226, 329, 387, 522, 451, 522, 513, 0, 513, 0, 384);
		for (let j = 0; j < 5; j++) {
			const x = 201 + j * 21;
			panel(hi, x, 349, x + 12, 343, x + 29, 302, x + 17, 308);
		}
		panel(frost, 514, 410, 330, 357, 330, 370, 514, 423);
		ctx.restore();
	}
	panel(ink, 337, 137, 512, 94, 687, 137, 653, 357, 512, 394, 371, 357);
	ctx.textAlign = "center";
	ctx.fillStyle = frost;
	ctx.font = "italic 900 31px sans-serif";
	ctx.fillText("RIDGELINE", 512, 152, 217);
	ctx.font = "italic 1000 235px sans-serif";
	ctx.fillText("07", 505, 341, 257);
	ctx.fillStyle = hi;
	ctx.fillRect(466, 356, 92, 7);
	for (let j = 0; j < 512; j += 5) {
		ctx.fillStyle = j % 2 ? "#00000017" : "#ffffff12";
		for (let i = (j % 2) * 3; i < 1024; i += 6) ctx.fillRect(i, j, 2, 2);
	}
	const map = new T.CanvasTexture(sheet);
	map.colorSpace = T.SRGBColorSpace;
	map.anisotropy = 8;
	function print(image: HTMLImageElement) {
		// The opaque black artwork works as a screen print on both dark panels.
		ctx.save();
		for (const x of [0, 1024]) panel(ink, x - 105, 145, x + 105, 145, x + 92, 293, x, 339, x - 92, 293);
		ctx.globalCompositeOperation = "screen";
		ctx.drawImage(image, 461, 4, 102, 81);
		// The chest is split by the UV seam.
		for (const x of [0, 1024]) ctx.drawImage(image, x - 88, 150, 176, 170);
		ctx.restore();
		map.needsUpdate = true;
	}
	return { map, print };
}
export function makeJersey(parent: T.Group, material: T.Material) {
	const spine = new T.Group();
	const { map, print } = jerseyTexture();
	parent.add(spine);
	const top = new T.Mesh(
		contour(
			[
				[0.047, 0.151, 0.115],
				[0.074, 0.182, 0.125],
				[0.095, 0.185, 0.13],
				[0.127, 0.165, 0.118],
				[0.144, 0.171, 0.123],
				[0.161, 0.166, 0.12],
				[0.209, 0.17, 0.124],
				[0.314, 0.198, 0.139],
				[0.385, 0.22, 0.144],
				[0.456, 0.23, 0.137],
				[0.482, 0.229, 0.131],
				[0.507, 0.193, 0.121],
				[0.54, 0.093, 0.095],
			],
			40,
		),
		new T.MeshPhysicalMaterial({ map, roughness: 0.86, sheen: 0.22, sheenColor: 0x8590a7, sheenRoughness: 0.79 }),
	);
	top.castShadow = true;
	spine.add(top);
	const kit = new Part();
	kit.oval(black, [0, 0.005, 0], 0.176, 0.121, 0.136);
	kit.add(
		contour([
			[0.025, 0.177, 0.13],
			[0.052, 0.18, 0.132],
			[0.067, 0.177, 0.13],
		]),
		carbon,
	);
	kit.tube(black, [0, 0.507, 0], [0, 0.655, 0], 0.091, 0.071);
	kit.oval(black, [0, 0.531, 0], 0.128, 0.026, 0.115);
	kit.oval(lime, [0, 0.539, 0], 0.123, 0.021, 0.112);
	kit.oval(black, [0, 0.549, 0], 0.114, 0.019, 0.11);
	kit.box(black, [0, 0.062, 0.131], 0.113, 0.041, 0.01);
	kit.box(white, [0, 0.062, 0.137], 0.066, 0.008, 0.004);
	kit.bake(spine, material);
	return { spine, print };
}

export function sleeve(arm: boolean, s: number) {
	const upper = new Part(),
		lower = new Part();
	if (arm) {
		upper.add(
			contour([
				[-0.068, 0.002, 0.002],
				[-0.056, 0.052, 0.05],
				[-0.023, 0.077, 0.081],
				[0.036, 0.084, 0.086],
				[0.06, 0.082, 0.081],
			]),
			lime,
		);
		upper.add(
			contour([
				[0.06, 0.082, 0.081],
				[0.131, 0.078, 0.078],
			]),
			black,
		);
		upper.add(
			contour([
				[0.131, 0.078, 0.078],
				[0.15, 0.079, 0.076],
			]),
			white,
		);
		upper.add(
			contour([
				[0.15, 0.079, 0.076],
				[0.16, 0.073, 0.071],
				[0.22, 0.067, 0.068],
				[0.24, 0.066, 0.067],
			]),
			lime,
		);
		upper.add(
			contour([
				[0.24, 0.066, 0.067],
				[0.29, 0.06, 0.061],
				[0.344, 0.053, 0.051],
			]),
			carbon,
		);
		for (let j = -1; j <= 1; j++) upper.box(lime, [s * (0.081 - 0.004 * Math.abs(j)), 0.096, j * 0.022], 0.006, 0.038, 0.012, 0, -0.38);
		upper.oval(black, [0, 0.34, -0.01], 0.064, 0.067, 0.059);
		upper.oval(0x3b4053, [s * 0.038, 0.33, -0.033], 0.028, 0.057, 0.035);
		lower.add(
			contour([
				[0, 0.051, 0.051],
				[0.084, 0.062, 0.063],
				[0.12, 0.062, 0.062],
			]),
			black,
		);
		lower.add(
			contour([
				[0.12, 0.062, 0.062],
				[0.194, 0.054, 0.054],
				[0.215, 0.053, 0.053],
			]),
			lime,
		);
		lower.add(
			contour([
				[0.215, 0.053, 0.053],
				[0.228, 0.052, 0.052],
			]),
			white,
		);
		lower.add(
			contour([
				[0.228, 0.052, 0.052],
				[0.251, 0.05, 0.05],
			]),
			violet,
		);
		lower.add(
			contour([
				[0.251, 0.05, 0.05],
				[0.29, 0.044, 0.044],
				[0.346, 0.038, 0.04],
			]),
			black,
		);
		lower.tube(carbon, [0, 0.28, 0], [0, 0.315, 0], 0.047, 0.046);
	} else {
		upper.add(
			contour([
				[-0.087, 0.005, 0.006],
				[-0.06, 0.069, 0.067],
				[0.016, 0.092, 0.101],
				[0.098, 0.101, 0.105],
				[0.18, 0.098, 0.102],
				[0.246, 0.089, 0.096],
				[0.277, 0.092, 0.099],
				[0.293, 0.087, 0.095],
				[0.32, 0.091, 0.096],
				[0.352, 0.086, 0.092],
				[0.366, 0.069, 0.073],
				[0.44, 0.063, 0.069],
			]),
			black,
		);
		upper.oval(0x292e40, [s * 0.087, 0.185, 0], 0.023, 0.137, 0.074);
		upper.box(violet, [s * 0.108, 0.174, 0], 0.007, 0.139, 0.016, 0, -0.24);
		for (let i = 0; i < 3; i++) upper.box(white, [s * 0.104, 0.226 + i * 0.014, 0.017 + i * 0.004], 0.008, 0.007, 0.05, 0, 0.25);
		upper.add(
			contour([
				[0.322, 0.093, 0.098],
				[0.35, 0.09, 0.095],
			]),
			carbon,
		);
		upper.add(
			contour([
				[0.35, 0.09, 0.095],
				[0.359, 0.088, 0.094],
			]),
			lime,
		);
		lower.add(
			contour([
				[0, 0.071, 0.067],
				[0.084, 0.067, 0.063],
				[0.145, 0.071, 0.067, -0.008],
				[0.21, 0.062, 0.062, -0.008],
				[0.3, 0.049, 0.05],
				[0.414, 0.04, 0.041],
				[0.443, 0.04, 0.04],
			]),
			0x1c2130,
		);
		lower.oval(black, [0, 0.008, 0.018], 0.086, 0.105, 0.083);
		lower.oval(0x41485c, [0, 0.012, 0.051], 0.081, 0.097, 0.061);
		lower.oval(0x222735, [0, 0.021, 0.063], 0.075, 0.081, 0.056);
		lower.tube(black, [0, 0.105, 0], [0, 0.143, 0], 0.078, 0.078);
		lower.oval(carbon, [0, 0.132, 0.045], 0.057, 0.124, 0.04);
		lower.tube(black, [0, 0.221, 0], [0, 0.26, 0], 0.067, 0.061);
		for (let i = 0; i < 3; i++) lower.box(lime, [s * 0.077, 0.02 + i * 0.018, 0.046], 0.012, 0.009, 0.038, 0, -0.35);
		lower.tube(white, [0, 0.311, 0], [0, 0.326, 0], 0.051, 0.049);
		lower.tube(violet, [0, 0.33, 0], [0, 0.349, 0], 0.049, 0.048);
	}
	return { upper, lower, length: arm ? 0.344 : 0.441 };
}
