import { expect, it } from "vitest";
import { sampleFor } from "./grand.ts";
import { harmony, touchVelocity } from "./studio.ts";

it("names common intervals and inversions regardless of press order or doubling", () => {
	expect(harmony([12, 0]).name).toBe("Octave");
	expect(harmony([0, 7]).name).toBe("Perfect fifth");
	expect(harmony([7, 12, 0, 4])).toEqual({ name: "C major", hint: "Root position" });
	expect(harmony([12, 7, 4])).toEqual({ name: "C major", hint: "First inversion" });
	expect(harmony([0, 4, 9])).toEqual({ name: "A minor", hint: "First inversion" });
	expect(harmony([2, 7, 11])).toEqual({ name: "G major", hint: "Second inversion" });
	expect(harmony([0, 4, 7, 10]).name).toBe("C dominant 7");
	expect(harmony([0, 1, 2, 3]).name).toBe("4 notes");
});
it("chooses soft, medium and loud layers within a semitone of each key", () => {
	for (let i = 0; i <= 12; i++) {
		const samples = [0.23, 0.74, 0.95].map((v) => sampleFor(i, v));
		expect(samples.map((s) => s.id.slice(8, 10))).toEqual(["pp", "mf", "ff"]);
		for (const { rate } of samples) expect(Math.abs(12 * Math.log2(rate))).toBeLessThan(1.08);
	}
	expect(touchVelocity(85, 100)).toBeGreaterThan(touchVelocity(50, 100));
});
