import { addActor, starterWorld, takeFromShelf } from "@jade/core/roxy";
import { describe, expect, it } from "vitest";
import { dropActor, dropThing, openSpot } from "./play.ts";

const base = takeFromShelf(starterWorld(), "cafe", "strawberry", "s", { x: 5, y: 0, z: 5 })!;
const me = base.places.cafe.actors[0]!.uid;
const mouth = { kind: "person", uid: me, do: "eat", at: { x: 5, y: 1.7, z: 5 } } as const;
const find = (w: typeof base) => w.places.cafe.things.find((t) => t.uid === "s");

describe("letting go", () => {
	it("takes a bite and keeps the rest in hand, then finishes it", () => {
		const one = dropThing(base, "cafe", "s", mouth);
		expect(one.what.did).toBe("bite");
		expect(find(one.world)!.at).toEqual({ held: me, hand: "right" });
		const two = dropThing(one.world, "cafe", "s", mouth);
		expect(two.what.did).toBe("eaten");
		expect(find(two.world)).toBeUndefined();
	});
	it("leaves a pet's supper by its feet", () => {
		const w = addActor(base, "cafe", { kind: "pet", id: "pet-cat" }, "cat", { x: 4, z: 6 })!;
		const next = dropThing(w, "cafe", "s", { ...mouth, uid: "cat" });
		expect(next.what.did).toBe("bite");
		expect(find(next.world)!.at).toMatchObject({ y: 0 });
	});
	it("does nothing with something that's gone", () => {
		expect(dropThing(base, "cafe", "nope", mouth)).toEqual({ world: base, what: { did: "nothing" } });
		expect(dropActor(base, "cafe", "nope", { kind: "floor", at: { x: 1, y: 0, z: 1 } }).world).toBe(base);
	});
	it("uses the empty hand", () => {
		let w = dropThing(base, "cafe", "s", { ...mouth, do: "hold" }).world;
		w = takeFromShelf(w, "cafe", "donut", "d", { x: 1, y: 0, z: 1 })!;
		w = dropThing(w, "cafe", "d", { ...mouth, do: "hold" }).world;
		expect(find(w)!.at).toEqual({ held: me, hand: "right" });
		expect(w.places.cafe.things.find((t) => t.uid === "d")!.at).toEqual({ held: me, hand: "left" });
	});
	it("finds room for a crowd", () => {
		let w = base;
		const seen = new Set<string>();
		for (let i = 0; i < 7; i++) {
			const s = openSpot(w, "cafe");
			seen.add(`${s.x},${s.z}`);
			w = addActor(w, "cafe", { kind: "town", id: "nova" }, `n${i}`, s)!;
		}
		expect(seen.size).toBe(7);
	});
});
