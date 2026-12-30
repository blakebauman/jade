import { CIVIC, type CivicId, KIND, N, SECTOR, SECTORS, SIZE, START_MONEY, STORM, TAX, type ZoneId } from "./data.ts";

/** One building that isn't a zone: a power plant, a school, a park. `x`,`y` is its lowest corner. */
export type Built = { uid: number; type: CivicId; x: number; y: number; turn: number };

/** Something that happened, for the picture and the sound to show. The simulation never reads these back. */
export type CityEvent =
	| { t: "grow" | "shrink" | "spawn" | "fire" | "burnt" | "saved" | "strike"; i: number }
	| { t: "rank"; rank: number }
	| { t: "powercut" | "powerback" | "stormwarn" | "storm" | "stormover" | "debt" | "over" | "loanpaid" };

/** Whole-number grids saved with the city. Every one is a byte a tile. */
const GRIDS = [
	"kind", // KIND
	"level", // a zone's building, or a road's tier (1 street, 2 skyway)
	"fill", // how full it is, 0–255
	"growth", // toward the next level, 0–200, resting at 100
	"variant", // which of its looks
	"tree", // wild trees still standing
	"fire", // how much of it is burning
	"help", // drones on their way
	"rubble",
	"fixed", // came with the land: the highway
	"smoke", // pollution, 0–100
	"value", // land value, 0–100
	"traffic", // how full the road is, 0–200 (100 is full)
	"happy", // 0–100
	"power", // 1 lit
	"linked", // 1 reached by road from the highway
	"park",
	"safety",
	"school",
	"clinic",
	"transit",
] as const;
export type Grid = (typeof GRIDS)[number];

export type Totals = {
	people: number;
	shopJobs: number;
	workJobs: number;
	happy: number;
	made: number;
	used: number;
	dark: number;
};
export type Ledger = {
	homes: number;
	shops: number;
	works: number;
	roads: number;
	services: number;
	power: number;
	care: number;
	loan: number;
	net: number;
};

/** Everything about a city that a save keeps, besides the grids. All plain numbers, so it's compared and stored as JSON. */
export type Facts = {
	id: string;
	seed: number;
	rng: number;
	step: number;
	money: number;
	rank: number;
	tax: Record<ZoneId, number>;
	demand: Record<ZoneId, number>;
	built: Built[];
	nextUid: number;
	land: number[];
	bought: number;
	debt: number;
	loan: number;
	loanUsed: boolean;
	over: boolean;
	/** The day the next storm lands, and the day it ends. 0 when none is planned. */
	stormAt: number;
	stormEnds: number;
	nextFire: number;
	firesOut: number;
	totals: Totals;
	ledger: Ledger;
};

export type City = Facts &
	Record<Grid, Uint8Array> & {
		/** Which building stands on a tile (its uid). */
		ref: Uint16Array;
		/** 1 where there's land. Worked out from the seed, never saved. */
		ground: Uint8Array;
		/** Tiles to the nearest water, up to 8. */
		shore: Uint8Array;
		/** The road tile a tile opens onto, or -1. */
		access: Int32Array;
		events: CityEvent[];
		/** Goes up whenever something is built, cleared, grown or lost, so the picture knows to redraw. */
		version: number;
	};

export const at = (x: number, y: number) => y * N + x;
export const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N;
export const sectorOf = (i: number) => Math.floor(Math.floor(i / N) / SECTOR) * SECTORS + Math.floor((i % N) / SECTOR);

/** Where the spire stands: a 4 by 4 plaza at the head of the bay. */
export const SPIRE = { x: 22, y: 41, size: 4 } as const;
/** The highway comes in from the north and stops here, waiting for a road. */
export const GATE = { x: 31, y: 27 } as const;

/** Seeded random numbers that live in the city, so a loaded city carries on exactly as it would have. */
export function roll(c: { rng: number }) {
	c.rng = (c.rng + 0x6d2b79f5) | 0;
	let t = Math.imul(c.rng ^ (c.rng >>> 15), 1 | c.rng);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Smooth noise from a seed, for coastlines and woods. */
export function noise(seed: number, x: number, y: number) {
	const h = (a: number, b: number) => {
		let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(seed, 1442695041);
		n = Math.imul(n ^ (n >>> 13), 1274126177);
		return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
	};
	const [x0, y0] = [Math.floor(x), Math.floor(y)];
	const s = (t: number) => t * t * (3 - 2 * t);
	const [u, v] = [s(x - x0), s(y - y0)];
	const top = h(x0, y0) * (1 - u) + h(x0 + 1, y0) * u;
	return top * (1 - v) + (h(x0, y0 + 1) * (1 - u) + h(x0 + 1, y0 + 1) * u) * v;
}

/** Where the land stops, going south down column x. The bay bites in at the middle. */
export function shoreline(seed: number, x: number) {
	const off = (x - 33) / 32;
	return 45.5 + 13 * off * off + (noise(seed, x / 7, 3.3) - 0.5) * 5;
}

function survey(c: City) {
	for (let y = 0; y < N; y++)
		for (let x = 0; x < N; x++) {
			const plaza = x >= SPIRE.x - 1 && x <= SPIRE.x + SPIRE.size && y >= SPIRE.y - 1 && y <= SPIRE.y + SPIRE.size;
			c.ground[at(x, y)] = plaza || y < shoreline(c.seed, x) ? 1 : 0;
		}
	for (let i = 0; i < SIZE; i++) {
		let near = 8;
		const [x, y] = [i % N, Math.floor(i / N)];
		for (let dy = -7; dy <= 7; dy++)
			for (let dx = -7; dx <= 7; dx++)
				if (inside(x + dx, y + dy) && !c.ground[at(x + dx, y + dy)]) near = Math.min(near, Math.abs(dx) + Math.abs(dy));
		c.shore[i] = near;
	}
}

const blank = (): Omit<City, keyof Facts> =>
	({
		...Object.fromEntries(GRIDS.map((g) => [g, new Uint8Array(SIZE)])),
		ref: new Uint16Array(SIZE),
		ground: new Uint8Array(SIZE),
		shore: new Uint8Array(SIZE),
		access: new Int32Array(SIZE).fill(-1),
		events: [],
		version: 1,
	}) as unknown as Omit<City, keyof Facts>;

export function newCity(seed: number, id = `c${seed}`): City {
	const facts: Facts = {
		id,
		seed,
		rng: seed | 0,
		step: 0,
		money: START_MONEY,
		rank: 0,
		tax: { homes: TAX.start, shops: TAX.start, works: TAX.start },
		demand: { homes: 1, shops: 0.2, works: 0.6 },
		built: [],
		nextUid: 1,
		land: [5, 6, 9, 10],
		bought: 0,
		debt: 0,
		loan: 0,
		loanUsed: false,
		over: false,
		stormAt: 0,
		stormEnds: 0,
		nextFire: 0,
		firesOut: 0,
		totals: { people: 0, shopJobs: 0, workJobs: 0, happy: 65, made: 0, used: 0, dark: 0 },
		ledger: { homes: 0, shops: 0, works: 0, roads: 0, services: 0, power: 0, care: 0, loan: 0, net: 0 },
	};
	const c: City = { ...facts, ...blank() };
	survey(c);
	for (let i = 0; i < SIZE; i++) {
		const [x, y] = [i % N, Math.floor(i / N)];
		c.variant[i] = Math.floor(noise(seed + 9, x * 7.3, y * 5.1) * 251);
		c.growth[i] = 100;
		// Woods thin out where the city starts, so the first streets have room.
		const clear = Math.max(0, 1 - Math.hypot(x - GATE.x, y - GATE.y - 3) / 15);
		if (c.ground[i] && (c.shore[i] ?? 0) > 1 && noise(seed + 4, x / 5.5, y / 5.5) - clear * 0.5 > 0.52) c.tree[i] = 1;
	}
	for (let y = 0; y <= GATE.y; y++) {
		const i = at(GATE.x, y);
		c.kind[i] = KIND.road;
		c.level[i] = 1;
		c.fixed[i] = 1;
		c.tree[i] = 0;
	}
	for (let y = SPIRE.y; y < SPIRE.y + SPIRE.size; y++)
		for (let x = SPIRE.x; x < SPIRE.x + SPIRE.size; x++) {
			c.kind[at(x, y)] = KIND.spire;
			c.tree[at(x, y)] = 0;
		}
	return c;
}

export const day = (c: Facts) => Math.floor(c.step / 8);
export const stormy = (c: Facts) => c.stormAt > 0 && day(c) >= c.stormAt && day(c) < c.stormEnds;
export const planStorm = (c: Facts) => {
	c.stormAt = day(c) + STORM.every + Math.floor(roll(c) * STORM.spread);
	c.stormEnds = c.stormAt + STORM.lasts;
};
export const footprint = (type: CivicId, x: number, y: number) => {
	const n = CIVIC[type].size;
	return Array.from({ length: n * n }, (_, k) => [x + (k % n), y + Math.floor(k / n)] as const);
};

// --- Saving ---------------------------------------------------------------------------------------------------------

const VERSION = 1;
const pack = (bytes: Uint8Array) => {
	let s = "";
	for (let i = 0; i < bytes.length; i += 4096) s += String.fromCharCode(...bytes.subarray(i, i + 4096));
	return btoa(s);
};
const unpack = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));

export function save(c: City): string {
	const { ref, ground: _g, shore: _s, access: _a, events: _e, version: _v, ...rest } = c;
	const facts = Object.fromEntries(Object.entries(rest).filter(([k]) => !(GRIDS as readonly string[]).includes(k)));
	const grids = Object.fromEntries(GRIDS.map((g) => [g, pack(c[g])]));
	return JSON.stringify({ v: VERSION, facts, grids, ref: pack(new Uint8Array(ref.buffer)) });
}

/** A saved city, or null when the text isn't one. */
export function load(text: string | null): City | null {
	if (!text) return null;
	try {
		const s = JSON.parse(text) as { v: number; facts: Facts; grids: Record<Grid, string>; ref: string };
		if (s.v !== VERSION || !Array.isArray(s.facts.built)) return null;
		const c: City = { ...s.facts, ...blank() };
		for (const g of GRIDS) {
			const bytes = unpack(s.grids[g]);
			if (bytes.length !== SIZE) return null;
			c[g].set(bytes);
		}
		c.ref.set(new Uint16Array(unpack(s.ref).buffer));
		survey(c);
		findAccess(c);
		return c;
	} catch {
		return null;
	}
}

/** The tiles a building can reach a road across: next door first, then one plot back. */
const REACH = [
	[0, 1],
	[1, 0],
	[0, -1],
	[-1, 0],
	[1, 1],
	[1, -1],
	[-1, -1],
	[-1, 1],
	[0, 2],
	[2, 0],
	[0, -2],
	[-2, 0],
] as const;

/** Finds the road each zoned tile and building opens onto. */
export function findAccess(c: City) {
	c.access.fill(-1);
	for (let i = 0; i < SIZE; i++) {
		const k = c.kind[i]!;
		if (k < KIND.homes || k > KIND.works) continue;
		const [x, y] = [i % N, Math.floor(i / N)];
		for (const [dx, dy] of REACH) {
			if (!inside(x + dx, y + dy) || c.kind[at(x + dx, y + dy)] !== KIND.road) continue;
			c.access[i] = at(x + dx, y + dy);
			break;
		}
	}
	for (const b of c.built) {
		const road = roadBeside(c, b.type, b.x, b.y);
		for (const [x, y] of footprint(b.type, b.x, b.y)) c.access[at(x, y)] = road;
	}
}

/** A road touching a building's edge, or -1. */
export function roadBeside(c: City, type: CivicId, x: number, y: number) {
	const n = CIVIC[type].size;
	for (let k = 0; k < n; k++)
		for (const [ax, ay] of [
			[x + k, y + n],
			[x + n, y + k],
			[x + k, y - 1],
			[x - 1, y + k],
		] as const)
			if (inside(ax, ay) && c.kind[at(ax, ay)] === KIND.road) return at(ax, ay);
	return -1;
}
