import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { CUES, LOOPS, nearness, reach } from "./cues.ts";

const eye = { x: 0, z: 0, far: 20, turn: 0 };

it("has a sound file for every cue and loop", () => {
	for (const n of [...Object.keys(CUES), ...LOOPS])
		expect(existsSync(fileURLToPath(new URL(`./assets/audio/${n}.mp3`, import.meta.url))), n).toBe(true);
});

it("leans to the side a sound is on, whichever way the view is turned, and fades with distance", () => {
	expect(reach({ x: 6, z: 0 }, eye).pan).toBeGreaterThan(0.2);
	expect(reach({ x: -6, z: 0 }, eye).pan).toBeLessThan(-0.2);
	expect(reach({ x: 6, z: 0 }, { ...eye, turn: Math.PI }).pan).toBeLessThan(-0.2);
	expect(reach({ x: 0, z: 0 }, eye).loud).toBeGreaterThan(reach({ x: 25, z: 0 }, eye).loud);
	expect(nearness(9)).toBe(1);
	expect(nearness(60)).toBe(0);
});
