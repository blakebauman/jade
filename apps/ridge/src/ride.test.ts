import { expect, it } from "vitest";
import { biomeFor, biomeSeed, biomes, course, finish, Ride, step } from "./ride.ts";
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

// The off-trail rate is measured across 32 full rides at 120 Hz. Allow for shared CI runners.
it("keeps a neutral rider near the tread without completing every gate for them", { timeout: 20_000 }, () => {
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

it("lets the same rider choose the regular trail or a drop, paying on landing only", () => {
	for (const seed of [42, 43, 44, 45]) {
		for (const takeDrop of [false, true]) {
			const { r, events } = start(seed);
			const drop = r.trail.drops[1]!;
			r.d = drop.d - 17;
			r.speed = 22;
			r.press("pedal");
			const steer = drop.side > 0 ? "right" : "left";
			if (takeDrop) r.press(steer);
			for (let i = 0; i < 120 && r.d < drop.d; i++) {
				if (i === 54) r.keys.delete(steer);
				r.tick();
			}
			expect(r.d).toBeGreaterThanOrEqual(drop.d);
			expect(r.score).toBe(0);
			expect(r.pending).toBe(takeDrop ? 150 : 0);
			expect(r.air > 0).toBe(takeDrop);
			for (let i = 0; i < 160 && r.air; i++) r.tick();
			expect(r.falls).toBe(0);
			expect(r.pending).toBe(0);
			expect(r.score).toBe(takeDrop ? 150 : 0);
			expect(events.filter((e) => e === "land")).toHaveLength(takeDrop ? 1 : 0);
		}
	}
});

it("clears a drop bonus on a crash and does not award it for jumping over the lip", () => {
	for (const jump of [false, true]) {
		const { r } = start(42);
		const drop = r.trail.drops[0]!;
		r.d = drop.d - 0.05;
		r.speed = 20;
		r.offset = (drop.side * 1.6) / across(1);
		if (jump) r.press("jump");
		r.tick();
		expect(r.pending).toBe(jump ? 0 : 150);
		if (!jump) r.crash("Off trail");
		for (let i = 0; i < 130 && (r.air || r.recovery > 0); i++) r.tick();
		expect(r.score).toBe(0);
		expect(r.pending).toBe(0);
	}
});

it("banks a 12 m manual on set-down only once between gates", () => {
	const { r } = start();
	r.speed = 18;
	for (let i = 0; i < 2; i++) {
		r.press("manual");
		for (let tick = 0; tick < 108; tick++) r.tick();
		expect(r.manualDistance).toBeGreaterThan(12);
		expect(r.score).toBe(i * 50);
		r.keys.delete("manual");
		for (let tick = 0; tick < 18; tick++) r.tick();
		expect(r.score).toBe(50);
		expect(r.manuals).toBe(1);
	}
});
it("prevents manual bonuses from a hop, a crash, or a short lift", () => {
	for (const action of ["jump", "crash", "brake"]) {
		const { r } = start();
		r.speed = 18;
		r.press("manual");
		for (let i = 0; i < (action === "brake" ? 34 : 110); i++) r.tick();
		if (action === "crash") r.crash("Off trail");
		else r.press(action === "jump" ? "jump" : "brake");
		for (let i = 0; i < 40; i++) r.tick();
		expect(r.manual).toBe(0);
		expect(r.score).toBe(0);
	}
});
it("scores a straightened whip and scrubs speed for a sideways landing", () => {
	const speeds = [];
	for (const hold of [false, true]) {
		const { r } = start();
		r.speed = 16;
		r.press("jump");
		r.press("left");
		for (let i = 0; i < 30; i++) r.tick();
		expect(r.whipReady).toBe(true);
		expect(r.score).toBe(0);
		if (!hold) r.keys.delete("left");
		for (let i = 0; i < 140 && r.air; i++) r.tick();
		expect(r.air).toBe(0);
		expect(r.falls).toBe(0);
		expect(r.whips).toBe(hold ? 0 : 1);
		expect(r.score).toBe(hold ? 0 : 100);
		speeds.push(r.speed);
	}
	expect(speeds[0]).toBeGreaterThan(speeds[1]!);
});
it("does not count a steered spin as a whip too", () => {
	const { r } = start();
	r.speed = 16;
	r.press("jump");
	r.press("right");
	r.press("trick");
	for (let i = 0; i < 140 && r.air; i++) r.tick();
	expect(r.tricks).toBe(1);
	expect(r.whips).toBe(0);
	expect(r.score).toBe(250);
});

it("slides the rear outside a braked turn and regains grip on release", () => {
	const { r } = start();
	r.d = 670;
	r.speed = 22;
	r.press("brake");
	for (let i = 0; i < 5; i++) r.tick();
	expect(r.drift).toBe(0);
	r.press("right");
	for (let i = 0; i < 24; i++) r.tick();
	expect(r.drift).toBeLessThan(-0.08);
	expect(r.rearTravel).toBeLessThan(r.wheelTravel);
	r.keys.clear();
	for (let i = 0; i < 36; i++) r.tick();
	expect(Math.abs(r.drift)).toBeLessThan(0.02);
	expect(r.phase).toBe("riding");
});

it("times the drop release cue for both sides and leaves the lower route optional", () => {
	for (const seed of [42, 43, 44, 45]) {
		for (const index of [0, 1]) {
			const { r } = start(seed);
			const drop = r.trail.drops[index]!;
			r.speed = 23;
			r.d = drop.d - 19;
			r.press("pedal");
			const cue = r.dropApproach!;
			expect(cue).toBeDefined();
			expect(cue.release).toBe(false);
			r.press(cue.side);
			for (let i = 0; i < 100 && !r.dropApproach?.release; i++) r.tick();
			expect(r.dropApproach?.release).toBe(true);
			for (let i = 0; i < 12; i++) r.tick();
			r.keys.delete(cue.side);
			expect(r.dropApproach?.release).toBe(false);
			for (let i = 0; i < 120 && r.d < drop.d; i++) r.tick();
			expect(r.pending, `${seed} / ${index}`).toBe(150);
			expect(r.dropApproach).toBeUndefined();
			for (let i = 0; i < 170 && r.air; i++) r.tick();
			expect(r.falls, `${seed} / ${index}`).toBe(0);
			expect(r.pending).toBe(0);
		}
	}
});

it("lands the sprint drop after approaching from the opposite gate in Sedona", () => {
	for (const delay of [12, 18, 24]) {
		const { r } = start(45);
		const drop = r.trail.drops[1]!;
		r.d = drop.d - 30;
		r.speed = 25;
		r.offset = 0.85;
		r.press("pedal");
		r.press("left");
		for (let i = 0; i < 120 && !r.dropApproach?.release; i++) r.tick();
		for (let i = 0; i < delay; i++) r.tick();
		r.keys.delete("left");
		for (let i = 0; i < 140 && r.d < drop.d; i++) r.tick();
		expect(r.pending).toBe(150);
		for (let i = 0; i < 180 && r.air; i++) r.tick();
		expect(r.falls, String(delay)).toBe(0);
		expect(r.pending).toBe(0);
	}
});

it("keeps biome switches within four digits even on the first and last trails", () => {
	for (const seed of [1, 2, 3, 4, 5, 42, 9996, 9997, 9998, 9999]) {
		for (const biome of biomes) {
			const next = biomeSeed(seed, biome);
			expect(next).toBeGreaterThanOrEqual(1);
			expect(next).toBeLessThanOrEqual(9999);
			expect(biomeFor(next)).toBe(biome);
			if (biomeFor(seed) === biome) expect(next).toBe(seed);
		}
	}
});

it("rewards crest timing more than a late pedal stroke", () => {
	function pump(offset: number) {
		const { r } = start();
		r.d = r.trail.rollers[0]! + offset;
		r.speed = 14;
		r.press("pedal");
		r.tick();
		return r;
	}
	const onTime = pump(0),
		late = pump(4);
	expect(onTime.notice).toBe("Perfect pump");
	expect(onTime.speed).toBeGreaterThan(late.speed + 0.8);
	expect(onTime.pump).toBeGreaterThan(late.pump);
});
