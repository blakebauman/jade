import { expect, it } from "vitest";
import { Ride } from "./ride.ts";
import { ratchet, wheelMix } from "./sound.ts";

it("makes a seamless 24-tooth revolution at browser audio rates", () => {
	for (const rate of [44100, 48000]) {
		const data = ratchet(rate);
		expect(data[0]).toBe(0);
		expect(data.at(-1)).toBe(0);
		let hits = 0;
		for (let i = 1; i < data.length; i++) if (data[i - 1] === 0 && data[i] !== 0) hits++;
		expect(hits).toBe(24);
	}
});
it("matches freehub engagement to the cranks and drops tire contact in flight", () => {
	const r = new Ride(42, () => {});
	r.speed = 14;
	const coast = wheelMix(r);
	expect(coast.hub).toBeGreaterThan(0);
	r.keys.add("pedal");
	expect(wheelMix(r).hub).toBe(0);
	r.manual = 1;
	expect(wheelMix(r).hub).toBeGreaterThan(0);
	expect(wheelMix(r).roll).toBeLessThan(coast.roll);
	r.air = 1;
	r.slip = 1;
	expect(wheelMix(r).roll).toBe(0);
	expect(wheelMix(r).scrub).toBe(0);
	expect(wheelMix(r).hub).toBeGreaterThan(0);
});
it("slows the ratchet under rear wheel slip while wind follows ground speed", () => {
	const r = new Ride(44, () => {});
	r.speed = 10;
	const slow = wheelMix(r);
	r.speed = 24;
	const fast = wheelMix(r);
	expect(fast.wind).toBeGreaterThan(slow.wind);
	expect(fast.speedRatio).toBeGreaterThan(slow.speedRatio);
	r.keys.add("brake");
	r.slip = 0.8;
	const skid = wheelMix(r);
	expect(skid.wind).toBe(fast.wind);
	expect(skid.speedRatio).toBeLessThan(fast.speedRatio);
	expect(skid.scrub).toBeGreaterThan(fast.scrub);
	expect(skid.roll).toBeLessThan(fast.roll);
});
