import { z } from "zod";
import { seeded } from "../math/rng.ts";
import { ITEM, type Item } from "./catalog.ts";
import { openFloor, solid } from "./floor.ts";
import { type Look, randomLook, seedFrom } from "./look.ts";
import { mix, SKY_PLACES, type SkyPlaceId, THING, TOWNSFOLK, type TownsfolkId } from "./things.ts";

/**
 * The sky city as a kid leaves it: who and what is in each place, and where. It's plain data; every move is a pure
 * function that gives back a new world, or the same one when the move can't be made (so `next === world` means no).
 * Places are measured in squares from the back-left corner, y up from the floor.
 */

export const MAX_ACTORS = 8;
export const MAX_THINGS = 60;
export const MACHINE_HOLDS = 2;

export type Hand = "left" | "right";
export type Vec = { x: number; y: number; z: number };
export type Spot2 = { x: number; z: number };

const num = z.number().finite();
const uid = z.string().min(1).max(24);
const ThingAt = z.union([
	z.object({ held: uid, hand: z.enum(["left", "right"]) }),
	z.object({ worn: uid }),
	z.object({ x: num, y: num, z: num }),
]);
const PlacedThing = z.object({ uid, kind: z.string().max(24), at: ThingAt, bites: z.number().int().min(1).max(9).optional() });
export type PlacedThing = z.infer<typeof PlacedThing>;

const Who = z.union([
	z.object({ kind: z.literal("me") }),
	/** One of the kid's saved looks. If it's deleted, whoever wore it goes back to the kid's own look when drawn. */
	z.object({ kind: z.literal("look"), id: z.string().max(40) }),
	z.object({ kind: z.literal("town"), id: z.string().max(16) }),
	z.object({ kind: z.literal("pet"), id: z.string().max(40) }),
]);
export type Who = z.infer<typeof Who>;
const ActorSchema = z.object({ uid, who: Who, at: z.union([z.object({ seat: z.string().max(24) }), z.object({ x: num, z: num })]) });
export type Actor = z.infer<typeof ActorSchema>;

export type PlaceState = {
	things: PlacedThing[];
	actors: Actor[];
	/** What's waiting in the machine, by kind. */
	machine: string[];
	/** The secret room has been opened. */
	open: boolean;
};
export type World = { v: 1; places: Record<SkyPlaceId, PlaceState> };

// ── The places ──

/** A flat top things can stand on: a box from (x0, z0) to (x1, z1), `y` up. */
export type Surface = { id: string; x0: number; z0: number; x1: number; z1: number; y: number; secret?: true; label?: string };
/** Floor that something big stands on. */
export type Block2 = { x0: number; z0: number; x1: number; z1: number };
export type Seat = {
	id: string;
	label: string;
	x: number;
	y: number;
	z: number;
	/** Which way they face, in radians about y (0 looks out of the back wall toward the front). */
	face: number;
	pose: "sit" | "lie" | "ride";
};
export type PlaceKit = {
	area: { w: number; d: number };
	start: Spot2;
	surfaces: readonly Surface[];
	seats: readonly Seat[];
	/** Furniture in the way, besides what's under the tops. */
	blocks?: readonly Block2[];
	/** Where things go in, and where what's made comes out. */
	machine: { in: Vec; out: Vec };
	/** What the place hands out, as many as they like. */
	shelf: readonly string[];
	/** What's lying about the first time (and after tidying up). */
	starts: readonly (readonly [string, number, number, number])[];
	/** What's behind the secret door. */
	secret: readonly (readonly [string, number, number, number])[];
};

const AREA = { w: 10, d: 8 } as const;
const HALF = Math.PI / 2;
const seat = (id: string, label: string, x: number, y: number, z: number, face: number, pose: Seat["pose"] = "sit"): Seat => ({
	id,
	label,
	x,
	y,
	z,
	face,
	pose,
});
const top = (id: string, x0: number, z0: number, x1: number, z1: number, y: number): Surface => ({ id, x0, z0, x1, z1, y });
const block = (x0: number, z0: number, x1: number, z1: number): Block2 => ({ x0, z0, x1, z1 });
/** Behind the left wall: the same alcove in every place. */
const nook: Surface = { id: "nook", x0: -1.7, z0: 3.1, x1: -0.15, z1: 5.1, y: 0, secret: true };

export const PLACE_KIT: Record<SkyPlaceId, PlaceKit> = {
	cafe: {
		area: AREA,
		start: { x: 5.5, z: 7.1 },
		surfaces: [
			top("counter", 0.9, 1.3, 5.5, 2.35, 1),
			top("case-low", 5.85, 1.35, 7.35, 2.1, 0.72),
			top("case", 5.75, 1.25, 7.45, 2.15, 1.42),
			top("shelf-low", 2.9, 0.08, 5.4, 0.62, 2.05),
			top("shelf-high", 2.9, 0.08, 5.4, 0.62, 2.95),
			top("fridge-low", 7.9, 0.12, 9.65, 0.78, 0.35),
			top("fridge-mid", 7.9, 0.12, 9.65, 0.78, 1.15),
			top("fridge-high", 7.9, 0.12, 9.65, 0.78, 1.95),
			top("toys-low", 0.1, 6.2, 0.75, 7.85, 0.3),
			top("toys-high", 0.1, 6.2, 0.75, 7.85, 1.1),
			top("table-a", 2.55, 4.75, 3.85, 6.05, 0.78),
			top("table-b", 6.75, 5.05, 8.05, 6.35, 0.78),
			nook,
		],
		seats: [
			seat("pod-a", "Mint pod chair", 1.75, 0.5, 5.4, HALF),
			seat("pod-b", "Peach pod chair", 4.65, 0.5, 5.4, -HALF),
			seat("booth-a", "Booth, left", 6.45, 0.5, 4.3, 0.35),
			seat("booth-b", "Booth, middle", 7.4, 0.5, 3.95, 0),
			seat("booth-c", "Booth, right", 8.35, 0.5, 4.3, -0.35),
		],
		machine: { in: { x: 2.1, y: 2.5, z: 1.8 }, out: { x: 2.1, y: 1, z: 2.2 } },
		shelf: ["strawberry", "blueberry", "banana", "orange", "kiwi", "donut", "cupcake", "cookie", "icecream", "milk"],
		starts: [
			["milk", 8.2, 1.95, 0.45],
			["milk", 8.65, 1.95, 0.45],
			["icecream", 9.25, 1.95, 0.45],
			["strawberry", 8.15, 1.15, 0.45],
			["blueberry", 8.55, 1.15, 0.45],
			["kiwi", 8.98, 1.15, 0.45],
			["banana", 9.4, 1.15, 0.45],
			["orange", 8.25, 0.35, 0.45],
			["orange", 8.8, 0.35, 0.45],
			["cupcake", 9.35, 0.35, 0.45],
			["flask", 3.25, 2.05, 0.35],
			["lantern", 3.85, 2.05, 0.35],
			["banana", 4.45, 2.05, 0.35],
			["flower", 5.05, 2.05, 0.35],
			["flower", 3.25, 2.95, 0.35],
			["parcel", 3.85, 2.95, 0.35],
			["book", 4.45, 2.95, 0.35],
			["flask", 5.05, 2.95, 0.35],
			["cupcake", 6.1, 0.72, 1.75],
			["donut", 6.6, 0.72, 1.75],
			["cookie", 7.1, 0.72, 1.75],
			["donut", 6.1, 1.42, 1.7],
			["cupcake", 6.6, 1.42, 1.7],
			["cookie", 7.1, 1.42, 1.7],
			["milk", 4.35, 1, 1.95],
			["orange", 3, 0.78, 5.2],
			["donut", 3.45, 0.78, 5.6],
			["icecream", 7.2, 0.78, 5.55],
			["cupcake", 7.7, 0.78, 5.85],
			["suitcase", 0.44, 0.3, 6.55],
			["yarn", 0.44, 0.3, 7.05],
			["cap", 0.44, 0.3, 7.52],
			["teddy", 0.44, 1.1, 6.55],
			["rocket", 0.44, 1.1, 7.05],
			["crown", 0.44, 1.1, 7.52],
			["ball", 5.6, 0, 6.9],
			["cushion", 8.9, 0, 6.6],
		],
		secret: [
			["cake", -0.8, 0, 3.7],
			["sundae", -0.8, 0, 4.5],
		],
	},
	park: {
		area: AREA,
		start: { x: 5.2, z: 5.6 },
		surfaces: [
			top("rim", 6.85, 3.98, 8.15, 4.3, 0.56),
			top("stand-low", 2.95, 3.16, 4.85, 3.6, 0.4),
			top("stand-high", 2.95, 2.7, 4.85, 3.15, 0.78),
			nook,
		],
		blocks: [
			block(6.2, 1.7, 8.8, 4.3),
			block(6.9, 5.4, 9.5, 7.2),
			block(2, 1.2, 4.2, 2.1),
			block(3.9, 0.3, 6, 1.1),
			block(2.9, 2.68, 4.9, 3.66),
		],
		seats: [
			seat("bench-a", "Bench, left", 2.6, 0.5, 1.7, 0),
			seat("bench-b", "Bench, right", 3.6, 0.5, 1.7, 0),
			seat("swing-a", "Hover swing", 1.7, 0.6, 5.7, HALF, "ride"),
			seat("cloud", "Cloud bed", 8.2, 0.55, 6.3, -HALF, "lie"),
		],
		machine: { in: { x: 7.5, y: 1.6, z: 3 }, out: { x: 6.2, y: 0, z: 4.9 } },
		shelf: ["ball", "kite", "flower", "banana", "cookie", "bone"],
		starts: [
			["flower", 3.2, 0.78, 2.94],
			["flower", 3.67, 0.78, 2.94],
			["flower", 4.13, 0.78, 2.94],
			["flower", 4.6, 0.78, 2.94],
			["strawberry", 3.2, 0.4, 3.38],
			["orange", 3.67, 0.4, 3.38],
			["banana", 4.13, 0.4, 3.38],
			["kiwi", 4.6, 0.4, 3.38],
			["cupcake", 2.75, 0, 6.6],
			["cookie", 3.4, 0, 6.6],
			["strawberry", 4.1, 0, 6.6],
			["milk", 2.7, 0, 7.2],
			["donut", 3.5, 0, 7.2],
			["orange", 4.25, 0, 7.2],
			["cookie", 3.1, 0.5, 1.75],
			["ball", 5.6, 0, 4.4],
			["ball", 1, 0, 7],
			["kite", 5.8, 0, 6.9],
			["flower", 9.3, 0, 7.5],
			["bone", 5.3, 0, 7.4],
			["cap", 6.2, 0, 5],
			["cushion", 1.1, 0, 3.4],
		],
		secret: [
			["bubble", -0.8, 0, 3.7],
			["flowercrown", -0.8, 0, 4.5],
		],
	},
	petshop: {
		area: AREA,
		start: { x: 5.2, z: 5.8 },
		surfaces: [
			top("counter", 1, 1.2, 4.4, 2.2, 1),
			top("shelf-low", 6.25, 0.08, 9.7, 0.62, 1.85),
			top("shelf-high", 6.25, 0.08, 9.7, 0.62, 2.75),
			top("bench", 6, 1.2, 9.3, 2.1, 0.9),
			nook,
		],
		blocks: [block(4.4, 1, 5.8, 2.4), block(8.1, 2.9, 9.7, 4.4), block(6.7, 4.8, 9.2, 6.5), block(1.4, 5.3, 2.6, 6.5)],
		seats: [
			seat("stool-a", "Round stool", 2.2, 0.55, 3.2, Math.PI),
			seat("pillow", "Giant pet pillow", 7.9, 0.3, 5.6, -HALF, "lie"),
			seat("groom", "Grooming chair", 2, 0.55, 5.9, HALF),
		],
		machine: { in: { x: 5.1, y: 2.2, z: 1.7 }, out: { x: 5.1, y: 0, z: 3.1 } },
		shelf: ["bone", "yarn", "gear", "bolt", "ball", "milk"],
		starts: [
			["yarn", 6.55, 1.85, 0.38],
			["ball", 7.03, 1.85, 0.38],
			["yarn", 7.5, 1.85, 0.38],
			["bone", 7.97, 1.85, 0.38],
			["teddy", 8.45, 1.85, 0.38],
			["yarn", 8.93, 1.85, 0.38],
			["ball", 9.4, 1.85, 0.38],
			["milk", 6.55, 2.75, 0.38],
			["bone", 7.03, 2.75, 0.38],
			["milk", 7.5, 2.75, 0.38],
			["cushion", 7.97, 2.75, 0.38],
			["milk", 8.45, 2.75, 0.38],
			["teddy", 8.93, 2.75, 0.38],
			["bone", 9.4, 2.75, 0.38],
			["gear", 6.5, 0.9, 1.65],
			["bolt", 7.27, 0.9, 1.65],
			["gear", 8.03, 0.9, 1.65],
			["bolt", 8.8, 0.9, 1.65],
			["milk", 1.5, 1, 1.85],
			["bone", 2.2, 1, 1.85],
			["cookie", 2.9, 1, 1.85],
			["yarn", 3.6, 1, 1.85],
			["ball", 5.7, 0, 5],
			["cushion", 4.4, 0, 6.8],
			["teddy", 7.3, 0, 7.2],
			["ball", 3.3, 0, 5],
		],
		secret: [
			["robopup", -0.8, 0, 3.7],
			["robochick", -0.8, 0, 4.5],
		],
	},
	school: {
		area: AREA,
		start: { x: 5, z: 6.8 },
		surfaces: [
			top("teacher", 3.8, 1.5, 5.8, 2.4, 0.9),
			top("desk-a", 2.1, 4, 3.5, 4.8, 0.78),
			top("desk-b", 6.1, 4, 7.5, 4.8, 0.78),
			top("shelf-low", 7.5, 0.08, 9.7, 0.62, 1.95),
			top("shelf-high", 7.5, 0.08, 9.7, 0.62, 2.85),
			top("books-low", 0.1, 0.52, 0.75, 2.68, 0.3),
			top("books", 0.1, 0.52, 0.75, 2.68, 1),
			nook,
		],
		blocks: [block(7.5, 1.7, 9.3, 3.5), block(8.3, 5.7, 9.7, 7.1)],
		seats: [
			seat("desk-seat-a", "Desk by the door", 2.8, 0.5, 5.3, Math.PI),
			seat("desk-seat-b", "Desk by the lab", 6.8, 0.5, 5.3, Math.PI),
			seat("orbit", "Rocket chair", 9, 0.6, 6.4, 0, "ride"),
		],
		machine: { in: { x: 8.4, y: 2.2, z: 2.6 }, out: { x: 8.4, y: 0, z: 4.1 } },
		shelf: ["book", "crayon", "flask", "rocket", "orange"],
		starts: [
			["flask", 7.8, 1.95, 0.38],
			["rocket", 8.2, 1.95, 0.38],
			["flask", 8.6, 1.95, 0.38],
			["rocket", 9.0, 1.95, 0.38],
			["flask", 9.4, 1.95, 0.38],
			["book", 7.8, 2.85, 0.38],
			["lantern", 8.2, 2.85, 0.38],
			["ball", 8.6, 2.85, 0.38],
			["book", 9.0, 2.85, 0.38],
			["crown", 9.4, 2.85, 0.38],
			["book", 0.44, 1, 1.35],
			["teddy", 0.44, 1, 1.85],
			["book", 0.44, 1, 2.35],
			["book", 0.44, 0.3, 0.8],
			["book", 0.44, 0.3, 1.33],
			["crayon", 0.44, 0.3, 1.87],
			["book", 0.44, 0.3, 2.4],
			["book", 2.4, 0.78, 4.4],
			["orange", 2.8, 0.78, 4.4],
			["crayon", 3.2, 0.78, 4.4],
			["crayon", 6.4, 0.78, 4.4],
			["rocket", 6.85, 0.78, 4.4],
			["book", 7.25, 0.78, 4.4],
			["book", 4.4, 0.9, 2],
			["flask", 4.9, 0.9, 2],
			["ball", 5.6, 0, 6.3],
			["crayon", 3.8, 0, 6.3],
			["rocket", 7.4, 0, 7],
			["cap", 2.6, 0, 7.1],
		],
		secret: [
			["planet", -0.8, 0, 3.7],
			["helmet", -0.8, 0, 4.5],
		],
	},
	// Its seats and tops are the kid's own furniture: see `loftKit`.
	loft: {
		area: AREA,
		start: { x: 5.5, z: 6.4 },
		surfaces: [top("shelf-high", 1.05, 0.08, 7.65, 0.62, 3.42), nook],
		seats: [],
		// It floats in the corner over whatever's there.
		machine: { in: { x: 9.1, y: 3.5, z: 0.95 }, out: { x: 7.8, y: 0, z: 6.4 } },
		shelf: ["teddy", "lantern", "crown", "cushion", "book", "cookie"],
		starts: [
			["book", 1.35, 3.42, 0.38],
			["lantern", 1.9, 3.42, 0.38],
			["teddy", 2.44, 3.42, 0.38],
			["flower", 2.99, 3.42, 0.38],
			["ball", 3.53, 3.42, 0.38],
			["rocket", 4.08, 3.42, 0.38],
			["crown", 4.62, 3.42, 0.38],
			["book", 5.17, 3.42, 0.38],
			["cushion", 5.71, 3.42, 0.38],
			["parcel", 6.26, 3.42, 0.38],
			["yarn", 6.8, 3.42, 0.38],
			["lantern", 7.35, 3.42, 0.38],
			["teddy", 3.4, 0, 7.3],
			["lantern", 8.6, 0, 7.3],
			["crown", 6.6, 0, 7.4],
			["cushion", 4.4, 0, 6.6],
			["cookie", 6.3, 0, 5.9],
			["ball", 2.2, 0, 6.6],
			["book", 7.4, 0, 6.6],
			["milk", 5.6, 0, 7.4],
		],
		secret: [
			["moonlamp", -0.8, 0, 3.7],
			["teddy", -0.8, 0, 4.5],
		],
	},
	tram: {
		area: AREA,
		start: { x: 5.4, z: 6.4 },
		surfaces: [
			top("kiosk", 7.3, 1.3, 9.3, 2.2, 1),
			top("tram-floor", 1.95, 2.25, 5.85, 2.68, 0.38),
			top("tram-roof", 1.9, 1.2, 5.9, 1.85, 2.63),
			top("rack-low", 0.1, 6.2, 0.75, 7.85, 0.3),
			top("rack-high", 0.1, 6.2, 0.75, 7.85, 1.1),
			top("trolley", 2.88, 6.3, 4.22, 7.1, 0.42),
			nook,
		],
		blocks: [block(1.3, 0.9, 6.5, 2.8), block(8.3, 2.9, 9.7, 4.3), block(7.1, 4.4, 8.1, 6.7)],
		seats: [
			seat("tram-a", "Tram, front seat", 2.6, 0.75, 1.9, 0, "sit"),
			seat("tram-b", "Tram, middle seat", 3.9, 0.75, 1.9, 0, "sit"),
			seat("tram-c", "Tram, back seat", 5.2, 0.75, 1.9, 0, "sit"),
			seat("wait-a", "Waiting bench, left", 7.6, 0.5, 5, HALF),
			seat("wait-b", "Waiting bench, right", 7.6, 0.5, 6.1, HALF),
		],
		machine: { in: { x: 9, y: 2.2, z: 3.6 }, out: { x: 9, y: 0, z: 4.9 } },
		shelf: ["suitcase", "parcel", "cap", "donut", "book"],
		starts: [
			["suitcase", 0.44, 0.3, 6.55],
			["parcel", 0.44, 0.3, 7.03],
			["suitcase", 0.44, 0.3, 7.52],
			["suitcase", 0.44, 1.1, 6.55],
			["teddy", 0.44, 1.1, 7.03],
			["parcel", 0.44, 1.1, 7.52],
			["parcel", 7.95, 1, 1.85],
			["donut", 8.24, 1, 1.85],
			["book", 8.53, 1, 1.85],
			["donut", 8.81, 1, 1.85],
			["parcel", 9.1, 1, 1.85],
			["suitcase", 2.55, 0.38, 2.45],
			["parcel", 5.5, 0.38, 2.45],
			["suitcase", 2.25, 2.63, 1.5],
			["parcel", 2.9, 2.63, 1.5],
			["suitcase", 4.9, 2.63, 1.5],
			["parcel", 5.5, 2.63, 1.5],
			["suitcase", 3.1, 0.42, 6.7],
			["parcel", 3.65, 0.42, 6.7],
			["ball", 4.05, 0.42, 6.7],
			["suitcase", 6.2, 0, 4.6],
			["cap", 4.8, 0, 5],
			["book", 2.2, 0, 4.4],
			["kite", 6, 0, 7.3],
		],
		secret: [
			["snowglobe", -0.8, 0, 3.7],
			["trophycup", -0.8, 0, 4.5],
		],
	},
};

const SEATS = Object.fromEntries(SKY_PLACES.map((p) => [p, new Map(PLACE_KIT[p].seats.map((s) => [s.id, s]))])) as Record<
	SkyPlaceId,
	Map<string, Seat>
>;
export const seatIn = (place: SkyPlaceId, id: string) => SEATS[place].get(id);

/** The loft's seats are furniture only the kid's device knows, so a saved one is taken at its word (`settle` checks it). */
const seatKnown = (place: SkyPlaceId, id: string) => !!seatIn(place, id) || (place === "loft" && id.startsWith("h:"));

/** How far in from the edges anyone or anything stands. */
const EDGE = 0.35;
const round = (n: number) => Math.round(n * 100) / 100;
const within = (n: number, lo: number, hi: number) => round(Math.min(hi, Math.max(lo, n)));
const inNook = (at: Spot2) => at.x < 0 && at.x >= nook.x0 && at.z >= nook.z0 && at.z <= nook.z1;

function keepIn(place: SkyPlaceId, at: Vec, open: boolean): Vec {
	const { w, d } = PLACE_KIT[place].area;
	const y = within(at.y, 0, 4);
	if (open && inNook(at)) return { x: round(at.x), y, z: round(at.z) };
	return { x: within(at.x, EDGE, w - EDGE), y, z: within(at.z, 0.1, d - EDGE) };
}
const keepSpot = (place: SkyPlaceId, at: Spot2, open: boolean): Spot2 => {
	const { w, d } = PLACE_KIT[place].area;
	if (open && inNook(at)) return { x: round(at.x), z: round(at.z) };
	return { x: within(at.x, EDGE, w - EDGE), z: within(at.z, 0.5, d - EDGE) };
};

// ── Beginning ──

const isNumber = (at: PlacedThing["at"]): at is Vec => "x" in at;
const startThings = (place: SkyPlaceId): PlacedThing[] =>
	PLACE_KIT[place].starts.map(([kind, x, y, z], i) => ({ uid: `${place}-${i}`, kind, at: { x, y, z } }));

export const starterWorld = (): World => ({
	v: 1,
	places: Object.fromEntries(
		SKY_PLACES.map((p) => [
			p,
			{
				things: startThings(p),
				actors: [{ uid: `${p}-me`, who: { kind: "me" }, at: { ...PLACE_KIT[p].start } }],
				machine: [],
				open: false,
			},
		]),
	) as unknown as World["places"],
});

/**
 * Checks a saved world and gives it back cleaned up: things, seats and people this version doesn't know are dropped or
 * stood on the floor, one thing to a hand and one person to a seat, everything inside its place, and any place added
 * since it was saved starts fresh. Null when it isn't a world at all.
 */
export function normalizeWorld(input: unknown): World | null {
	const parsed = z.object({ v: z.literal(1), places: z.record(z.string(), z.unknown()) }).safeParse(input);
	if (!parsed.success) return null;
	const world = starterWorld();
	for (const place of SKY_PLACES) {
		const raw = z
			.object({
				things: z.array(z.unknown()),
				actors: z.array(z.unknown()),
				machine: z.array(z.string()).catch([]),
				open: z.boolean().catch(false),
			})
			.safeParse(parsed.data.places[place]);
		if (!raw.success) continue;
		const { open } = raw.data;
		const used = new Set<string>();
		const actors: Actor[] = [];
		for (const a of raw.data.actors) {
			const actor = ActorSchema.safeParse(a).data;
			if (!actor || actors.length >= MAX_ACTORS || used.has(actor.uid) || !known(actor.who)) continue;
			used.add(actor.uid);
			const taken = "seat" in actor.at && used.has(`seat:${actor.at.seat}`);
			if ("seat" in actor.at && seatKnown(place, actor.at.seat) && !taken) used.add(`seat:${actor.at.seat}`);
			else actor.at = keepSpot(place, "seat" in actor.at ? PLACE_KIT[place].start : actor.at, open);
			actors.push(actor);
		}
		const things: PlacedThing[] = [];
		for (const t of raw.data.things) {
			const thing = PlacedThing.safeParse(t).data;
			if (!thing || things.length >= MAX_THINGS || used.has(thing.uid) || !THING.has(thing.kind)) continue;
			used.add(thing.uid);
			if (!isNumber(thing.at)) {
				const owner = "held" in thing.at ? thing.at.held : thing.at.worn;
				const slot = "held" in thing.at ? `${thing.at.held}:${thing.at.hand}` : `${owner}:worn`;
				const actor = actors.find((a) => a.uid === owner);
				if (!actor || used.has(slot)) thing.at = beside(place, actor);
				else used.add(slot);
			} else thing.at = keepIn(place, thing.at, true);
			things.push(thing);
		}
		world.places[place] = { things, actors, machine: raw.data.machine.filter((k) => THING.has(k)).slice(0, MACHINE_HOLDS), open };
	}
	return world;
}

const known = (who: Who) =>
	who.kind === "town" ? TOWNSFOLK.some((t) => t.id === who.id) : who.kind === "pet" ? ITEM.get(who.id)?.slot === "pet" : true;

// ── Moves ──

const change = (w: World, place: SkyPlaceId, next: Partial<PlaceState>): World => ({
	...w,
	places: { ...w.places, [place]: { ...w.places[place], ...next } },
});
const thingIn = (w: World, place: SkyPlaceId, id: string) => w.places[place].things.find((t) => t.uid === id);
const actorIn = (w: World, place: SkyPlaceId, id: string) => w.places[place].actors.find((a) => a.uid === id);
/** Moves one thing to the end (it was touched last), changed by `patch`. */
const retouch = (w: World, place: SkyPlaceId, t: PlacedThing, at: PlacedThing["at"]) =>
	change(w, place, { things: [...w.places[place].things.filter((o) => o.uid !== t.uid), { ...t, at }] });

/** On the floor next to someone (or in the middle of the room when there's no one). */
function beside(place: SkyPlaceId, actor?: Actor, kit: PlaceKit = PLACE_KIT[place]): Vec {
	const seat = actor && "seat" in actor.at ? actor.at.seat : null;
	const at = !actor ? kit.start : "seat" in actor.at ? (kit.seats.find((s) => s.id === seat) ?? kit.start) : actor.at;
	const spot = keepIn(place, { x: at.x + 0.65, y: 0, z: at.z + 0.45 }, at.x < 0);
	// Never under a table or inside the tram, where it couldn't be seen.
	return spot.x < 0 ? spot : { ...openFloor({ area: kit.area, blocks: solid(kit) }, spot), y: 0 };
}

/** Something new off the place's shelf. Null when the place is full. */
export function takeFromShelf(w: World, place: SkyPlaceId, kind: string, id: string, at: Vec): World | null {
	const { things, open } = w.places[place];
	if (!THING.has(kind) || things.length >= MAX_THINGS || things.some((t) => t.uid === id)) return null;
	return change(w, place, { things: [...things, { uid: id, kind, at: keepIn(place, at, open) }] });
}

/** Sets a thing down. */
export function putThing(w: World, place: SkyPlaceId, id: string, at: Vec): World {
	const t = thingIn(w, place, id);
	return t ? retouch(w, place, t, keepIn(place, at, w.places[place].open)) : w;
}

/** Puts a thing in someone's hand. What that hand held goes to the hand it came from, or on the floor beside them. */
export function giveThing(w: World, place: SkyPlaceId, id: string, to: string, hand: Hand, kit: PlaceKit = PLACE_KIT[place]): World {
	const t = thingIn(w, place, id);
	const actor = actorIn(w, place, to);
	if (!t || !actor || actor.who.kind === "pet") return w;
	const had = w.places[place].things.find((o) => o.uid !== id && "held" in o.at && o.at.held === to && o.at.hand === hand);
	const out = had ? retouch(w, place, had, "held" in t.at && t.at.held === to ? t.at : beside(place, actor, kit)) : w;
	return retouch(out, place, t, { held: to, hand });
}

/** Puts something on someone's head. What they had on goes on the floor beside them. */
export function wearThing(w: World, place: SkyPlaceId, id: string, by: string, kit: PlaceKit = PLACE_KIT[place]): World {
	const t = thingIn(w, place, id);
	const actor = actorIn(w, place, by);
	if (!t || !actor || actor.who.kind === "pet" || THING.get(t.kind)?.use !== "wear") return w;
	const had = w.places[place].things.find((o) => o.uid !== id && "worn" in o.at && o.at.worn === by);
	return retouch(had ? retouch(w, place, had, beside(place, actor, kit)) : w, place, t, { worn: by });
}

/** One bite or sip. Pets eat too. */
export function eatThing(w: World, place: SkyPlaceId, id: string, by: string): { world: World; ate: false | "bite" | "last" } {
	const t = thingIn(w, place, id);
	const info = t && THING.get(t.kind);
	if (!t || !info || (info.use !== "eat" && info.use !== "drink") || !actorIn(w, place, by)) return { world: w, ate: false };
	const left = (t.bites ?? info.bites ?? 1) - 1;
	const { things } = w.places[place];
	if (left <= 0) return { world: change(w, place, { things: things.filter((o) => o.uid !== id) }), ate: "last" };
	return { world: change(w, place, { things: things.map((o) => (o.uid === id ? { ...o, bites: left } : o)) }), ate: "bite" };
}

const setActor = (w: World, place: SkyPlaceId, id: string, at: Actor["at"]) =>
	change(w, place, { actors: w.places[place].actors.map((a) => (a.uid === id ? { ...a, at } : a)) });

export function moveActor(w: World, place: SkyPlaceId, id: string, to: Spot2): World {
	const actor = actorIn(w, place, id);
	if (!actor) return w;
	const at = keepSpot(place, to, w.places[place].open);
	return "x" in actor.at && actor.at.x === at.x && actor.at.z === at.z ? w : setActor(w, place, id, at);
}

/** Sits someone down. Whoever was there gets up and stands in front of the seat. */
export function seatActor(w: World, place: SkyPlaceId, id: string, seatId: string, kit: PlaceKit = PLACE_KIT[place]): World {
	const s = kit.seats.find((o) => o.id === seatId);
	if (!s || !actorIn(w, place, id)) return w;
	const there = w.places[place].actors.find((a) => a.uid !== id && "seat" in a.at && a.at.seat === seatId);
	const up = there ? moveActor(w, place, there.uid, { x: s.x + Math.sin(s.face) * 1.1, z: s.z + Math.cos(s.face) * 1.1 }) : w;
	return setActor(up, place, id, { seat: seatId });
}

/** Someone new arrives. Null when the place is full. */
export function addActor(w: World, place: SkyPlaceId, who: Who, id: string, at: Spot2): World | null {
	const { actors, open } = w.places[place];
	if (actors.length >= MAX_ACTORS || actors.some((a) => a.uid === id) || !known(who)) return null;
	return change(w, place, { actors: [...actors, { uid: id, who, at: keepSpot(place, at, open) }] });
}

/** Someone goes home, leaving what they had where they stood. */
export function removeActor(w: World, place: SkyPlaceId, id: string, kit: PlaceKit = PLACE_KIT[place]): World {
	const actor = actorIn(w, place, id);
	if (!actor) return w;
	return change(w, place, {
		actors: w.places[place].actors.filter((a) => a.uid !== id),
		things: w.places[place].things.map((t) =>
			("held" in t.at && t.at.held === id) || ("worn" in t.at && t.at.worn === id) ? { ...t, at: beside(place, actor, kit) } : t,
		),
	});
}

/** Puts a thing in the machine. It takes two. */
export function feedMachine(w: World, place: SkyPlaceId, id: string): World {
	const t = thingIn(w, place, id);
	const { machine, things } = w.places[place];
	if (!t || machine.length >= MACHINE_HOLDS) return w;
	return change(w, place, { machine: [...machine, t.kind], things: things.filter((o) => o.uid !== id) });
}

/** Makes something of the two things inside. Null until there are two. */
export function runMachine(w: World, place: SkyPlaceId, id: string, kit: PlaceKit = PLACE_KIT[place]): World | null {
	const [a, b] = w.places[place].machine;
	if (!a || !b) return null;
	return takeFromShelf(change(w, place, { machine: [] }), place, mix(place, a, b), id, kit.machine.out);
}

/** Opens or shuts the secret room. The first time it's opened since tidying, its things are inside. */
export function openSecret(w: World, place: SkyPlaceId, open: boolean): World {
	const s = w.places[place];
	if (s.open === open) return w;
	if (!open) {
		// No one's shut in: people step out before the door closes. Things stay, for next time.
		const actors = s.actors.map((a) => ("x" in a.at && a.at.x < 0 ? { ...a, at: keepSpot(place, { x: 0.9, z: a.at.z }, false) } : a));
		return change(w, place, { open, actors });
	}
	const have = new Set(s.things.map((t) => t.uid));
	const fresh = PLACE_KIT[place].secret
		.map(([kind, x, y, z], i): PlacedThing => ({ uid: `${place}-secret-${i}`, kind, at: { x, y, z } }))
		.filter((t) => !have.has(t.uid));
	return change(w, place, { open, things: [...s.things, ...fresh].slice(0, MAX_THINGS) });
}

/** Everything back on its shelves. The people stay, and anyone in the secret room steps out. */
export const tidyPlace = (w: World, place: SkyPlaceId): World =>
	change(openSecret(w, place, false), place, { things: startThings(place), machine: [], open: false });

/** Going somewhere else: what the kid's own character holds and wears comes along. */
export function carryAlong(w: World, from: SkyPlaceId, to: SkyPlaceId, kit: PlaceKit = PLACE_KIT[to]): World {
	const mine = (p: SkyPlaceId) => w.places[p].actors.find((a) => a.who.kind === "me")?.uid;
	const a = mine(from);
	const b = mine(to);
	if (!a || !b || from === to) return w;
	const has = (t: PlacedThing, id: string) => ("held" in t.at && t.at.held === id) || ("worn" in t.at && t.at.worn === id);
	const room = MAX_THINGS - w.places[to].things.length;
	const going = w.places[from].things.filter((t) => has(t, a)).slice(0, Math.max(0, room));
	if (!going.length) return w;
	const gone = new Set(going.map((t) => t.uid));
	let next = change(w, from, { things: w.places[from].things.filter((t) => !gone.has(t.uid)) });
	const there = new Set(next.places[to].things.map((t) => t.uid));
	for (const t of going) {
		let id = t.uid;
		for (let n = 2; there.has(id); n++) id = `${t.uid.slice(0, 20)}~${n}`;
		there.add(id);
		next = change(next, to, { things: [...next.places[to].things, { ...t, uid: id, at: beside(to, actorIn(next, to, b), kit) }] });
		next = "held" in t.at ? giveThing(next, to, id, b, t.at.hand, kit) : wearThing(next, to, id, b, kit);
	}
	return next;
}

/** How someone in town looks: seeded from who they are, in free clothes, with no pet of their own. */
export function townsfolkLook(id: TownsfolkId): Look {
	const look = randomLook(seeded(seedFrom(`sky|${id}`)));
	const { pet: _, petwear: __, ...slots } = look.slots;
	return { ...look, slots, name: TOWNSFOLK.find((t) => t.id === id)!.name };
}

/** Pets anyone can bring along: the ones that cost nothing, and any the kid has unlocked. */
export const petsFor = (items: readonly Item[], unlocked: ReadonlySet<string>) =>
	items.filter((i) => i.slot === "pet" && !i.holiday && (i.cost === 0 || unlocked.has(i.id)));
