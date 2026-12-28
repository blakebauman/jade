import { FINISH, glossy } from "@jade/gloss";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import helmetUrl from "./assets/models/helmet.webp?url";

const armor = glossy(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.28, roughness: 0.46 }), FINISH.satin);
const power = new THREE.MeshBasicMaterial({ vertexColors: true });
// The visor already carries studio lighting. Keep the eyes bright even when the bot tumbles.
const face = glossy(
	new THREE.MeshLambertMaterial({ color: 0x5a5a5a, emissive: 0xffffff, emissiveIntensity: 0.72, alphaTest: 0.35, alphaToCoverage: true }),
	FINISH.satin,
);
export const helmetReady = new THREE.TextureLoader().loadAsync(helmetUrl).then((texture) => {
	texture.colorSpace = THREE.SRGBColorSpace;
	face.map = face.emissiveMap = texture;
	face.needsUpdate = true;
});

const ceramic = 0xffdfaa,
	pearl = 0xb1916a,
	alloy = 0x9d562b,
	carbon = 0x233337,
	rubber = 0x080f16,
	brass = 0xe99b44;
const aqua = 0x14f6dd,
	core = 0xc2fff6;
const sides = [-1, 1];

// The model cache clones each rigid segment. Bake the enamel, gaskets and fasteners
// into a single surface per segment, leaving only the visor or LEDs on a second draw.
export function robot(kind: string) {
	const group = new THREE.Group();
	group.name = kind;
	const panels: THREE.BufferGeometry[] = [],
		lamps: THREE.BufferGeometry[] = [];
	function fit(geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number, angle = 0) {
		const g = geometry.index ? geometry.toNonIndexed() : geometry;
		g.rotateZ(angle).translate(x, y, z);
		const n = g.getAttribute("position").count;
		const colors = new Float32Array(3 * n);
		const paint = new THREE.Color(color);
		for (let i = 0; i < n; i++) paint.toArray(colors, i * 3);
		g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
		(color === aqua || color === core ? lamps : panels).push(g);
	}
	function plate(color: number, w: number, h: number, d: number, x: number, y: number, z: number, r = 0, angle = 0) {
		fit(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d), color, x, y, z, angle);
	}
	function hub(color: number, r: number, d: number, x: number, y: number, z: number, n = 16) {
		fit(new THREE.CylinderGeometry(r, r, d, n).rotateX(Math.PI / 2), color, x, y, z);
	}
	function fastener(x: number, y: number, z: number) {
		hub(carbon, 0.019, 0.009, x, y, z, 8);
		hub(pearl, 0.011, 0.01, x, y, z + 0.003, 6);
	}

	if (kind === "head") {
		const helmet = new RoundedBoxGeometry(0.7, 0.62, 0.53, 4, 0.14);
		const position = helmet.getAttribute("position"),
			uv = helmet.getAttribute("uv");
		// Project from the front so the eyes do not wrap around the cheek bevel.
		for (let i = 0; i < position.count; i++) uv.setXY(i, 0.5 + position.getX(i) / 0.7, 0.5 + position.getY(i) / 0.62);
		group.add(new THREE.Mesh(helmet, face));
		for (const s of sides) {
			plate(carbon, 0.08, 0.255, 0.22, s * 0.329, 0, 0, 0.035);
			plate(alloy, 0.063, 0.205, 0.19, s * 0.346, 0, 0.034, 0.026);
			plate(brass, 0.043, 0.132, 0.095, s * 0.357, 0, 0.092, 0.014);
			for (const y of [-0.028, 0.028]) plate(rubber, 0.027, 0.011, 0.014, s * 0.358, y, 0.137);
		}
	} else if (kind === "torso") {
		// Telescoping neck, recessed shoulder rail and flexible spinal bellows.
		plate(carbon, 0.32, 0.18, 0.24, 0, 0.42, 0, 0.04);
		plate(alloy, 0.36, 0.035, 0.265, 0, 0.433, 0, 0.012);
		plate(rubber, 0.96, 0.142, 0.15, 0, 0.27, 0, 0.04);
		plate(carbon, 0.49, 0.82, 0.34, 0, -0.016, 0, 0.098);
		for (let i = 0; i < 3; i++) {
			const y = -0.142 - i * 0.054;
			plate(alloy, 0.422, 0.032, 0.392, 0, y, 0, 0.013);
			plate(pearl, 0.192, 0.011, 0.01, 0, y + 0.008, 0.196);
		}
		for (const s of sides) {
			plate(carbon, 0.168, 0.18, 0.21, s * 0.19, -0.41, 0, 0.035);
			plate(alloy, 0.078, 0.14, 0.175, s * 0.406, 0.27, 0, 0.019);
			plate(brass, 0.066, 0.251, 0.247, s * 0.344, 0.224, 0, 0.027, -s * 0.08);
			plate(brass, 0.049, 0.185, 0.058, s * 0.234, -0.184, 0.145, 0.019, -s * 0.18);
		}
		// Taper the breastplate towards the waist. A dark inner rim separates
		// the two ceramic shoulder plates from the lens housing.
		const chest = new RoundedBoxGeometry(0.72, 0.494, 0.42, 2, 0.114);
		const pos = chest.getAttribute("position");
		for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) * (0.914 + 0.37 * pos.getY(i)));
		fit(chest, pearl, 0, 0.153, 0);
		for (const s of sides) {
			plate(ceramic, 0.186, 0.392, 0.135, s * 0.218, 0.177, 0.168, 0.066, -s * 0.182);
			fastener(s * 0.261, 0.3, 0.234);
			for (let i = 0; i < 3; i++) plate(carbon, 0.06, 0.016, 0.011, s * (0.234 - i * 0.008), 0.144 - i * 0.036, 0.236, 0, s * 0.26);
		}
		hub(carbon, 0.19, 0.065, 0, 0.157, 0.22, 32);
		hub(alloy, 0.161, 0.044, 0, 0.157, 0.24, 32);
		hub(rubber, 0.142, 0.044, 0, 0.157, 0.249, 32);
		for (let i = 0; i < 8; i++) {
			const a = (i * Math.PI) / 4;
			// Brass compass points around the luminous core echo the carved mask.
			const spoke = i % 2 === 0;
			plate(spoke ? brass : ceramic, 0.024, spoke ? 0.065 : 0.028, 0.014, -0.167 * Math.sin(a), 0.157 + 0.167 * Math.cos(a), 0.266, 0, a);
		}
		hub(aqua, 0.115, 0.028, 0, 0.157, 0.27, 12);
		hub(carbon, 0.086, 0.018, 0, 0.157, 0.28, 12);
		hub(core, 0.061, 0.015, 0, 0.157, 0.287, 6);
		plate(ceramic, 0.607, 0.17, 0.42, 0, -0.357, 0, 0.064);
		plate(carbon, 0.202, 0.104, 0.046, 0, -0.351, 0.211, 0.019);
		for (const x of [-0.051, 0, 0.051]) plate(aqua, 0.031, 0.049, 0.011, x, -0.351, 0.234);
		for (const s of sides) fastener(s * 0.206, -0.353, 0.21);
	} else {
		const leg = kind === "leg",
			w = leg ? 0.315 : 0.252,
			half = leg ? 0.36 : 0.325;
		plate(carbon, w * 0.58, half * 1.77, 0.18, 0, 0, 0, 0.045);
		plate(ceramic, w, 0.248, 0.275, 0, half - 0.125, 0, 0.079);
		plate(leg ? pearl : brass, w * 0.8, 0.058, 0.024, 0, half - 0.111, 0.133, 0.012);
		if (!leg) plate(carbon, 0.062, 0.024, 0.012, 0, half - 0.111, 0.146);
		// Exposed joint and a recessed hex socket above the cuff.
		hub(rubber, w * 0.405, 0.264, 0, 0.012, 0);
		hub(alloy, w * 0.31, 0.025, 0, 0.012, 0.134);
		hub(carbon, w * 0.19, 0.015, 0, 0.012, 0.146, 6);
		hub(brass, w * 0.092, 0.012, 0, 0.012, 0.152, 6);
		plate(pearl, w * 0.91, 0.185, 0.243, 0, -0.166, 0, 0.052);
		plate(ceramic, w * 0.77, 0.126, 0.052, 0, -0.168, 0.118, 0.021);
		plate(leg ? carbon : brass, w * 0.77, 0.036, 0.028, 0, -0.143, 0.142, 0.009);
		plate(rubber, w, leg ? 0.14 : 0.113, 0.304, 0, -half + 0.069, 0.02, 0.049);
		if (leg) {
			plate(alloy, w * 0.93, 0.081, 0.092, 0, -half + 0.087, 0.167, 0.031);
			for (const x of [-0.087, 0, 0.087]) plate(carbon, 0.052, 0.038, 0.029, x, -half + 0.023, 0.172);
		} else {
			for (const x of [-0.073, 0, 0.073]) plate(alloy, 0.062, 0.081, 0.046, x, -half + 0.064, 0.171, 0.016);
		}
	}
	group.add(new THREE.Mesh(mergeGeometries(panels), armor));
	if (lamps.length) group.add(new THREE.Mesh(mergeGeometries(lamps), power));
	return group;
}
