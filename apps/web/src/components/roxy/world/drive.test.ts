import { describe, expect, it } from "vitest";
import { keysToInput } from "./drive.ts";

describe("walking with the keys", () => {
	it("reads WASD and the arrows, and a diagonal is no faster", () => {
		expect(keysToInput(new Set(["KeyD"]))).toEqual({ x: 1, y: 0, hop: false });
		expect(keysToInput(new Set(["ArrowUp", "Space"]))).toEqual({ x: 0, y: 1, hop: true });
		const diag = keysToInput(new Set(["KeyW", "ArrowRight"]));
		expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1);
		expect(keysToInput(new Set(["KeyA", "KeyD"]))).toEqual({ x: 0, y: 0, hop: false });
	});
});
