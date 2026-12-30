import { expect, test } from "vitest";
import { town } from "./bot.ts";
import { load, newCity, save } from "./city.ts";
import { KIND } from "./data.ts";
import { run } from "./rules.ts";

test("a loaded city is the same city, and carries on the same way", () => {
	const c = town(7, 160);
	expect(c.totals.people).toBeGreaterThan(350);
	const text = save(c);
	const back = load(text)!;
	expect(save(back)).toBe(text);
	expect(back.access).toEqual(c.access);
	run(c, 60);
	run(back, 60);
	expect(save(back)).toBe(save(c));
});

test("text that isn't a city loads as nothing", () => {
	for (const t of [null, "", "{}", "nonsense", JSON.stringify({ v: 99 })]) expect(load(t)).toBeNull();
});

test("the same seed makes the same bay", () => {
	expect(save(newCity(3))).toBe(save(newCity(3)));
	const c = newCity(3);
	expect(c.kind.filter((k) => k === KIND.spire)).toHaveLength(16);
	expect(c.ground.reduce((a, b) => a + b, 0)).toBeGreaterThan(2500);
});
