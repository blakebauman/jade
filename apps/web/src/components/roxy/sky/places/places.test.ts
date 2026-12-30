import { FINDS, PLACE_KIT, SKY_PLACES } from "@jade/core/roxy";
import { describe, expect, it } from "vitest";
import { findModel } from "../finds.ts";
import { SKY } from "./index.ts";

describe("the sky city's places", () => {
	it("hides every find somewhere in its own place, with a shape to find", () => {
		for (const p of SKY_PLACES)
			expect(Object.keys(SKY[p].finds ?? {}).sort(), p).toEqual(
				FINDS.filter((f) => f.place === p)
					.map((f) => f.id)
					.sort(),
			);
		for (const f of FINDS) expect(findModel(f.id), f.id).toBeTruthy();
	});

	it("keeps every find inside the room", () => {
		for (const p of SKY_PLACES)
			for (const [id, at] of Object.entries(SKY[p].finds ?? {})) {
				const { w, d } = PLACE_KIT[p].area;
				expect(at.x > 0 && at.x < w && at.z > 0 && at.z < d, id).toBe(true);
			}
	});

	it("has the big board at school and the pen at the pet shop to tap", () => {
		expect(SKY.school.spots?.map((s) => s.id)).toEqual(["board"]);
		expect(SKY.petshop.spots?.map((s) => s.id)).toEqual(["adopt"]);
	});
});
