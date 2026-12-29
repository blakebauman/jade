import { PerspectiveCamera, Scene } from "three";
import { expect, it } from "vitest";
import { Ride } from "./ride.ts";
import { tireSpray } from "./spray.ts";

function setup(seed: number) {
	const ride = new Ride(seed, () => {});
	const camera = new PerspectiveCamera();
	const scene = new Scene();
	const spray = tireSpray(scene, ride.trail, [0xaaaabb, 0xddeeff, 0xffffff]);
	function count() {
		spray.draw(camera);
		return spray.count;
	}
	return { ride, spray, scene, count };
}

it("scales the spray with landing force, caps repeated bursts and clears on reset", () => {
	for (const seed of [42, 43, 44, 45]) {
		const { ride, spray, scene, count } = setup(seed);
		ride.impact = 0.2;
		spray.burst(ride, false);
		const soft = count();
		expect(soft).toBeGreaterThan(0);
		spray.clear();
		ride.impact = 1;
		spray.burst(ride, false);
		expect(count()).toBeGreaterThan(soft);
		for (let i = 0; i < 10; i++) spray.burst(ride, true);
		expect(count()).toBe(80);
		spray.clear();
		expect(count()).toBe(0);
		expect(scene.children.every((mesh) => !mesh.visible)).toBe(true);
	}
});

it("throws more debris under braking and lets it settle while airborne", () => {
	const { ride, spray, count } = setup(42);
	ride.speed = 20;
	for (let i = 0; i < 36; i++) spray.tick(ride);
	const coast = count();
	spray.clear();
	ride.keys.add("brake");
	for (let i = 0; i < 36; i++) spray.tick(ride);
	expect(count()).toBeGreaterThan(coast);
	ride.air = 1;
	for (let i = 0; i < 120; i++) spray.tick(ride);
	expect(count()).toBe(0);
});
