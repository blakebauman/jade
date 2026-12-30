import {
	addActor,
	eatThing,
	feedMachine,
	giveThing,
	type Hand,
	moveActor,
	openFloor,
	PLACE_KIT,
	type PlaceKit,
	putThing,
	removeActor,
	type SkyPlaceId,
	seatActor,
	THING,
	type Vec,
	type World,
	wearThing,
} from "@jade/core/roxy";
import { clearOf, type Landing } from "./drag.ts";

/** What just happened, for its sound, its burst and the line a reader hears. */
export type Happening =
	| { did: "put" | "give" | "wear" | "bite" | "eaten" | "sip" | "feed" | "sit" | "stand"; at: Vec; thing?: string; who?: string }
	| { did: "nothing" };

/** The hand to use: an empty one first, then the one nearer. */
export function freeHand(w: World, place: SkyPlaceId, uid: string, except?: string): Hand {
	const full = (h: Hand) => w.places[place].things.some((t) => t.uid !== except && "held" in t.at && t.at.held === uid && t.at.hand === h);
	return !full("right") ? "right" : !full("left") ? "left" : "right";
}

/** Lets go of a thing where it would land. */
export function dropThing(
	w: World,
	place: SkyPlaceId,
	uid: string,
	l: Landing,
	kit: PlaceKit = PLACE_KIT[place],
): { world: World; what: Happening } {
	const t = w.places[place].things.find((o) => o.uid === uid);
	if (!t) return { world: w, what: { did: "nothing" } };
	const thing = t.kind;
	if (l.kind === "person") {
		if (l.do === "eat") {
			const r = eatThing(w, place, uid, l.uid);
			if (r.ate === false) return { world: w, what: { did: "nothing" } };
			const drink = THING.get(thing)?.use === "drink";
			const what: Happening = { did: r.ate === "last" ? "eaten" : drink ? "sip" : "bite", at: l.at, thing, who: l.uid };
			// What's left stays in their hand, or at a pet's feet.
			if (r.ate === "last") return { world: r.world, what };
			const held = giveThing(r.world, place, uid, l.uid, freeHand(r.world, place, l.uid, uid), kit);
			return {
				world: held === r.world ? putThing(r.world, place, uid, clearOf(kit, { x: l.at.x + 0.5, y: 0, z: l.at.z + 0.35 })) : held,
				what,
			};
		}
		if (l.do === "wear") return { world: wearThing(w, place, uid, l.uid, kit), what: { did: "wear", at: l.at, thing, who: l.uid } };
		return {
			world: giveThing(w, place, uid, l.uid, freeHand(w, place, l.uid, uid), kit),
			what: { did: "give", at: l.at, thing, who: l.uid },
		};
	}
	if (l.kind === "machine") {
		const next = feedMachine(w, place, uid);
		return next === w ? { world: w, what: { did: "nothing" } } : { world: next, what: { did: "feed", at: l.at, thing } };
	}
	return { world: putThing(w, place, uid, l.at), what: { did: "put", at: l.at, thing } };
}

/** Lets go of someone where they would land. */
export function dropActor(
	w: World,
	place: SkyPlaceId,
	uid: string,
	l: Landing,
	kit: PlaceKit = PLACE_KIT[place],
): { world: World; what: Happening } {
	if (!w.places[place].actors.some((a) => a.uid === uid)) return { world: w, what: { did: "nothing" } };
	if (l.kind === "seat") return { world: seatActor(w, place, uid, l.seat, kit), what: { did: "sit", at: l.at, who: uid } };
	return { world: moveActor(w, place, uid, l.at), what: { did: "stand", at: l.at, who: uid } };
}

/** Somewhere on the floor near the front that no one's standing on, for someone new. */
export function openSpot(w: World, place: SkyPlaceId, kit: PlaceKit = PLACE_KIT[place]): { x: number; z: number } {
	const taken = w.places[place].actors.map((a) => {
		const { at } = a;
		return "seat" in at ? (kit.seats.find((s) => s.id === at.seat) ?? kit.start) : at;
	});
	const spots = [5.5, 4.4, 6.6, 3.3, 7.7, 2.2, 8.8, 1.2].flatMap((x) => [7.2, 6.4].map((z) => ({ x, z })));
	if (kit.blocks) return openFloor(kit, { x: 5.5, z: 7 }, taken);
	return spots.find((s) => taken.every((t) => Math.hypot(t.x - s.x, t.z - s.z) > 0.95)) ?? kit.start;
}

/** The kid's own pet, wherever they are. */
export const OWN_PET = "own-pet";

/** The kid's own pet at their heel: it arrives with them, and comes along when they walk, unless it's settled in a seat. */
export function heel(w: World, place: SkyPlaceId, pet: string | undefined, kit: PlaceKit = PLACE_KIT[place]): World {
	const { actors } = w.places[place];
	const me = actors.find((a) => a.who.kind === "me");
	const old = actors.find((a) => a.uid === OWN_PET);
	const same = old?.who.kind === "pet" && old.who.id === pet;
	if (old && !same) return heel(removeActor(w, place, OWN_PET, kit), place, pet, kit);
	if (!pet || !me || (old && "seat" in old.at)) return w;
	const { at } = me;
	const by = "seat" in at ? (kit.seats.find((s) => s.id === at.seat) ?? kit.start) : at;
	const side = by.x > kit.area.w - 1.4 ? -0.85 : 0.85;
	const spot = clearOf(kit, { x: by.x + side, y: 0, z: Math.min(by.z + 0.35, kit.area.d - 0.4) });
	return old ? moveActor(w, place, OWN_PET, spot) : (addActor(w, place, { kind: "pet", id: pet }, OWN_PET, spot) ?? w);
}
