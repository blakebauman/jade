/** The numbers behind Lumen Bay. Everything a balance change touches is here. */

/** The map is N by N tiles, in SECTOR-sized squares of land that are bought one at a time. */
export const N = 64;
export const SIZE = N * N;
export const SECTOR = 16;
export const SECTORS = N / SECTOR;

export const KIND = { empty: 0, road: 1, homes: 2, shops: 3, works: 4, civic: 5, spire: 6 } as const;
export type ZoneId = "homes" | "shops" | "works";
export const ZONES: readonly ZoneId[] = ["homes", "shops", "works"];

/** Steps in a city day. At normal speed a day is a second. */
export const DAY = 8;
export const STEP_HZ = 8;
export const SPEEDS = [0, 1, 2, 4] as const;

export const ZONE = {
	homes: { cost: 20, holds: [0, 8, 20, 46, 100, 210], power: [0, 1, 2, 4, 8, 14] },
	shops: { cost: 25, holds: [0, 5, 12, 26, 54, 110], power: [0, 1, 3, 6, 11, 18] },
	works: { cost: 30, holds: [0, 9, 20, 40, 76, 130], power: [0, 2, 4, 8, 14, 22] },
} as const;
/** What a works puts in the air at each level. The top one is clean. */
export const SMOKE = [0, 26, 40, 54, 58, 22];
export const MAX_LEVEL = 5;
/** Land value a building needs before it can grow into each level. Works don't care about the view. */
export const VALUE_FOR = [0, 0, 18, 38, 56, 80];

export const ROAD = {
	street: { cost: 10, upkeep: 0.12, carries: 46 },
	skyway: { cost: 45, upkeep: 0.6, carries: 190 },
} as const;

export type CivicId = "park" | "grove" | "wind" | "bio" | "solar" | "fusion" | "hub" | "school" | "clinic" | "station";
export type Civic = {
	name: string;
	/** What it's for, in one line. */
	about: string;
	size: 1 | 2 | 3;
	cost: number;
	upkeep: number;
	/** Power made, or used when negative. */
	power: number;
	/** How far it reaches, in tiles. */
	reach: number;
	smoke: number;
	/** The rank that opens it. */
	rank: number;
	/** What an ion storm leaves of its power. */
	storm?: number;
};
export const CIVIC: Record<CivicId, Civic> = {
	wind: {
		name: "Wind turbine",
		about: "Clean power for a small block",
		size: 1,
		cost: 500,
		upkeep: 3,
		power: 45,
		reach: 0,
		smoke: 0,
		rank: 0,
		storm: 0.5,
	},
	park: {
		name: "Pocket park",
		about: "Cleaner air and happier homes",
		size: 1,
		cost: 120,
		upkeep: 0.8,
		power: 0,
		reach: 5,
		smoke: -34,
		rank: 0,
	},
	bio: {
		name: "Biofuel plant",
		about: "Lots of cheap power, lots of smoke",
		size: 2,
		cost: 2600,
		upkeep: 26,
		power: 260,
		reach: 0,
		smoke: 150,
		rank: 1,
		storm: 0.7,
	},
	hub: {
		name: "Drone hub",
		about: "Puts out fires and shields against storms",
		size: 2,
		cost: 1500,
		upkeep: 22,
		power: -6,
		reach: 13,
		smoke: 0,
		rank: 1,
	},
	school: {
		name: "Learning campus",
		about: "Lets homes grow into towers",
		size: 2,
		cost: 2400,
		upkeep: 30,
		power: -8,
		reach: 14,
		smoke: 0,
		rank: 2,
	},
	station: {
		name: "Maglev station",
		about: "Takes cars off the roads near it",
		size: 2,
		cost: 2800,
		upkeep: 26,
		power: -12,
		reach: 11,
		smoke: 0,
		rank: 2,
	},
	solar: {
		name: "Solar garden",
		about: "Clean, quiet power",
		size: 2,
		cost: 5200,
		upkeep: 12,
		power: 230,
		reach: 0,
		smoke: 0,
		rank: 3,
		storm: 0.25,
	},
	clinic: {
		name: "Healing centre",
		about: "Healthy, happy people. Needed for tall towers",
		size: 2,
		cost: 4200,
		upkeep: 44,
		power: -14,
		reach: 14,
		smoke: 0,
		rank: 3,
	},
	grove: {
		name: "Garden dome",
		about: "A big park that lifts a whole district",
		size: 2,
		cost: 1600,
		upkeep: 8,
		power: -2,
		reach: 9,
		smoke: -90,
		rank: 3,
	},
	fusion: {
		name: "Fusion ring",
		about: "Clean power for a whole city",
		size: 3,
		cost: 26000,
		upkeep: 190,
		power: 2400,
		reach: 0,
		smoke: 0,
		rank: 4,
		storm: 0.85,
	},
};
export const CIVIC_IDS = Object.keys(CIVIC) as CivicId[];

export const START_MONEY = 12_000;
/** Days in the red before the bay council takes the city back. */
export const DEBT_DAYS = 45;
export const LOAN = { gives: 6_000, perDay: 80, days: 90 } as const;

/** Every rank lights a ring of the spire. */
export const RANKS = [
	{ name: "Outpost", people: 0, gift: 0, news: "" },
	{ name: "Village", people: 60, gift: 1_000, news: "Drone hub and Biofuel plant are open" },
	{ name: "Town", people: 400, gift: 2_000, news: "Schools, skyways, maglev and new land are open" },
	{ name: "City", people: 1_800, gift: 4_000, news: "Healing centre, Solar garden and Garden dome are open" },
	{ name: "Metropolis", people: 6_500, gift: 8_000, news: "Fusion power is open" },
	{ name: "Beacon of the Bay", people: 20_000, gift: 20_000, news: "The spire is lit. Storms can’t cut your power now" },
] as const;
export const LAND_RANK = 2;
export const SKYWAY_RANK = 2;
export const STORM_RANK = 3;
/** The price of the next square of land. */
export const landPrice = (bought: number) => Math.round((2_500 * 1.35 ** bought) / 100) * 100;

export const TAX = { start: 9, min: 0, max: 20 } as const;
/** Money per person or job per day, at 100% tax and middling land. */
export const EARNS = { homes: 1.75, shops: 2.4, works: 2.1 } as const;

/** What looking after each person costs a day. A bigger city costs more a head. */
export const CARE = { each: 0.045, crowd: 45_000 } as const;
/** How fast a building climbs from each level. Towers take their time. */
export const CLIMB = [1, 0.75, 0.36, 0.2, 0.12, 0.12];

export const STORM = { every: 150, spread: 60, warn: 14, lasts: 12 } as const;
export const DRONES = { cost: 150 } as const;
