import { describe, expect, it } from "vitest";
import {
	addActor,
	type Home,
	loftKit,
	normalizeWorld,
	putThing,
	seatActor,
	settle,
	starterHome,
	starterWorld,
	takeFromShelf,
} from "../roxy/index.ts";

const home = (items: Home["items"]): Home => ({ ...starterHome(), items });
const inside = (b: { x0: number; z0: number; x1: number; z1: number }, p: { x: number; z: number }) =>
	p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1;

describe("the loft, made from the kid's home", () => {
	it("makes a bed a place to lie and a sofa three places to sit", () => {
		const kit = loftKit(
			home([
				{ uid: "b", item: "bed", x: 0, z: 0, rot: 0 },
				{ uid: "s", item: "sofa", x: 4, z: 2, rot: 0 },
			]),
		);
		expect(kit.seats.filter((s) => s.pose === "lie")).toMatchObject([{ id: "h:b:0", x: 1, z: 1.5 }]);
		expect(kit.seats.filter((s) => s.pose === "sit").map((s) => s.id)).toEqual(["h:s:0", "h:s:1", "h:s:2"]);
	});

	it("turns seats and tops with the furniture", () => {
		const [seat] = loftKit(home([{ uid: "c", item: "chair", x: 3, z: 3, rot: 1 }])).seats;
		expect(seat!.face).toBeCloseTo(-Math.PI / 2);
		const top = loftKit(home([{ uid: "d", item: "dresser", x: 2, z: 2, rot: 1 }])).surfaces.find((s) => s.id === "h:d")!;
		expect(top.x1 - top.x0).toBeLessThan(top.z1 - top.z0);
		expect(inside({ x0: 2, z0: 2, x1: 3, z1: 4 }, { x: (top.x0 + top.x1) / 2, z: (top.z0 + top.z1) / 2 })).toBe(true);
	});

	it("starts people, and what the dream maker makes, on open floor", () => {
		const items: Home["items"] = [];
		for (let x = 0; x < 10; x += 2) for (const z of [4, 6]) items.push({ uid: `${x}${z}`, item: "table", x, z, rot: 0 });
		const kit = loftKit(home(items));
		for (const b of kit.blocks!) {
			expect(inside(b, kit.start)).toBe(false);
			expect(inside(b, kit.machine.out)).toBe(false);
		}
	});

	it("stands people up and moves things clear when the furniture has gone or moved", () => {
		const before = loftKit(home([{ uid: "s", item: "sofa", x: 4, z: 2, rot: 0 }]));
		let w = addActor(starterWorld(), "loft", { kind: "town", id: "nova" }, "nova", { x: 5, z: 6 })!;
		w = seatActor(w, "loft", "nova", "h:s:1", before);
		expect(w.places.loft.actors.at(-1)!.at).toEqual({ seat: "h:s:1" });
		// The server doesn't know the furniture, so it takes the seat's word for it.
		expect(normalizeWorld(w)).toEqual(w);
		w = takeFromShelf(w, "loft", "cookie", "high", { x: 2, y: 0.95, z: 2 })!;
		w = takeFromShelf(w, "loft", "cookie", "under", { x: 7, y: 0, z: 5 })!;

		const after = loftKit(home([{ uid: "t", item: "table", x: 6, z: 4, rot: 0 }]));
		const next = settle(w, "loft", after);
		const nova = next.places.loft.actors.find((a) => a.uid === "nova")!.at as { x: number; z: number };
		expect(inside(after.blocks![0]!, nova)).toBe(false);
		const at = (id: string) => next.places.loft.things.find((t) => t.uid === id)!.at as { x: number; y: number; z: number };
		expect(at("high").y).toBe(0);
		expect(inside(after.blocks![0]!, at("under"))).toBe(false);
		expect(next.places.loft.things).toHaveLength(w.places.loft.things.length);
		expect(settle(next, "loft", after)).toBe(next);
	});

	it("leaves what's on a table on it", () => {
		const kit = loftKit(home([{ uid: "t", item: "table", x: 6, z: 4, rot: 0 }]));
		const w = settle(starterWorld(), "loft", kit);
		const on = putThing(w, "loft", w.places.loft.things[0]!.uid, { x: 7, y: 0.8, z: 5 });
		expect(settle(on, "loft", kit)).toBe(on);
	});
});
