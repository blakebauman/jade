import { expect, it } from "vitest";
import { hand } from "../pad.ts";
import { grown } from "../qa.ts";
import { newCity } from "../sim/city.ts";
import { KIND, N } from "../sim/data.ts";
import { refresh } from "../sim/rules.ts";
import { lines, route } from "./life.ts";

it("runs a train line from every reachable station, always along roads that join up", () => {
	const c = grown(7, 260, true);
	const stations = c.built.filter((b) => b.type === "station").length;
	expect(stations).toBeGreaterThan(1);
	const all = lines(c);
	expect(all.length).toBeGreaterThan(0);
	expect(all.length).toBeLessThanOrEqual(stations);
	for (const path of all)
		for (const [k, i] of path.entries()) {
			expect(c.kind[i]).toBe(KIND.road);
			if (k) expect([1, N]).toContain(Math.abs(i - path[k - 1]!));
		}
});

it("has no trains, and doesn't look for any, in a city without stations", () => {
	const c = newCity(7);
	refresh(c);
	expect(lines(c)).toEqual([]);
	expect(route(c, 5 * N + 5, () => false)).toBeNull();
});

it("only offers a gamepad the tools the city has earned", () => {
	expect(hand(0)).toEqual(expect.arrayContaining(["look", "road", "homes", "wind", "clear"]));
	expect(hand(0)).not.toContain("skyway");
	expect(hand(5)).toEqual(expect.arrayContaining(["skyway", "fusion", "station"]));
});
