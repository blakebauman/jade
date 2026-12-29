import * as T from "three";
import type { Ride } from "./ride.ts";
import { across, groundAt } from "./surface.ts";

// Only the last few metres of the rear tire print can enter the chase camera.
// Reuse a short strip of quads, breaking the line when contact is lost.
export function tirePrint(scene: T.Scene, snow: boolean) {
	const capacity = 48;
	const geo = new T.BufferGeometry();
	const points = new T.BufferAttribute(new Float32Array(capacity * 18), 3).setUsage(T.DynamicDrawUsage);
	geo.setAttribute("position", points);
	geo.setDrawRange(0, 0);
	const strip = new T.Mesh(
		geo,
		new T.MeshBasicMaterial({
			color: snow ? 0x416d87 : 0x462114,
			transparent: true,
			opacity: snow ? 0.35 : 0.48,
			side: T.DoubleSide,
			depthWrite: false,
			polygonOffset: true,
			polygonOffsetFactor: -1,
			polygonOffsetUnits: -1,
		}),
	);
	strip.material.forceSinglePass = true;
	strip.frustumCulled = false;
	scene.add(strip);
	let cursor = 0,
		count = 0,
		lastD = -1;
	const a = new T.Vector3(),
		b = new T.Vector3(),
		c = new T.Vector3(),
		e = new T.Vector3();
	return (r: Ride) => {
		const t = r.trail;
		if (r.d < lastD || !r.d) {
			count = cursor = 0;
			geo.setDrawRange(0, 0);
			lastD = -1;
		}
		if (r.air || r.ramp || r.recovery > 0 || r.speed < 5 || Math.abs(r.offset) > 3.8 || (!snow && r.slip < 0.18 && !r.keys.has("brake"))) {
			lastD = -1;
			return;
		}
		if (lastD >= 0 && r.d - lastD < 0.24) return;
		const d = r.d - 0.605,
			offset = across(r.offset - (0.605 * r.lateral) / r.speed);
		const x = t.x(d) + offset;
		const w = 0.054 + 0.067 * r.slip;
		c.set(x - w, groundAt(t, d, offset - w) + 0.027, -d);
		e.set(x + w, groundAt(t, d, offset + w) + 0.027, -d);
		if (lastD >= 0 && r.d - lastD < 1.5) {
			const i = cursor * 6;
			points.setXYZ(i, a.x, a.y, a.z);
			points.setXYZ(i + 1, b.x, b.y, b.z);
			points.setXYZ(i + 2, c.x, c.y, c.z);
			points.setXYZ(i + 3, c.x, c.y, c.z);
			points.setXYZ(i + 4, b.x, b.y, b.z);
			points.setXYZ(i + 5, e.x, e.y, e.z);
			points.needsUpdate = true;
			count = Math.min(capacity, count + 1);
			geo.setDrawRange(0, count * 6);
			cursor = (cursor + 1) % capacity;
		}
		lastD = r.d;
		a.copy(c);
		b.copy(e);
	};
}
