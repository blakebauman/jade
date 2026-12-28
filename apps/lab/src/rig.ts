import { glossy } from "@jade/gloss";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// A telescopic test rig. The head follows the physics anchor.
export function rig() {
	const geometry: T.BufferGeometry[] = [];
	function block(x: number, y: number, z: number, w: number, h: number, c: number, angle = 0) {
		const g = new RoundedBoxGeometry(w, h, 0.14, 1, 0.025);
		g.rotateZ(angle);
		g.translate(x, y, z);
		const color = new T.Color(c);
		const data = new Float32Array(g.getAttribute("position").count * 3);
		for (let i = 0; i < data.length; i += 3) color.toArray(data, i);
		g.setAttribute("color", new T.BufferAttribute(data, 3));
		geometry.push(g);
	}
	const black = 0x14202a,
		steel = 0x637789,
		acid = 0xc3ff36;
	block(0, 25, -0.25, 0.25, 49, black);
	block(-0.04, 25, -0.18, 0.055, 49, steel);
	for (const s of [-1, 1]) {
		block(s * 0.29, 25, -0.3, 0.07, 49, black);
		block(s * 0.29, 1, -0.12, 0.14, 1, steel);
		block(s * 0.29, 0.84, 0, 0.17, 0.7, black);
		block(s * 0.6, 0.29, 0, 0.22, 0.5, steel);
		block(s * 0.59, 0.04, 0.08, 0.18, 0.34, black, s * 0.26);
		block(s * 0.57, 0.17, 0.19, 0.08, 0.08, 0xffffff);
	}
	block(0, 0.66, 0, 0.74, 0.43, steel);
	block(0, 0.6, 0.09, 0.77, 0.25, black);
	block(0, 0.62, 0.14, 0.36, 0.064, 0x54ffff);
	block(0, 0.3, 0.1, 1.13, 0.42, black);
	block(0, 0.31, 0.19, 1.06, 0.25, acid);
	for (let i = -2; i <= 2; i++) block(i * 0.2, 0.31, 0.23, 0.097, 0.29, black, -0.48);
	block(0, 0.075, 0.15, 0.84, 0.08, 0x71ffff);
	const mesh = new T.Mesh(
		mergeGeometries(geometry),
		glossy(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.12, roughness: 0.4 })),
	);
	for (const g of geometry) g.dispose();
	return mesh;
}
