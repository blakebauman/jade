import { expect, it } from "vitest";
import { dailyResult, dailySeed } from "./daily.ts";
import { biomeFor } from "./ride.ts";

it("changes at local midnight and cycles all four biomes without repeating a trail", () => {
	const seeds = Array.from({ length: 9996 }, (_, i) => dailySeed(new Date(2024, 1, 28 + i)));
	expect(new Set(seeds).size).toBe(9996);
	expect(Math.min(...seeds)).toBe(1);
	expect(Math.max(...seeds)).toBe(9996);
	expect(dailySeed(new Date(2024, 1, 29, 23, 59, 59))).toBe(seeds[1]);
	expect(new Set(seeds.slice(0, 4).map(biomeFor)).size).toBe(4);
});

it("compares the finish time at the precision shown", () => {
	expect(dailyResult(40.004)).toBe("Daily goal met");
	expect(dailyResult(40.009)).toBe("0.01 s over goal");
});
