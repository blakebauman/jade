import { FINISH, glossy } from "@jade/gloss";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import helmetUrl from "./assets/models/helmet.webp?url";

const templates = new Map<string, THREE.Group>();
// Enamel: the studio's reflections (`@jade/gloss`) over soft metal.
const shell = glossy(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.12, roughness: 0.38 }), FINISH.wet);
const light = new THREE.MeshBasicMaterial({ vertexColors: true });
// The helmet's picture is already lit, so it only gets a little more light from the room and the visor's shine.
const face = glossy(new THREE.MeshLambertMaterial({ color: 0x5a5a5a, emissive: 0xffffff, emissiveIntensity: 0.62 }), FINISH.wet);
export const modelsReady = new THREE.TextureLoader().loadAsync(helmetUrl).then((texture) => {
	texture.colorSpace = THREE.SRGBColorSpace;
	face.map = face.emissiveMap = texture;
	face.needsUpdate = true;
});

const ink = 0x101a24,
	black = 0x060d16,
	steel = 0x546a7c,
	edge = 0x9aafbf,
	white = 0xf8fbff;
const cyan = 0x3ffaff,
	ice = 0xc2ffff,
	red = 0xff3322,
	orange = 0xff5713,
	lime = 0xc0f947;
const sides = [-1, 1],
	quarter = Math.PI / 2;

// Individual rigid parts rotate around their collider centers. Bake every
// detail into a shared geometry once, keeping one draw per surface type.
function build(kind: string) {
	const group = new THREE.Group();
	const opaque: THREE.BufferGeometry[] = [],
		luminous: THREE.BufferGeometry[] = [];
	function add(geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number, angle = 0) {
		const g = geometry.index ? geometry.toNonIndexed() : geometry;
		g.rotateZ(angle).translate(x, y, z);
		const position = g.getAttribute("position");
		const colors = new Float32Array(position.count * 3);
		const tint = new THREE.Color(color);
		for (let i = 0; i < position.count; i++) tint.toArray(colors, i * 3);
		g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
		const dest = color === cyan || color === ice || color === red ? luminous : opaque;
		dest.push(g);
	}
	function box(c: number, w: number, h: number, d: number, x = 0, y = 0, z = 0, radius = 0, angle = 0) {
		add(radius ? new RoundedBoxGeometry(w, h, d, 1, radius) : new THREE.BoxGeometry(w, h, d), c, x, y, z, angle);
	}
	function disk(c: number, r: number, d: number, x: number, y: number, z: number, n = 20) {
		add(new THREE.CylinderGeometry(r, r, d, n).rotateX(quarter), c, x, y, z);
	}
	function bolt(x: number, y: number, z: number) {
		disk(ink, 0.051, 0.012, x, y, z, 8);
		disk(edge, 0.028, 0.017, x, y, z + 0.005, 6);
	}
	switch (kind) {
		case "head": {
			const helmet = new RoundedBoxGeometry(0.7, 0.62, 0.53, 4, 0.205);
			const position = helmet.getAttribute("position"),
				uv = helmet.getAttribute("uv");
			// Orthographic projection keeps the eyes undistorted around the bevel.
			for (let i = 0; i < position.count; i++) uv.setXY(i, 0.5 + position.getX(i) / 0.7, 0.5 + position.getY(i) / 0.62);
			group.add(new THREE.Mesh(helmet, face));
			for (const s of sides) {
				box(steel, 0.066, 0.24, 0.21, s * 0.332, 0, 0, 0.026);
				box(orange, 0.042, 0.13, 0.16, s * 0.35, 0, 0.036, 0.012);
			}
			break;
		}
		case "torso":
			box(ink, 0.56, 0.89, 0.4, 0, 0, 0, 0.12);
			box(steel, 0.28, 0.14, 0.22, 0, 0.44, 0, 0.04);
			box(ink, 0.93, 0.15, 0.15, 0, 0.27, 0, 0.04);
			for (const s of sides) {
				disk(steel, 0.118, 0.29, s * 0.27, 0.245, 0);
				box(ink, 0.16, 0.14, 0.19, s * 0.19, -0.43, 0, 0.035);
				disk(ink, 0.096, 0.31, s * 0.27, 0.245, 0);
				box(orange, 0.095, 0.18, 0.28, s * 0.305, 0.245, 0.055, 0.04);
			}
			for (let i = 0; i < 3; i++) box(steel, 0.47, 0.036, 0.427, 0, -0.135 - i * 0.063, 0, 0.012);
			box(white, 0.685, 0.49, 0.47, 0, 0.153, 0, 0.122);
			box(white, 0.61, 0.16, 0.45, 0, -0.35, 0, 0.07);
			box(ink, 0.2, 0.09, 0.036, 0, -0.325, 0.224, 0.018);
			disk(ink, 0.165, 0.045, 0, 0.148, 0.234);
			disk(steel, 0.136, 0.048, 0, 0.148, 0.241);
			disk(black, 0.119, 0.052, 0, 0.148, 0.248);
			disk(cyan, 0.082, 0.055, 0, 0.148, 0.255);
			disk(ice, 0.053, 0.058, 0, 0.148, 0.26);
			for (const s of sides) box(steel, 0.043, 0.08, 0.012, s * 0.233, 0.2, 0.234, 0.004, s * -0.24);
			break;
		case "arm":
		case "leg": {
			const leg = kind === "leg",
				w = leg ? 0.31 : 0.247,
				half = leg ? 0.36 : 0.325;
			box(ink, w * 0.59, half * 1.8, 0.185, 0, 0, 0, 0.055);
			disk(steel, w * 0.4, 0.2, 0, half - 0.11, 0, 12);
			box(white, w, half * 0.79, 0.275, 0, half - 0.14, 0, 0.075);
			disk(ink, w * 0.4, 0.21, 0, 0, 0, 12);
			disk(steel, w * 0.23, 0.22, 0, 0, 0, 8);
			box(white, w * 0.9, half * 0.58, 0.25, 0, -0.155, 0, 0.057);
			box(leg ? steel : orange, w * 0.897, 0.042, 0.256, 0, -0.119, 0, 0.013);
			box(ink, w, leg ? 0.132 : 0.115, 0.31, 0, -half + 0.055, 0.027, 0.05);
			box(leg ? edge : steel, w * 0.8, 0.056, 0.046, 0, -half + 0.067, 0.17, 0.019);
			break;
		}
		case "barrel": {
			function drum(c: number, r: number, h: number, y: number) {
				add(new THREE.CylinderGeometry(r, r, h, 28), c, 0, y, 0);
			}
			drum(orange, 0.473, 1.4, 0);
			for (const s of sides) {
				drum(ink, 0.5, 0.094, 0.67 * s);
				drum(steel, 0.503, 0.023, 0.694 * s);
				drum(0xa9260f, 0.485, 0.093, 0.36 * s);
				drum(0xff7723, 0.496, 0.055, 0.368 * s);
				drum(0xffb747, 0.496, 0.016, 0.398 * s);
				drum(ink, 0.479, 0.034, 0.52 * s);
			}
			box(white, 0.48, 0.48, 0.017, 0, 0, 0.478, 0, quarter / 2);
			box(black, 0.415, 0.415, 0.018, 0, 0, 0.493, 0, quarter / 2);
			// Explosive burst pictogram
			const burst = new THREE.Shape();
			for (let i = 0; i < 16; i++) {
				const a = ((i + 0.5) * Math.PI) / 8,
					r = i % 2 ? 0.097 : 0.218;
				const x = r * Math.cos(a),
					y = r * Math.sin(a);
				if (i === 0) burst.moveTo(x, y);
				else burst.lineTo(x, y);
			}
			add(new THREE.ShapeGeometry(burst), 0xffbe54, 0, 0, 0.51);
			break;
		}
		case "crate":
			box(steel, 1.33, 1.33, 1.21, 0, 0, 0, 0.085);
			box(ink, 1.14, 1.14, 0.063, 0, 0, 0.596, 0.03);
			box(0x35485b, 1.03, 1.03, 0.062, 0, 0, 0.605, 0.03);
			for (const s of sides) {
				box(edge, 1.41, 0.104, 0.073, 0, 0, 0.642, 0.017, (s * quarter) / 2);
				box(edge, 0.102, 1.19, 0.08, s * 0.595, 0, 0.628, 0.023);
				box(edge, 1.19, 0.102, 0.08, 0, s * 0.595, 0.628, 0.023);
				for (const t of sides) {
					box(steel, 0.235, 0.235, 0.082, 0.552 * s, 0.552 * t, 0.661, 0.036);
					bolt(0.552 * s, 0.552 * t, 0.705);
				}
			}
			box(ink, 0.36, 0.36, 0.053, 0, 0, 0.676, 0.025, quarter / 2);
			box(orange, 0.25, 0.25, 0.057, 0, 0, 0.688, 0.02, quarter / 2);
			box(ink, 0.154, 0.154, 0.061, 0, 0, 0.699, 0.018, quarter / 2);
			break;
		case "beam":
			box(0x66852a, 2.99, 0.31, 0.273);
			for (const s of sides) {
				box(lime, 3, 0.069, 0.42, 0, s * 0.136, 0, 0.017);
				box(lime, 0.226, 0.339, 0.428, s * 1.382, 0, 0, 0.021);
				bolt(s * 1.382, 0, 0.22);
			}
			for (let i = -4; i <= 4; i++) disk(ink, 0.074, 0.018, i * 0.284, 0, 0.139, 8);
			break;
		case "wheel":
			disk(black, 0.56, 0.38, 0, 0, 0, 32);
			for (let i = 0; i < 20; i++) {
				const a = (i * Math.PI) / 10;
				box(ink, 0.143, 0.114, 0.405, -0.538 * Math.sin(a), 0.538 * Math.cos(a), 0, 0, a);
			}
			disk(steel, 0.421, 0.406, 0, 0, 0, 32);
			disk(black, 0.344, 0.41, 0, 0, 0);
			for (let i = 0; i < 3; i++) box(edge, 0.691, 0.105, 0.047, 0, 0, 0.221, 0.015, (i * Math.PI) / 3);
			disk(ink, 0.189, 0.078, 0, 0, 0.231, 12);
			disk(lime, 0.126, 0.089, 0, 0, 0.234, 8);
			disk(steel, 0.067, 0.095, 0, 0, 0.239, 6);
			break;
		case "spring":
			box(ink, 1.8, 0.14, 0.72, 0, -0.15, 0, 0.044);
			box(steel, 1.74, 0.103, 0.695, 0, 0.153, 0, 0.037);
			box(cyan, 1.61, 0.049, 0.68, 0, 0.193, 0.012, 0.019);
			for (const s of sides) {
				box(edge, 0.263, 0.237, 0.72, s * 0.76, -0.083, 0, 0.044);
				bolt(s * 0.76, -0.099, 0.366);
				box(ink, 0.214, 0.192, 0.368, s * 0.619, 0.019, 0, 0.026);
				box(cyan, 0.215, 0.052, 0.375, s * 0.619, 0.03, 0, 0.013);
			}
			for (let i = -1; i <= 1; i++)
				for (const s of sides) box(cyan, 0.174, 0.066, 0.128, i * 0.32 + s * 0.061, 0.007, 0.301, 0.012, -s * 0.6);
			break;
		case "bomb":
			add(new THREE.SphereGeometry(0.374, 24, 14), steel, 0, 0, 0);
			disk(ink, 0.329, 0.261, 0, 0, 0.196);
			disk(red, 0.278, 0.281, 0, 0, 0.202);
			disk(black, 0.244, 0.289, 0, 0, 0.235);
			box(red, 0.071, 0.214, 0.049, 0, 0.058, 0.367, 0.015);
			disk(red, 0.043, 0.056, 0, -0.129, 0.367);
			for (let i = 0; i < 8; i++) {
				const a = (i * quarter) / 2;
				box(ink, 0.152, 0.105, 0.216, -0.338 * Math.sin(a), 0.338 * Math.cos(a), 0, 0.021, a);
			}
			break;
		default:
			throw new Error(`Unknown model ${kind}`);
	}
	if (opaque.length) group.add(new THREE.Mesh(mergeGeometries(opaque), shell));
	if (luminous.length) group.add(new THREE.Mesh(mergeGeometries(luminous), light));
	group.name = kind;
	return group;
}

export function model(kind: string): THREE.Group {
	let template = templates.get(kind);
	if (!template) {
		template = build(kind);
		templates.set(kind, template);
	}
	return template.clone();
}
