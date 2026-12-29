import { expect, test } from "vitest";
import { buildBank } from "./TileBank.tsx";

test("a duplicate fallback letter still leaves two decoys", () => {
	expect(buildBank("trail", 1).sort()).toEqual([..."trailei"].sort());
});

test("fractional round seeds produce real letters even without any suggested decoys", () => {
	const bank = buildBank("trt", 0.5);
	expect(bank).toHaveLength(5);
	expect(bank.every((letter) => /^[a-z]$/.test(letter))).toBe(true);
	expect(bank).toEqual(buildBank("trt", 0.5));
});
