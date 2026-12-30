import { describe, expect, it } from "vitest";
import {
	addActor,
	carryAlong,
	eatThing,
	feedMachine,
	giveThing,
	MAX_ACTORS,
	MAX_THINGS,
	mix,
	moveActor,
	normalizeWorld,
	openSecret,
	PLACE_KIT,
	putThing,
	RECIPES,
	removeActor,
	runMachine,
	SKY_PLACES,
	seatActor,
	starterWorld,
	THING,
	THINGS,
	TOWNSFOLK,
	takeFromShelf,
	tidyPlace,
	townsfolkLook,
	type World,
	wearThing,
} from "../roxy/index.ts";

const cafe = (w: World) => w.places.cafe;
const first = (w: World, kind: string) => cafe(w).things.find((t) => t.kind === kind)!;
/** A café with one of `kind` on the counter, and the kid's character. */
function withThing(kind: string) {
	const w = takeFromShelf(starterWorld(), "cafe", kind, "t-new", { x: 3, y: 1, z: 2 })!;
	return { w, me: cafe(w).actors[0]!.uid };
}

describe("the sky city's catalog", () => {
	it("has one of each thing, and machines only make things that exist", () => {
		expect(new Set(THINGS.map((t) => t.id)).size).toBe(THINGS.length);
		for (const p of SKY_PLACES)
			for (const made of [...RECIPES[p].recipes.map((r) => r[2]), RECIPES[p].otherwise]) expect(THING.has(made), made).toBe(true);
	});
	it("mixes in either order, and always makes something", () => {
		expect(mix("cafe", "strawberry", "kiwi")).toBe("smoothie-galaxy");
		expect(mix("cafe", "icecream", "donut")).toBe("sundae");
		expect(mix("cafe", "donut", "icecream")).toBe("sundae");
		expect(mix("cafe", "suitcase", "book")).toBe(RECIPES.cafe.otherwise);
	});
	it("gives everyone in town their own look, the same every time", () => {
		const looks = TOWNSFOLK.map((t) => JSON.stringify(townsfolkLook(t.id)));
		expect(new Set(looks).size).toBe(TOWNSFOLK.length);
		expect(JSON.stringify(townsfolkLook("nova"))).toBe(looks[0]);
	});
});

describe("playing in the sky city", () => {
	it("starts with the kid's character in every place and things to pick up", () => {
		const w = starterWorld();
		for (const p of SKY_PLACES) {
			expect(w.places[p].actors[0]?.who).toEqual({ kind: "me" });
			expect(w.places[p].things.length).toBeGreaterThan(3);
		}
		expect(normalizeWorld(w)).toEqual(w);
	});
	it("puts a thing down where it's told, and leaves the world it was given alone", () => {
		const { w } = withThing("banana");
		const before = JSON.stringify(w);
		const next = putThing(w, "cafe", "t-new", { x: 4.5, y: 0, z: 5 });
		expect(cafe(next).things.find((t) => t.uid === "t-new")!.at).toEqual({ x: 4.5, y: 0, z: 5 });
		expect(JSON.stringify(w)).toBe(before);
	});
	it("hands things over, and swaps when the hand is full", () => {
		const { w, me } = withThing("banana");
		let next = giveThing(w, "cafe", "t-new", me, "left");
		expect(cafe(next).things.find((t) => t.uid === "t-new")!.at).toEqual({ held: me, hand: "left" });
		next = takeFromShelf(next, "cafe", "donut", "t-2", { x: 1, y: 0, z: 1 })!;
		next = giveThing(next, "cafe", "t-2", me, "left");
		expect(cafe(next).things.find((t) => t.uid === "t-2")!.at).toEqual({ held: me, hand: "left" });
		// What was there is put down beside them, not lost.
		expect(cafe(next).things.find((t) => t.uid === "t-new")!.at).toHaveProperty("x");
	});
	it("eats a bite at a time until it's gone, and won't eat a rocket", () => {
		let { w, me } = withThing("strawberry");
		w = eatThing(w, "cafe", "t-new", me).world;
		expect(cafe(w).things.find((t) => t.uid === "t-new")!.bites).toBe(1);
		const last = eatThing(w, "cafe", "t-new", me);
		expect(last.ate).toBe("last");
		expect(cafe(last.world).things.some((t) => t.uid === "t-new")).toBe(false);
		const r = withThing("rocket");
		expect(eatThing(r.w, "cafe", "t-new", r.me)).toEqual({ world: r.w, ate: false });
	});
	it("puts on what can be worn, one at a time", () => {
		const { w, me } = withThing("crown");
		const next = wearThing(w, "cafe", "t-new", me);
		expect(cafe(next).things.find((t) => t.uid === "t-new")!.at).toEqual({ worn: me });
		const b = withThing("banana");
		expect(wearThing(b.w, "cafe", "t-new", b.me)).toBe(b.w);
	});
	it("seats one character to a seat", () => {
		let w = addActor(starterWorld(), "cafe", { kind: "town", id: "nova" }, "a-nova", { x: 5, z: 5 })!;
		const me = cafe(w).actors[0]!.uid;
		const seat = PLACE_KIT.cafe.seats[0]!.id;
		w = seatActor(w, "cafe", me, seat);
		w = seatActor(w, "cafe", "a-nova", seat);
		expect(cafe(w).actors.find((a) => a.uid === "a-nova")!.at).toEqual({ seat });
		expect(cafe(w).actors.find((a) => a.uid === me)!.at).toHaveProperty("x");
		expect(seatActor(w, "cafe", me, "no-such-seat")).toBe(w);
	});
	it("makes something from two things, and hands back what went in when it's tidied", () => {
		let { w } = withThing("strawberry");
		w = feedMachine(w, "cafe", "t-new");
		expect(runMachine(w, "cafe", "t-out")).toBeNull();
		w = takeFromShelf(w, "cafe", "blueberry", "t-2", { x: 1, y: 0, z: 1 })!;
		w = feedMachine(w, "cafe", "t-2");
		expect(cafe(w).machine).toEqual(["strawberry", "blueberry"]);
		const out = runMachine(w, "cafe", "t-out")!;
		expect(first(out, "smoothie-berry").uid).toBe("t-out");
		expect(cafe(out).machine).toEqual([]);
	});
	it("leaves a third thing out of a full machine", () => {
		let { w } = withThing("strawberry");
		w = { ...w, places: { ...w.places, cafe: { ...cafe(w), machine: ["kiwi", "kiwi"] } } };
		expect(feedMachine(w, "cafe", "t-new")).toBe(w);
	});
	it("keeps to its limits", () => {
		let w = starterWorld();
		for (let i = 0; i < MAX_ACTORS + 3; i++) w = addActor(w, "cafe", { kind: "town", id: "nova" }, `a${i}`, { x: 5, z: 5 }) ?? w;
		expect(cafe(w).actors).toHaveLength(MAX_ACTORS);
		for (let i = 0; i < MAX_THINGS + 3; i++) w = takeFromShelf(w, "cafe", "donut", `d${i}`, { x: 5, y: 0, z: 5 }) ?? w;
		expect(cafe(w).things).toHaveLength(MAX_THINGS);
	});
	it("puts down what someone was holding when they leave", () => {
		const { w, me } = withThing("banana");
		const next = removeActor(giveThing(w, "cafe", "t-new", me, "right"), "cafe", me);
		expect(cafe(next).actors.some((a) => a.uid === me)).toBe(false);
		expect(cafe(next).things.find((t) => t.uid === "t-new")!.at).toHaveProperty("x");
	});
	it("tidies one place back to how it began, and keeps the people", () => {
		let { w } = withThing("banana");
		w = addActor(w, "cafe", { kind: "town", id: "otto" }, "a-otto", { x: 5, z: 5 })!;
		const next = tidyPlace(w, "cafe");
		expect(cafe(next).things).toEqual(cafe(starterWorld()).things);
		expect(cafe(next).actors).toHaveLength(2);
		expect(next.places.park).toBe(w.places.park);
	});
});

describe("secret rooms and getting about", () => {
	it("opens onto its things once, and lets everyone out before it shuts", () => {
		let w = openSecret(starterWorld(), "cafe", true);
		const n = cafe(w).things.length;
		expect(cafe(w).things.some((t) => t.uid === "cafe-secret-0")).toBe(true);
		const me = cafe(w).actors[0]!.uid;
		w = moveActor(w, "cafe", me, { x: -0.8, z: 4 });
		expect((cafe(w).actors[0]!.at as { x: number }).x).toBe(-0.8);
		expect(normalizeWorld(w)).toEqual(w);
		w = openSecret(w, "cafe", false);
		expect((cafe(w).actors[0]!.at as { x: number }).x).toBeGreaterThan(0);
		expect(cafe(openSecret(w, "cafe", true)).things).toHaveLength(n);
	});
	it("brings along what the kid's character is holding and wearing", () => {
		let { w, me } = withThing("banana");
		w = giveThing(w, "cafe", "t-new", me, "left");
		w = wearThing(takeFromShelf(w, "cafe", "crown", "t-crown", { x: 1, y: 0, z: 1 })!, "cafe", "t-crown", me);
		const next = carryAlong(w, "cafe", "park");
		const there = next.places.park.actors[0]!.uid;
		expect(next.places.park.things.find((t) => t.uid === "t-new")!.at).toEqual({ held: there, hand: "left" });
		expect(next.places.park.things.find((t) => t.uid === "t-crown")!.at).toEqual({ worn: there });
		expect(cafe(next).things.some((t) => t.uid === "t-new" || t.uid === "t-crown")).toBe(false);
		expect(normalizeWorld(next)).toEqual(next);
	});
});

describe("a saved sky city", () => {
	it("drops what it doesn't know and keeps the rest", () => {
		const w = structuredClone(starterWorld()) as unknown as Record<string, any>;
		const n = w.places.cafe.things.length;
		w.places.cafe.things.push({ uid: "x1", kind: "from-the-future", at: { x: 1, y: 0, z: 1 } });
		w.places.cafe.things.push({ uid: "x2", kind: "donut", at: { held: "nobody", hand: "left" } });
		w.places.cafe.actors[0].at = { seat: "gone" };
		w.places.moonbase = { things: [], actors: [] };
		const clean = normalizeWorld(w)!;
		expect(clean.places.cafe.things).toHaveLength(n + 1);
		expect(clean.places.cafe.things.at(-1)!.at).toHaveProperty("x");
		expect(clean.places.cafe.actors[0]!.at).toHaveProperty("x");
		expect(clean.places).not.toHaveProperty("moonbase");
	});
	it("brings back anything that fell off the edge", () => {
		const { w } = withThing("banana");
		const { area } = PLACE_KIT.cafe;
		const clean = normalizeWorld(putThing(w, "cafe", "t-new", { x: 400, y: -9, z: Number.MAX_VALUE }))!;
		const at = cafe(clean).things.find((t) => t.uid === "t-new")!.at as { x: number; y: number; z: number };
		expect(at.x).toBeLessThanOrEqual(area.w);
		expect(at.z).toBeLessThanOrEqual(area.d);
		expect(at.y).toBe(0);
		const me = cafe(w).actors[0]!.uid;
		expect((cafe(moveActor(w, "cafe", me, { x: -5, z: 99 })).actors[0]!.at as { x: number }).x).toBeGreaterThan(0);
	});
	it("fills in a place added since it was saved, and refuses nonsense", () => {
		const w = structuredClone(starterWorld()) as unknown as Record<string, any>;
		delete w.places.tram;
		expect(normalizeWorld(w)!.places.tram).toEqual(starterWorld().places.tram);
		expect(normalizeWorld("hello")).toBeNull();
		expect(normalizeWorld({ v: 9 })).toBeNull();
	});
});

describe("nothing goes missing", () => {
	const under = (p: (typeof SKY_PLACES)[number], at: { x: number; z: number }) =>
		[...(PLACE_KIT[p].blocks ?? []), ...PLACE_KIT[p].surfaces.filter((s) => !s.secret && s.y > 0 && s.y < 1.5)].some(
			(b) => at.x > b.x0 && at.x < b.x1 && at.z > b.z0 && at.z < b.z1,
		);
	it("puts what someone seated was holding on open floor, in every seat", () => {
		for (const p of SKY_PLACES)
			for (const seat of PLACE_KIT[p].seats) {
				let w = takeFromShelf(starterWorld(), p, "donut", "d", { x: 5, y: 0, z: 7 })!;
				const me = w.places[p].actors[0]!.uid;
				w = removeActor(giveThing(seatActor(w, p, me, seat.id), p, "d", me, "right"), p, me);
				const { at } = w.places[p].things.find((t) => t.uid === "d")!;
				expect("x" in at && !under(p, at), `${p} ${seat.id}`).toBe(true);
			}
	});
	it("keeps every one of the same thing carried over and over", () => {
		let w = starterWorld();
		for (let n = 1; n <= 4; n++) {
			w = openSecret(openSecret(w, "cafe", false), "cafe", true);
			const me = w.places.cafe.actors[0]!.uid;
			w = carryAlong(giveThing(w, "cafe", "cafe-secret-0", me, "right"), "cafe", "park");
			const kind = PLACE_KIT.cafe.secret[0]![0];
			expect(w.places.park.things.filter((t) => t.kind === kind)).toHaveLength(n);
		}
	});
	it("lets people out of the secret room when tidying, and keeps what's shut in it", () => {
		const open = openSecret(starterWorld(), "cafe", true);
		const me = open.places.cafe.actors[0]!.uid;
		const inside = moveActor(open, "cafe", me, { x: -0.8, z: 4.1 });
		expect(tidyPlace(inside, "cafe").places.cafe.actors[0]!.at).toMatchObject({ x: 0.9 });
		const shut = openSecret(open, "cafe", false);
		expect(normalizeWorld(JSON.parse(JSON.stringify(shut)))).toEqual(shut);
	});
	it("changes nothing when someone's already there", () => {
		const w = moveActor(starterWorld(), "cafe", "cafe-me", { x: 2, z: 7 });
		expect(moveActor(w, "cafe", "cafe-me", { x: 2, z: 7 })).toBe(w);
	});
});
