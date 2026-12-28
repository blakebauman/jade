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
		const dest = color === 0x96ff2a || color === 0xd487ff || color === cyan || color === ice || color === red ? luminous : opaque;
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
		case "ball":
			add(new THREE.SphereGeometry(0.5, 32, 20), 0x9339ee, 0, 0, 0);
			for (const s of sides) {
				add(new THREE.TorusGeometry(0.455, 0.034, 8, 32).rotateX(quarter), white, 0, s * 0.2, 0, 0);
			}
			disk(ink, 0.155, 0.04, 0, 0, 0.48);
			disk(lime, 0.095, 0.05, 0, 0, 0.49, 6);
			break;
		case "fan": {
			box(steel, 2.2, 0.6, 0.78, 0, 0, 0, 0.09);
			box(ink, 2, 0.45, 0.09, 0, 0, 0.38, 0.05);
			for (let i = -4; i <= 4; i++) box(cyan, 0.09, 0.32, 0.05, i * 0.2, 0, 0.43, 0.02, -0.32);
			for (const s of sides) {
				box(lime, 0.17, 0.59, 0.82, s, 0, 0, 0.04);
				bolt(s, 0, 0.42);
			}
			// Merge the moving arrows separately so all five rows share one draw.
			const start = luminous.length;
			for (let row = 0; row < 5; row++)
				for (const x of [-0.66, 0, 0.66])
					for (const s of sides) box(cyan, 0.21, 0.045, 0.025, x + s * 0.085, row + 0.78, -0.8, 0, -s * 0.55);
			const jet = new THREE.Mesh(
				mergeGeometries(luminous.splice(start)),
				new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.52, depthWrite: false }),
			);
			jet.name = "airflow";
			group.add(jet);
			break;
		}
		case "wall":
			box(steel, 0.46, 3, 0.48, 0, 0, 0, 0.045);
			for (let i = -3; i <= 3; i++) {
				box(ink, 0.4, 0.37, 0.08, 0, i * 0.415, 0.24, 0.03);
				box(i % 2 ? edge : lime, 0.31, 0.1, 0.05, 0, i * 0.415, 0.29, 0.015, 0.55);
			}
			break;
		case "table":
		case "chair":
		case "sofa": {
			const sofa = kind === "sofa",
				chair = kind === "chair";
			const width = sofa ? 3 : chair ? 1.2 : 2.8;
			const bottom = chair ? -0.9 : -0.7;
			const top = chair ? -0.08 : sofa ? -0.14 : 0.57;
			for (const s of sides) box(0x633a33, 0.19, top - bottom, 0.45, s * (width / 2 - 0.21), (top + bottom) / 2, 0, 0.035);
			if (chair) box(0xdf8252, 0.2, 1, 0.54, -0.49, 0.4, 0, 0.045);
			if (sofa) {
				box(0x5933ac, 2.9, 1, 0.5, 0, 0.2, -0.2, 0.19);
				for (const s of sides) {
					box(0x9566e4, 1.22, 0.68, 0.4, s * 0.62, 0.32, 0.09, 0.14);
					box(0x6039ae, 0.4, 0.85, 0.85, s * 1.3, 0.03, 0.13, 0.16);
					disk(0xe3cfff, 0.052, 0.05, s * 0.62, 0.32, 0.3);
				}
			}
			box(sofa ? 0xb590ff : 0xc7683e, width, 0.27, 0.85, 0, top, 0, sofa ? 0.12 : 0.045);
			if (!sofa) box(0xffbd86, width, 0.075, 0.87, 0, top + 0.091, 0, 0.025);
			break;
		}
		case "boombox":
			box(black, 1.25, 0.4, 0.2, 0, 0.39, 0, 0.07);
			box(steel, 1, 0.23, 0.23, 0, 0.38, 0, 0.03);
			box(0xdf399d, 1.9, 0.98, 0.65, 0, -0.1, 0, 0.12);
			box(ink, 1.79, 0.83, 0.12, 0, -0.1, 0.32, 0.06);
			for (const s of sides) {
				for (const [i, c] of [edge, black, steel, ink, cyan].entries()) disk(c, 0.37 - i * 0.067, 0.045, s * 0.51, -0.1, 0.39 + i * 0.021);
			}
			for (let i = -1; i < 2; i++) box(lime, 0.045, 0.16 + i * 0.06, 0.055, i * 0.08, -0.09, 0.41);
			break;
		case "uranium":
		case "radium": {
			const glow = kind === "uranium" ? 0x96ff2a : 0xd487ff;
			box(glow, 0.87, 1.14, 0.78, 0, 0, 0, 0.13);
			for (const s of sides) {
				box(ink, 1, 0.2, 0.86, 0, s * 0.52, 0, 0.04);
				box(edge, 0.95, 0.045, 0.89, 0, s * 0.53, 0, 0.014);
			}
			disk(black, 0.35, 0.05, 0, 0, 0.4);
			for (let i = 0; i < 3; i++) add(new THREE.RingGeometry(0.115, 0.305, 12, 1, (i * 2 * Math.PI) / 3, Math.PI / 3), glow, 0, 0, 0.435);
			disk(glow, 0.066, 0.04, 0, 0, 0.43);
			break;
		}
		case "mallet":
			box(ink, 0.18, 1.9, 0.2, 0, -0.14, 0, 0.045);
			box(orange, 0.23, 0.6, 0.24, 0, -0.76, 0, 0.04);
			box(steel, 1.28, 0.72, 0.6, 0, 0.72, 0, 0.09);
			for (const side of sides) box(cyan, 0.18, 0.8, 0.64, side * 0.54, 0.72, 0, 0.04);
			break;
		case "sleep":
			for (const i of [0, 1]) {
				for (const sign of sides) box(cyan, 0.32, 0.075, 0.055, i * 0.44, i * 0.36 + sign * 0.14, 0);
				box(cyan, 0.071, 0.39, 0.055, i * 0.44, i * 0.36, 0, 0, -0.75);
			}
			break;
		case "crest":
			for (const i of [-1, 0, 1]) {
				box(0x96ff2a, 0.21, i ? 0.5 : 0.72, 0.17, i * 0.29, 0, 0, 0.045, -i * 0.42);
				disk(white, 0.055, 0.04, i * 0.29, 0, 0.09);
			}
			break;
		case "wings":
			for (const i of sides)
				for (let j = 0; j < 3; j++) {
					box(0xd487ff, 1.22 - j * 0.2, 0.21, 0.18, i * (0.99 - j * 0.08), 0.32 - j * 0.28, 0, 0.08, i * (0.56 - j * 0.2));
				}
			break;
		case "sword":
		case "saber": {
			const glow = kind === "sword" ? cyan : orange;
			box(ink, 0.21, 0.68, 0.22, 0, -0.86, 0, 0.04);
			for (let i = 0; i < 4; i++) box(glow, 0.22, 0.055, 0.23, 0, -1.12 + i * 0.13, 0, 0.01);
			box(steel, 0.36, 1.47, 0.16, 0, 0.165, 0, 0.035);
			add(new THREE.ConeGeometry(0.19, 0.32, 4), white, 0, 1.04, 0);
			box(glow, 0.18, 1.51, 0.04, 0, 0.18, 0.086);
			box(edge, 0.89, 0.15, 0.29, 0, -0.54, 0, 0.045);
			disk(glow, 0.15, 0.1, 0, -0.54, 0.17, 6);
			break;
		}
		case "builder":
			box(0x197661, 0.74, 0.75, 0.5, 0, -0.16, 0);
			box(0x8f5037, 0.84, 0.69, 0.66, 0, 0.55, 0);
			box(orange, 0.95, 0.28, 0.79, 0, 0.91, 0, 0.03);
			box(0xff9752, 1.1, 0.09, 0.9, 0, 0.78, 0);
			box(ink, 0.8, 0.28, 0.07, 0, 0.54, 0.35);
			for (const s of sides) {
				box(ice, 0.18, 0.12, 0.08, s * 0.19, 0.54, 0.4);
				box(orange, 0.12, 0.64, 0.06, s * 0.24, -0.12, 0.27);
				box(0x203242, 0.3, 0.54, 0.45, s * 0.2, -0.78, 0);
				box(0x773c27, 0.36, 0.19, 0.59, s * 0.2, -0.95, 0);
				box(0x27a888, 0.24, 0.55, 0.4, s * 0.49, -0.13, 0);
				box(orange, 0.25, 0.26, 0.41, s * 0.49, -0.5, 0);
			}
			break;
		case "windigo":
			box(0x25374d, 1.05, 1.34, 0.72, 0, -0.41, 0, 0.3);
			for (const s of sides) {
				box(ink, 0.39, 0.51, 0.55, s * 0.31, -1.145, 0, 0.14);
				box(0x435571, 0.36, 1.21, 0.53, s * 0.64, -0.48, 0, 0.16, s * 0.13);
				box(0xf9e4bf, 0.14, 1, 0.2, s * 0.62, 0.91, 0, 0.06, -s * 0.48);
				box(0xf9e4bf, 0.115, 0.47, 0.15, s * 0.49, 1.1, 0, 0.045, s * 0.18);
				box(0xf9e4bf, 0.12, 0.46, 0.17, s * 0.79, 0.83, 0, 0.05, -s * 1.18);
			}
			box(0xe7dac2, 1.13, 0.89, 0.72, 0, 0.35, 0.3, 0.23);
			box(0xe7dac2, 0.59, 0.53, 0.4, 0, 0.04, 0.57, 0.12);
			for (const s of sides) {
				box(ink, 0.39, 0.28, 0.1, s * 0.265, 0.4, 0.67, 0.1, s * 0.26);
				disk(cyan, 0.081, 0.07, s * 0.255, 0.4, 0.73);
			}
			box(ink, 0.2, 0.14, 0.08, 0, 0.055, 0.79, 0.05);
			break;
		case "blob":
			box(0x82db4d, 1.5, 1.15, 0.9, 0, 0, 0, 0.44);
			for (const s of sides) disk(black, 0.105, 0.08, s * 0.31, 0.04, 0.46);
			box(ink, 0.22, 0.065, 0.07, 0, -0.12, 0.46, 0.025);
			disk(white, 0.09, 0.055, -0.36, 0.32, 0.42);
			break;
		case "cat":
		case "rabbit": {
			const bunny = kind === "rabbit",
				fur = bunny ? 0xffeedb : 0xed8236;
			box(fur, bunny ? 0.85 : 1, 0.8, 0.65, 0, -0.22, 0, 0.27);
			for (const s of sides) {
				box(fur, 0.29, bunny ? 0.74 : 0.45, 0.23, s * 0.33, bunny ? 0.37 : 0.4, 0, 0.12, -s * 0.18);
				box(0xff91b5, 0.14, bunny ? 0.55 : 0.28, 0.1, s * 0.33, bunny ? 0.37 : 0.4, 0.12, 0.06, -s * 0.18);
				box(white, 0.33, 0.22, 0.45, s * 0.28, bunny ? -0.61 : -0.53, 0.15, 0.09);
			}
			box(fur, bunny ? 0.96 : 1.17, 0.77, 0.67, 0, bunny ? -0.12 : 0.035, 0.16, 0.25);
			for (const s of sides) {
				disk(ink, 0.089, 0.08, s * 0.25, bunny ? -0.1 : 0.06, 0.495);
				disk(white, 0.026, 0.05, s * 0.25 - 0.019, bunny ? -0.072 : 0.088, 0.533);
				disk(white, 0.115, 0.08, s * 0.081, bunny ? -0.27 : -0.11, 0.5);
			}
			disk(0x77364f, 0.062, 0.06, 0, bunny ? -0.2 : -0.04, 0.55);
			break;
		}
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
