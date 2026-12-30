import { expect, test } from "vitest";
import { town } from "./bot.ts";
import { at, type City, day, newCity } from "./city.ts";
import { CIVIC, DEBT_DAYS, KIND, LOAN, RANKS, SIZE, ZONE } from "./data.ts";
import { type Ask, borrow, perform, plan, undo } from "./plan.ts";
import { ceiling, needs, output, refresh, run } from "./rules.ts";

const make = () => {
	const c = newCity(7);
	refresh(c);
	return c;
};
const go = (c: City, ask: Ask) => {
	const { plan: p, done } = perform(c, ask);
	expect(done, p.why).toBeTruthy();
	return done!;
};
const spot = (x: number, y: number) => ({ x, y });
/** The district the first goals ask for. */
function starter(c = make()) {
	go(c, { do: "homes", from: spot(29, 20), to: spot(30, 25) });
	go(c, { do: "build", type: "wind", at: spot(32, 26) });
	go(c, { do: "works", from: spot(32, 19), to: spot(33, 23) });
	go(c, { do: "shops", from: spot(29, 16), to: spot(30, 19) });
	return c;
}
const count = (c: City, kind: number, level = 1) => c.kind.reduce((n, k, i) => n + (k === kind && c.level[i]! >= level ? 1 : 0), 0);

test("the first district fills up and earns money within a minute of play", () => {
	const c = starter();
	run(c, 60);
	expect(c.totals.people).toBeGreaterThan(40);
	expect(count(c, KIND.shops)).toBeGreaterThan(0);
	expect(c.ledger.homes).toBeGreaterThan(0);
	expect(c.over).toBe(false);
});

test("nobody moves in without a road or without power", () => {
	const c = make();
	go(c, { do: "homes", from: spot(29, 20), to: spot(30, 25) });
	run(c, 20);
	expect(count(c, KIND.homes)).toBe(0);
	expect(needs(c, at(30, 22))).toContain("Needs power");
	const far = make();
	go(far, { do: "build", type: "wind", at: spot(32, 26) });
	go(far, { do: "homes", from: spot(22, 22), to: spot(24, 24) });
	run(far, 20);
	expect(count(far, KIND.homes)).toBe(0);
	expect(needs(far, at(23, 23))).toContain("Needs a road close by");
});

test("losing power empties a district, and its buildings fall", () => {
	const c = starter();
	run(c, 60);
	const people = c.totals.people;
	go(c, { do: "clear", from: spot(32, 26), to: spot(32, 26) });
	run(c, 40);
	expect(c.totals.dark).toBeGreaterThan(0);
	expect(c.totals.people).toBeLessThan(people / 2);
});

test("not enough power leaves the far end dark and lights the near end", () => {
	const c = make();
	go(c, { do: "build", type: "wind", at: spot(32, 26) });
	go(c, { do: "homes", from: spot(29, 2), to: spot(30, 26) });
	for (let i = 0; i < SIZE; i++) if (c.kind[i] === KIND.homes) Object.assign(c.level, { [i]: 3 });
	refresh(c);
	expect(c.totals.used).toBeGreaterThan(c.totals.made);
	expect(c.power[at(30, 25)]).toBe(1);
	expect(c.power[at(30, 3)]).toBe(0);
});

test("works smoke lowers land value and happiness next door, and a park brings some back", () => {
	const base = starter();
	run(base, 60);
	const near = at(30, 25);
	const smoky = structuredClone(base);
	for (let i = 0; i < SIZE; i++)
		if (smoky.kind[i] === KIND.works) {
			smoky.level[i] = 3;
			smoky.fill[i] = 255;
		}
	run(smoky, 6);
	run(base, 6);
	expect(smoky.smoke[near]).toBeGreaterThan(base.smoke[near]!);
	expect(smoky.value[near]).toBeLessThan(base.value[near]!);
	expect(smoky.happy[near]).toBeLessThan(base.happy[near]!);
	const parked = structuredClone(smoky);
	go(parked, { do: "build", type: "park", at: spot(30, 26) });
	run(parked, 6);
	run(smoky, 6);
	expect(parked.value[near]).toBeGreaterThan(smoky.value[near]!);
});

test("high taxes earn more at first and then drive people out", () => {
	const c = town(7, 60);
	const high = structuredClone(c);
	Object.assign(high.tax, { homes: 20, shops: 20, works: 20 });
	run(high, 1);
	expect(high.ledger.homes).toBeGreaterThan(c.ledger.homes * 1.5);
	run(high, 90);
	run(c, 90);
	expect(high.totals.happy).toBeLessThan(c.totals.happy);
	expect(high.totals.people).toBeLessThan(c.totals.people * 0.9);
});

test("the books add up", () => {
	const c = town(7, 80);
	const l = c.ledger;
	expect(l.net).toBeCloseTo(l.homes + l.shops + l.works - l.roads - l.services - l.power - l.care - l.loan, 6);
	expect(l.power).toBe(c.built.filter((b) => CIVIC[b.type].power > 0).reduce((n, b) => n + CIVIC[b.type].upkeep, 0));
});

test("growing taller takes services", () => {
	const c = starter();
	run(c, 60);
	const i = c.kind.findIndex((k, n) => k === KIND.homes && c.level[n]! > 0);
	c.level[i] = 2;
	c.value[i] = 90;
	expect(ceiling(c, i, "homes")).toMatchObject({ level: 2, wants: "a Learning campus nearby" });
	c.school[i] = 80;
	expect(ceiling(c, i, "homes").level).toBeGreaterThan(2);
});

test("undo puts back the tiles and the money, whatever was done", () => {
	const c = starter();
	const facts = () => {
		const { version: _, events: __, uid: ___, ...rest } = c as City & { uid?: number };
		return structuredClone(rest);
	};
	const before = facts();
	for (const ask of [
		{ do: "road", from: spot(31, 27), to: spot(38, 30) },
		{ do: "homes", from: spot(33, 24), to: spot(36, 26) },
		{ do: "build", type: "park", at: spot(30, 27) },
		{ do: "clear", from: spot(29, 16), to: spot(33, 23) },
	] as Ask[]) {
		const done = go(c, ask);
		undo(c, done);
		const { nextUid: _, ...now } = facts() as Record<string, unknown>;
		const { nextUid: __, ...was } = before as Record<string, unknown>;
		expect(now).toEqual(was);
	}
});

test("a preview says what will really happen", () => {
	const c = make();
	const ask: Ask = { do: "road", from: spot(31, 27), to: spot(36, 27) };
	const p = plan(c, ask);
	const money = c.money;
	go(c, ask);
	expect(money - c.money).toBe(p.cost);
	for (const i of p.good) expect(c.kind[i]).toBe(KIND.road);
	expect(plan(c, { do: "build", type: "fusion", at: spot(33, 28) }).ok).toBe(false);
});

test("a fire burns a place down, spreads word, and drones put it out", () => {
	const c = starter();
	run(c, 60);
	const i = c.kind.findIndex((k, n) => k === KIND.homes && c.level[n]! > 0);
	c.fire[i] = 100;
	const left = structuredClone(c);
	run(left, 40);
	expect(left.events.some((e) => e.t === "burnt" && e.i === i)).toBe(true);
	c.help[i] = 1;
	run(c, 6);
	expect(c.fire[i]).toBe(0);
	expect(c.level[i]).toBeGreaterThan(0);
	expect(c.firesOut).toBe(1);
});

test("a storm weakens plants until the spire is fully lit", () => {
	const c = make();
	c.rank = 3;
	c.step = 80;
	c.stormAt = day(c);
	c.stormEnds = c.stormAt + 10;
	expect(output(c, "solar")).toBeLessThan(CIVIC.solar.power);
	c.rank = RANKS.length - 1;
	expect(output(c, "solar")).toBe(CIVIC.solar.power);
});

test("debt ends the city after its days run out, and getting out of it in time doesn't", () => {
	const c = make();
	c.money = -500;
	run(c, DEBT_DAYS - 5);
	expect(c.over).toBe(false);
	const saved = structuredClone(c);
	run(c, 6);
	expect(c.over).toBe(true);
	expect(borrow(saved)).toBe(true);
	expect(saved.money).toBeGreaterThan(LOAN.gives - 1000);
	run(saved, 10);
	expect(saved.over).toBe(false);
	expect(saved.debt).toBe(0);
	expect(borrow(saved)).toBe(false);
});

test("spending everything on services too early really does lose the city", () => {
	const c = starter();
	c.rank = 1;
	c.money = 30_000;
	run(c, 30);
	go(c, { do: "road", from: spot(31, 27), to: spot(31, 44) });
	for (let k = 0; k < 8; k++) go(c, { do: "build", type: "hub", at: spot(k % 2 ? 29 : 32, 29 + (k >> 1) * 2) });
	c.money = 500;
	run(c, 200);
	expect(c.over).toBe(true);
});

test("a sensible player climbs the ranks without going broke", { timeout: 30_000 }, () => {
	const c = town(11, 130);
	expect(c.over).toBe(false);
	expect(c.rank).toBeGreaterThanOrEqual(3);
	expect(c.totals.people).toBeLessThanOrEqual(count(c, KIND.homes) * ZONE.homes.holds[5]!);
});
