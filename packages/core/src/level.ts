import type { PlayRecords, RecordKey, ServerRecordKey } from "./trophies.ts";
import { trophiesEarned } from "./trophies.ts";

/**
 * One level for all the games. Its points are worked out from the kid's play records and trophies, never stored, so it
 * only ever goes up and is the same on every device. Practice never feeds it, and neither does time spent: only things
 * done. Changing a number here moves every kid's level, so only ever raise what something is worth.
 */
const WORTH: Partial<Record<RecordKey | ServerRecordKey, number>> = {
	"bloom.saved": 15,
	"piano.goes": 5,
	"pulse.goes": 10,
	"lumen.rings": 60,
	"lumen.fires": 5,
	"ridge.goes": 20,
	"gobble.goes": 20,
	"gobble.holes": 2,
	"jelly.goes": 10,
	"jelly.rows": 1,
	"phoenix.goes": 20,
	"phoenix.rises": 3,
	"havoc.points": 1 / 1_500,
	"woods.built": 1 / 5,
	"woods.rescued": 15,
	"woods.nights": 40,
	"town.visits": 5,
	"town.finds": 10,
	"roxy.tries": 1,
	"roxy.items": 5,
	"squishy.made": 15,
	"squishy.wears": 1,
	"squishy.care": 3,
};
/** What a trophy adds on top: a few good goes' worth. */
export const TROPHY_POINTS = 100;

export function levelPoints(r: PlayRecords): number {
	let n = trophiesEarned(r).length * TROPHY_POINTS;
	for (const [k, worth] of Object.entries(WORTH) as [keyof PlayRecords, number][]) n += Math.floor((r[k] ?? 0) * worth + 1e-9);
	return n;
}

/** Points from one level to the next: the first comes in a few goes, and each takes a little longer. */
const step = (level: number) => 100 + 50 * (level - 1);

export type Level = { level: number /** Points into this level, of the `need` it takes to reach the next. */; into: number; need: number };
export function levelAt(points: number): Level {
	let level = 1;
	let into = Math.max(0, points);
	while (into >= step(level)) into -= step(level++);
	return { level, into, need: step(level) };
}

/** Rings for the kid's sticker, and titles under their name, each opened by a level. */
export const FRAMES = [
	{ id: "bubblegum", label: "Bubblegum", level: 2 },
	{ id: "ocean", label: "Ocean", level: 4 },
	{ id: "grape", label: "Grape", level: 6 },
	{ id: "candy", label: "Candy stripe", level: 8 },
	{ id: "forest", label: "Forest", level: 10 },
	{ id: "melon", label: "Watermelon", level: 12 },
	{ id: "galaxy", label: "Galaxy", level: 15 },
	{ id: "rainbow", label: "Rainbow", level: 20 },
] as const;
export const TITLES = [
	{ id: "rookie", label: "Rookie", level: 1 },
	{ id: "explorer", label: "Explorer", level: 3 },
	{ id: "adventurer", label: "Adventurer", level: 5 },
	{ id: "trailblazer", label: "Trailblazer", level: 7 },
	{ id: "allstar", label: "All-star", level: 9 },
	{ id: "champion", label: "Champion", level: 11 },
	{ id: "hero", label: "Game hero", level: 14 },
	{ id: "legend", label: "Legend", level: 18 },
] as const;
export type FrameId = (typeof FRAMES)[number]["id"];
export type TitleId = (typeof TITLES)[number]["id"];
export const FRAME_IDS = FRAMES.map((f) => f.id) as [FrameId, ...FrameId[]];
export const TITLE_IDS = TITLES.map((t) => t.id) as [TitleId, ...TitleId[]];

export type Reward =
	{ kind: "frame"; id: FrameId; label: string; level: number } | { kind: "title"; id: TitleId; label: string; level: number };
export const REWARDS: readonly Reward[] = [
	...FRAMES.map((f) => ({ kind: "frame" as const, ...f })),
	...TITLES.map((t) => ({ kind: "title" as const, ...t })),
].sort((a, b) => a.level - b.level);
/** What reaching `to` from `from` opened. */
export const rewardsBetween = (from: number, to: number) => REWARDS.filter((r) => r.level > from && r.level <= to);
