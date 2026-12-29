import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const lime = 0xceff19,
	black = 0x131620,
	rubber = 0x202028,
	carbon = 0x34354a,
	chrome = 0xb6bfd6,
	white = 0xfafffa,
	violet = 0x834afa;
const V = T.Vector3;
const up = new V(0, 1, 0);
const tau = 2 * Math.PI;
type Point = [number, number, number];

// Bake the colours and details of each rigid assembly into a single draw.
class Part {
	pieces: T.BufferGeometry[] = [];
	add(g: T.BufferGeometry, c: number) {
		const color = new T.Color(c);
		const attr = new T.BufferAttribute(new Float32Array(g.getAttribute("position").count * 3), 3);
		for (let i = 0; i < attr.count; i++) attr.setXYZ(i, color.r, color.g, color.b);
		g.setAttribute("color", attr);
		this.pieces.push(g);
	}
	oval(c: number, p: Point, w: number, h: number, d: number) {
		this.add(new T.SphereGeometry(1, 12, 8).scale(w, h, d).translate(...p), c);
	}
	box(c: number, p: Point, w: number, h: number, d: number, z = 0, x = 0) {
		this.add(
			new T.BoxGeometry(w, h, d)
				.rotateZ(z)
				.rotateX(x)
				.translate(...p),
			c,
		);
	}
	tube(c: number, a: Point, b: Point, r: number, t = r) {
		const start = new V(...a),
			end = new V(...b),
			delta = end.clone().sub(start);
		const mid = start.lerp(end, 0.5);
		this.add(
			new T.CylinderGeometry(t, r, delta.length(), 10)
				.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, delta.normalize()))
				.translate(mid.x, mid.y, mid.z),
			c,
		);
	}
	ring(c: number, r: number, t: number, x = 0, arc = tau, spin = 0) {
		this.add(
			new T.TorusGeometry(r, t, 8, Math.ceil((48 * arc) / tau), arc)
				.rotateZ(spin)
				.rotateY(Math.PI / 2)
				.translate(x, 0, 0),
			c,
		);
	}
	bake(parent: T.Object3D, mat: T.Material) {
		const mesh = new T.Mesh(mergeGeometries(this.pieces), mat);
		mesh.castShadow = true;
		parent.add(mesh);
		return mesh;
	}
}

const axle = 0.37;
const bb: Point = [0, 0.36, 0.14];
const bar: Point = [0, 1.02, -0.4];

export { axle, bar, bb, black, carbon, chrome, lime, Part, type Point, rubber, tau, violet, white };
