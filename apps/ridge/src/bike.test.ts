import { Group, Vector3 } from "three";
import { expect, it } from "vitest";
import { makeBike } from "./bike.ts";
import { axle } from "./parts.ts";

it("keeps both wheels grounded and the shock anchored through compression and rebound", () => {
	const frame = new Group();
	const bike = makeBike(frame);
	const { front, rear, shock } = bike;
	const mount = () => shock.localToWorld(new Vector3(0, 1, 0));
	const fixed = mount();
	const extended = shock.scale.y;
	for (const load of [0, 0.1, 0.5, 0.75, 1, 0.75, 0.5, 0.1, 0]) {
		frame.position.y = -bike.update(3, load);
		for (const wheel of [front, rear]) {
			expect(wheel.getWorldPosition(new Vector3()).y).toBeCloseTo(axle);
			expect(wheel.rotation.x).toBeCloseTo(-3 / axle);
		}
		expect(mount().y - frame.position.y).toBeCloseTo(fixed.y);
		expect(mount().z).toBeCloseTo(fixed.z);
		if (load > 0) expect(shock.scale.y).toBeLessThan(extended);
		else expect(shock.scale.y).toBeCloseTo(extended);
	}
});

it("turns both grips and the front wheel around one inclined steering axis while pedaling", () => {
	const frame = new Group();
	const bike = makeBike(frame);
	const left = new Vector3(),
		right = new Vector3(),
		hub = new Vector3();
	for (const steer of [-0.42, -0.2, 0, 0.25, 0.42]) {
		for (const load of [0, 0.5, 1]) {
			const phase = -1.41;
			frame.position.y = -bike.update(8, load, steer, phase);
			bike.grip(-1, left);
			bike.grip(1, right);
			const across = right.clone().sub(left);
			expect(across.length()).toBeCloseTo(0.696, 6);
			const wheelAxis = new Vector3(1, 0, 0).applyQuaternion(bike.front.quaternion).applyQuaternion(bike.steering.quaternion);
			expect(across.normalize().dot(wheelAxis)).toBeCloseTo(1, 6);
			expect(Math.sign(across.z)).toBe(Math.sign(steer));
			bike.front.getWorldPosition(hub);
			expect(hub.y).toBeCloseTo(axle, 6);
			expect(hub.x).toBeCloseTo(0, 6);
			const forkEnd = bike.fork.localToWorld(new Vector3(0, axle, -0.605));
			expect(forkEnd.distanceTo(hub)).toBeCloseTo(0, 6);
			expect(bike.drive.rotation.x).toBe(phase);
		}
	}
});
