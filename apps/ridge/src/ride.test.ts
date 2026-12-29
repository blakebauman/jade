import { expect, it } from "vitest";
import { course, finish, Ride, step } from "./ride.ts";
import { across, groundAt, profile } from "./surface.ts";

function start(seed = 42) {
	const events: string[] = [];
	const r = new Ride(seed, (name) => events.push(name));
	r.phase = "riding";
	return { r, events };
}
it("reproduces trails, varying terrain and lines across seeds", () => {
	expect(course(3).features).toEqual(course(3).features);
	expect(course(3).features).not.toEqual(course(4).features);
	expect(course(3).y(100)).not.toBe(course(4).y(100));
});
it("banks a spin only after touchdown and penalizes late spins", () => {
	const { r, events } = start();
	r.press("jump");
	r.press("trick");
	expect(r.score).toBe(0);
	for (let i = 0; i < 88; i++) r.tick();
	expect(events).toEqual(["jump", "trick", "land"]);
	expect(r.score).toBe(250);
	r.keys.clear();
	r.press("jump");
	for (let i = 0; i < 49; i++) r.tick();
	r.press("trick");
	for (let i = 0; i < 40; i++) r.tick();
	expect(r.falls).toBe(1);
	expect(r.score).toBe(250);
});
it("lets a rider clear a log and remount after hitting it", () => {
	for (const jump of [true, false]) {
		const { r } = start();
		const f = r.trail.features[1]!;
		r.d = f.d + 26;
		r.offset = f.side;
		r.speed = 16;
		if (jump) r.press("jump");
		for (let i = 0; i < 180; i++) r.tick();
		expect(r.falls).toBe(jump ? 0 : 1);
		expect(r.score).toBe(jump ? 100 : 0);
		expect(r.speed).toBeGreaterThan(0);
	}
});
it("finishes and pays once across generated mountains, even after crashes", () => {
	for (const seed of [1, 42, 123, 9999]) {
		const { r, events } = start(seed);
		r.press("pedal");
		for (let i = 0; i < 12000; i++) r.tick();
		expect(r.d).toBe(finish);
		expect(events.filter((e) => e === "finish")).toHaveLength(1);
	}
});

it("moves immediately on takeoff and limits freestyle bonuses between gates", () => {
	const { r } = start();
	for (let attempt = 0; attempt < 2; attempt++) {
		r.press("jump");
		r.press("trick");
		for (let i = 0; i < 90; i++) r.tick();
		r.keys.clear();
	}
	expect(r.d).toBeGreaterThan(7);
	expect(r.tricks).toBe(2);
	expect(r.score).toBe(250);
});

it("pays a timed pump once per crest and loads the suspension", () => {
	const { r } = start();
	r.d = r.trail.rollers[0]!;
	r.speed = 14;
	r.press("pedal");
	r.tick();
	expect(r.speed).toBeGreaterThan(16);
	const boosted = r.speed;
	r.keys.clear();
	r.press("pedal");
	for (let i = 0; i < 12; i++) r.tick();
	expect(r.speed).toBeLessThan(boosted + 1);
	expect(r.load).toBeGreaterThan(0.03);
});
it("warns before hazards, allows side clearance and leaves a clear sprint", () => {
	for (const seed of [42, 43, 44, 45]) {
		const { r } = start(seed);
		const rock = r.trail.features[2]!;
		r.d = rock.d + 1;
		r.speed = 22;
		expect(r.next).toEqual(rock);
		expect(r.trail.features.filter((f) => f.d > 630).every((f) => f.obstacle === "clear")).toBe(true);
		r.d = rock.d + 29.95;
		r.offset = -Math.sign(rock.side) * 2;
		r.tick();
		expect(r.falls).toBe(0);
		expect(r.loose).toBe(true);
	}
});
it("lets the tires slip under braking and settles after landing", () => {
	const { r } = start(43);
	r.d = 240;
	r.speed = 25;
	r.press("brake");
	r.press("left");
	for (let i = 0; i < 22; i++) r.tick();
	expect(r.slip).toBeGreaterThan(0.1);
	expect(r.rearTravel).toBeLessThan(r.wheelTravel);
	expect(r.lean).not.toBe(0);
	r.keys.clear();
	r.press("jump");
	for (let i = 0; i < 140 && r.air > 0; i++) r.tick();
	expect(r.impact).toBeGreaterThan(0.2);
	for (let i = 0; i < 9; i++) r.tick();
	expect(r.load).toBeGreaterThan(0.25);
});

it("allows a rider to react to each jump cue at race speed", () => {
	for (let seed = 1; seed <= 32; seed++) {
		for (const delay of [0, 18, 30, 40]) {
			const { r } = start(seed);
			for (const f of r.trail.features.slice(1, 5)) {
				r.d = f.d + 30 - 23 * 0.5099;
				r.speed = 23;
				r.offset = f.side * 1.35;
				r.lateral = r.air = r.vy = 0;
				r.keys.clear();
				expect(r.jumpNow).toBe(true);
				for (let i = 0; i < delay; i++) r.tick();
				r.press("jump");
				for (let i = 0; i < 70 && r.d < f.d + 30; i++) r.tick();
				expect(r.falls).toBe(0);
				expect(r.d).toBeGreaterThanOrEqual(f.d + 30);
			}
		}
	}
});
it("commits to a ramp from the bottom and queues a spin just before the lip", () => {
	const { r, events } = start();
	const f = r.trail.features[5]!;
	r.speed = 20;
	r.d = f.d + 25.45;
	r.offset = f.side * 1.35;
	for (let i = 0; i < 18; i++) r.tick();
	expect(r.ramp).toBeGreaterThan(0.25);
	r.press("trick");
	for (let i = 0; i < 18; i++) r.tick();
	expect(events).toEqual(["jump", "trick"]);
	expect(r.pending).toBe(75);
	for (let i = 0; i < 200 && r.air; i++) r.tick();
	expect(r.score).toBe(325);
});
it("does not snap up onto a ramp when crossing its side", () => {
	const { r } = start();
	const f = r.trail.features[5]!;
	r.speed = 19;
	r.d = f.d + 25;
	r.offset = -Math.sign(f.side) * 2;
	for (let i = 0; i < 16; i++) r.tick();
	r.offset = f.side * 1.35;
	for (let i = 0; i < 24; i++) {
		r.tick();
		expect(r.ramp + r.air).toBe(0);
	}
});

it("keeps a neutral rider near the tread without completing every gate for them", () => {
	let outside = 0,
		grounded = 0,
		missed = 0;
	for (let seed = 42; seed < 74; seed++) {
		const { r } = start(seed);
		r.speed = 12;
		r.press("pedal");
		for (let tick = 0; tick < 10000 && r.phase === "riding"; tick++) {
			if (r.jumpNow) {
				r.press("jump");
				r.keys.delete("jump");
			}
			r.tick();
			if (r.air || r.recovery) continue;
			const { line, left, right } = profile(r.trail, r.d);
			const x = across(r.offset) - line;
			if (x < -left || x > right) outside++;
			grounded++;
		}
		expect(r.d).toBe(finish);
		expect(r.falls).toBe(0);
		missed += r.trail.features.length - r.gates;
	}
	expect(outside / grounded).toBeLessThan(0.1);
	expect(missed).toBeGreaterThan(0);
});
it("lets the player ride past the edge and slows the bike on the shoulder", () => {
	const { r } = start();
	r.d = 670;
	r.speed = 18;
	const { line, right } = profile(r.trail, r.d);
	r.offset = (line + right + 0.7) / across(1);
	const x = r.offset;
	r.press("right");
	for (let i = 0; i < 15; i++) r.tick();
	expect(r.offset).toBeGreaterThan(x);
	expect(r.speed).toBeLessThan(18);
	for (let i = 0; i < 80 && !r.falls; i++) r.tick();
	expect(r.falls).toBe(1);
});
it("keeps the jump ballistic across the sloping shoulder", () => {
	const { r } = start(45);
	r.d = 216;
	r.speed = 21;
	r.offset = -1.3;
	r.press("jump");
	r.press("right");
	const height = () => groundAt(r.trail, r.d, across(r.offset)) + r.air;
	let y = height();
	r.tick();
	let dy = height() - y;
	for (let i = 0; i < 30; i++) {
		y = height();
		r.tick();
		const delta = height() - y;
		expect(delta - dy).toBeCloseTo(-17 * step * step, 9);
		dy = delta;
	}
});
