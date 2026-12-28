import { NAME_MAX } from "@jade/core/roxy";
import { describe, expect, it } from "vitest";
import { letteringLines, letteringSize, textWidth } from "./lettering.ts";

describe("letteringSize", () => {
	it("keeps a short name big", () => {
		expect(letteringSize("Roxy", 108)).toBe(108);
	});
	it("fits the longest name a kid can give, even all wide letters", () => {
		for (const name of ["W".repeat(NAME_MAX), "Bartholomew-Jane".slice(0, NAME_MAX), "龍".repeat(NAME_MAX)]) {
			const size = letteringSize(name, 108);
			expect(size * textWidth(name)).toBeLessThanOrEqual(336);
			expect(size).toBeGreaterThan(15);
		}
	});
});

describe("letteringLines", () => {
	it("sets a short name on one line, and the town under it", () => {
		expect(letteringLines("Roxy").map((l) => l.text)).toEqual(["Roxy"]);
		expect(letteringLines("Roxy’s town").map((l) => l.text)).toEqual(["Roxy’s", "town"]);
	});
	it("breaks a long name between its words, so both lines come out bigger", () => {
		const lines = letteringLines("Wilhelmina Moon");
		expect(lines.map((l) => l.text)).toEqual(["Wilhelmina", "Moon"]);
		expect(lines[0]!.size).toBeGreaterThan(letteringSize("Wilhelmina Moon", 112));
		expect(letteringLines("Wilhelmina Moon’s town").map((l) => l.text)).toEqual(["Wilhelmina", "Moon’s town"]);
	});
});
