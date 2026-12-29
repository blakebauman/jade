import * as T from "three";
import { atTime, duration, type Run } from "./pace.ts";
import { axle, bar, bb, Part, type Point } from "./parts.ts";
import { halfWheelbase, manualAngle, type Ride } from "./ride.ts";
import { across, groundAt, groundPitch } from "./surface.ts";

// A single translucent silhouette keeps the rival distinct from the live rider.
export function ghost(scene: T.Scene) {
	const model = new Part();
	const ice = 0xc6fffc,
		kit = 0x7961ff;
	for (const z of [-halfWheelbase, halfWheelbase]) {
		model.add(new T.TorusGeometry(0.33, 0.041, 6, 28).rotateY(Math.PI / 2).translate(0, axle, z), ice);
		model.tube(ice, [0, axle, z], z < 0 ? bar : bb, 0.033);
	}
	model.tube(ice, bb, bar, 0.035);
	model.tube(ice, [0, 0.37, halfWheelbase], [0, 0.74, 0.22], 0.024);
	model.tube(ice, [0, 0.74, 0.22], bar, 0.031);
	model.tube(ice, [0, 0.74, 0.22], bb, 0.033);
	model.tube(ice, [-0.37, 1.02, -0.4], [0.37, 1.02, -0.4], 0.022);
	model.tube(kit, [0, 1, 0.2], [0, 1.38, -0.22], 0.152, 0.213);
	model.oval(ice, [0, 1.56, -0.34], 0.16, 0.17, 0.2);
	model.box(kit, [0, 1.62, -0.48], 0.32, 0.035, 0.23);
	for (const s of [-1, 1]) {
		const knee: Point = [0.17 * s, 0.69, -0.13 + 0.07 * s],
			elbow: Point = [0.36 * s, 1.12, -0.1];
		model.tube(kit, [0.1 * s, 1, 0.19], knee, 0.109, 0.086);
		model.tube(ice, knee, [0.145 * s, 0.4, 0.14 + 0.17 * s], 0.076, 0.045);
		model.tube(kit, [0.17 * s, 1.34, -0.2], elbow, 0.08, 0.057);
		model.tube(ice, elbow, [0.34 * s, 1.02, -0.4], 0.06, 0.045);
	}
	const material = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
	const mesh = model.bake(scene, material);
	mesh.castShadow = false;
	mesh.visible = false;
	return (r: Ride, run?: Run) => {
		mesh.visible = false;
		if (!run || r.phase !== "riding" || r.time >= duration(run)) return;
		const { d, offset, height, lean, yaw, manual } = atTime(run, r.time);
		const gap = d - r.d;
		if (gap < 1.5 || gap > 34) return;
		const t = r.trail;
		mesh.visible = true;
		const lift = manual * manualAngle;
		mesh.position.set(
			t.x(d) + across(offset),
			groundAt(t, d, across(offset)) + height + halfWheelbase * Math.sin(lift) + axle * (1 - Math.cos(lift)),
			-d,
		);
		mesh.rotation.set(Math.atan(groundPitch(t, d, across(offset))) + lift, -Math.atan(t.slope(d)) + yaw, -lean, "YXZ");
		material.opacity = 0.52 * T.MathUtils.smoothstep(gap, 1.5, 4) * (1 - T.MathUtils.smoothstep(gap, 26, 34));
	};
}
