import type { QuestEvent } from "./quests.ts";

/**
 * What a kid has done in the games, kept as numbers that only ever go up, and the trophies those numbers earn. Play
 * only: nothing about spelling, math or code is counted here. A trophy is worked out from the numbers, never stored, so
 * it can't be lost and is the same on every device.
 *
 * `sum` numbers add up across devices, and `best` ones take the highest.
 */
export const RECORDS = {
	"bloom.saved": "sum",
	"pulse.goes": "sum",
	"pulse.best": "best",
	"pulse.streak": "best",
	"pulse.stars": "best",
	"pulse.time": "sum",
	/** The biggest any of the kid's cities has been, and the most rings lit in one. */
	"lumen.people": "best",
	"lumen.rings": "best",
	"lumen.fires": "sum",
	"lumen.time": "sum",
	"piano.goes": "sum",
	"piano.accuracy": "best",
	"piano.lesson": "best",
	"piano.time": "sum",
	"ridge.goes": "sum",
	"ridge.best": "best",
	"ridge.time": "sum",
	"gobble.goes": "sum",
	"gobble.best": "best",
	"gobble.holes": "sum",
	"jelly.goes": "sum",
	"jelly.best": "best",
	"jelly.rows": "sum",
	"jelly.mostRows": "best",
	"phoenix.goes": "sum",
	"phoenix.best": "best",
	"phoenix.rises": "sum",
	"phoenix.streak": "best",
	"phoenix.flames": "best",
	"havoc.best": "best",
	"havoc.points": "sum",
	"havoc.combo": "best",
	/** The island keeps its own count for each kid, so these are its totals, not this device's. */
	"woods.built": "best",
	"woods.rescued": "best",
	"woods.nights": "best",
	"town.visits": "sum",
	"roxy.tries": "sum",
	"squishy.made": "sum",
	"squishy.wears": "sum",
	"squishy.care": "sum",
	/** Seconds spent in each game, for the favorite. */
	"bloom.time": "sum",
	"gobble.time": "sum",
	"jelly.time": "sum",
	"phoenix.time": "sum",
	"havoc.time": "sum",
	"woods.time": "sum",
	"town.time": "sum",
	"roxy.time": "sum",
	"squishy.time": "sum",
} as const satisfies Record<string, "sum" | "best">;

export type RecordKey = keyof typeof RECORDS;
export const RECORD_KEYS = Object.keys(RECORDS) as [RecordKey, ...RecordKey[]];
/** Counted by the server from what it already keeps: things found around town, and things unlocked. */
export type ServerRecordKey = "town.finds" | "roxy.items";
export type PlayRecords = Partial<Record<RecordKey | ServerRecordKey, number>>;

export const PLAY_GAMES = [
	"havoc",
	"roxy",
	"gobble",
	"jelly",
	"town",
	"woods",
	"phoenix",
	"squishy",
	"ridge",
	"bloom",
	"pulse",
	"lumen",
	"piano",
] as const;
export type PlayGame = (typeof PLAY_GAMES)[number];

/** Puts what `more` says on top of `into`: sums added, bests kept. */
export function addRecords(into: PlayRecords, more: PlayRecords): PlayRecords {
	const out = { ...into };
	for (const [k, n] of Object.entries(more) as [keyof PlayRecords, number][])
		out[k] = RECORDS[k as RecordKey] === "sum" ? (out[k] ?? 0) + n : Math.max(out[k] ?? 0, n);
	return out;
}

/** What something reported by a game adds. Campfire Woods' comes from its island instead. */
export function recordsOf(e: QuestEvent): PlayRecords {
	switch (e.game) {
		case "gobble":
			return { "gobble.goes": 1, "gobble.best": e.score, "gobble.holes": e.holes };
		case "jelly":
			return { "jelly.goes": 1, "jelly.best": e.score, "jelly.rows": e.rows, "jelly.mostRows": e.rows };
		case "phoenix":
			return {
				"phoenix.goes": 1,
				"phoenix.best": e.score,
				"phoenix.rises": e.rises,
				"phoenix.streak": e.streak,
				"phoenix.flames": e.flames,
			};
		case "havoc":
			return { "havoc.points": e.points, "havoc.combo": e.combo };
		case "town":
			return { "town.visits": 1 };
		case "studio":
			return { "roxy.tries": 1 };
		case "woods":
			return {};
	}
}

export type Trophy = {
	id: string;
	game: PlayGame;
	label: string;
	/** How to earn it, in the kid's words. */
	hint: string;
	key: RecordKey | ServerRecordKey;
	need: number;
};

/** Four for each game: one for starting, two along the way, and one to be proud of last. */
export const TROPHIES: readonly Trophy[] = [
	{ id: "havoc-first", game: "havoc", label: "First boom", hint: "Score 1,000 chaos", key: "havoc.points", need: 1_000 },
	{ id: "havoc-chain", game: "havoc", label: "Chain reaction", hint: "Set off a ×15 chain", key: "havoc.combo", need: 15 },
	{ id: "havoc-build", game: "havoc", label: "Mad inventor", hint: "Score 50,000 in one build", key: "havoc.best", need: 50_000 },
	{ id: "havoc-million", game: "havoc", label: "Total havoc", hint: "Score a million chaos in all", key: "havoc.points", need: 1_000_000 },

	{ id: "roxy-first", game: "roxy", label: "New look", hint: "Try something on", key: "roxy.tries", need: 1 },
	{ id: "roxy-tries", game: "roxy", label: "Dress-up day", hint: "Try things on 50 times", key: "roxy.tries", need: 50 },
	{ id: "roxy-items", game: "roxy", label: "Full closet", hint: "Unlock 10 things", key: "roxy.items", need: 10 },
	{ id: "roxy-star", game: "roxy", label: "Style star", hint: "Unlock 40 things", key: "roxy.items", need: 40 },

	{ id: "gobble-first", game: "gobble", label: "First bite", hint: "Finish a round", key: "gobble.goes", need: 1 },
	{ id: "gobble-holes", game: "gobble", label: "Hole eater", hint: "Gobble 10 other holes", key: "gobble.holes", need: 10 },
	{ id: "gobble-big", game: "gobble", label: "Big appetite", hint: "Gobble 1,000 in one round", key: "gobble.best", need: 1_000 },
	{ id: "gobble-town", game: "gobble", label: "Ate the town", hint: "Gobble 2,500 in one round", key: "gobble.best", need: 2_500 },

	{ id: "jelly-first", game: "jelly", label: "First wobble", hint: "Finish a game", key: "jelly.goes", need: 1 },
	{ id: "jelly-rows", game: "jelly", label: "Row popper", hint: "Pop 100 rows in all", key: "jelly.rows", need: 100 },
	{ id: "jelly-tower", game: "jelly", label: "Steady hands", hint: "Pop 20 rows in one game", key: "jelly.mostRows", need: 20 },
	{ id: "jelly-legend", game: "jelly", label: "Jelly legend", hint: "Score 10,000 in one game", key: "jelly.best", need: 10_000 },

	{ id: "town-first", game: "town", label: "Good eye", hint: "Find something hidden", key: "town.finds", need: 1 },
	{ id: "town-visits", game: "town", label: "Out and about", hint: "Go to places 20 times", key: "town.visits", need: 20 },
	{ id: "town-finds", game: "town", label: "Finder", hint: "Find 8 hidden things", key: "town.finds", need: 8 },
	{ id: "town-all", game: "town", label: "Found it all", hint: "Find all 15 hidden things", key: "town.finds", need: 15 },

	{ id: "woods-night", game: "woods", label: "First night", hint: "Keep the fire going all night", key: "woods.nights", need: 1 },
	{ id: "woods-build", game: "woods", label: "Builder", hint: "Build 100 blocks", key: "woods.built", need: 100 },
	{ id: "woods-rescue", game: "woods", label: "Animal friend", hint: "Bring 5 lost animals home", key: "woods.rescued", need: 5 },
	{ id: "woods-keeper", game: "woods", label: "Keeper of the fire", hint: "Keep it going for 10 nights", key: "woods.nights", need: 10 },

	{ id: "phoenix-first", game: "phoenix", label: "First set", hint: "Finish a party", key: "phoenix.goes", need: 1 },
	{ id: "phoenix-rise", game: "phoenix", label: "Phoenix caller", hint: "Make the Phoenix rise 10 times", key: "phoenix.rises", need: 10 },
	{ id: "phoenix-streak", game: "phoenix", label: "On the beat", hint: "Hit 50 notes in a row", key: "phoenix.streak", need: 50 },
	{ id: "phoenix-legend", game: "phoenix", label: "Legendary party", hint: "Finish with all 5 flames", key: "phoenix.flames", need: 5 },

	{ id: "bloom-first", game: "bloom", label: "First bloom", hint: "Save a picture to your gallery", key: "bloom.saved", need: 1 },
	{ id: "bloom-three", game: "bloom", label: "Triptych", hint: "Save 3 pictures", key: "bloom.saved", need: 3 },
	{ id: "bloom-six", game: "bloom", label: "Colorist", hint: "Save 6 pictures", key: "bloom.saved", need: 6 },
	{ id: "bloom-dozen", game: "bloom", label: "Gallery show", hint: "Save 12 pictures", key: "bloom.saved", need: 12 },
	{ id: "pulse-first", game: "pulse", label: "Sound check", hint: "Earn a star in Pulse Foundry", key: "pulse.stars", need: 1 },
	{ id: "pulse-streak", game: "pulse", label: "In the groove", hint: "Get a streak of 12 notes", key: "pulse.streak", need: 12 },
	{ id: "pulse-five", game: "pulse", label: "Encore", hint: "Earn stars in 5 performances", key: "pulse.goes", need: 5 },
	{ id: "pulse-three", game: "pulse", label: "Headliner", hint: "Earn 3 stars in one performance", key: "pulse.stars", need: 3 },
	{ id: "piano-first", game: "piano", label: "First phrase", hint: "Finish a piano lesson", key: "piano.goes", need: 1 },
	{ id: "piano-clean", game: "piano", label: "Note perfect", hint: "Play a lesson with 100% accuracy", key: "piano.accuracy", need: 100 },
	{ id: "piano-five", game: "piano", label: "High five", hint: "Finish 5 lessons, including repeats", key: "piano.goes", need: 5 },
	{ id: "piano-six", game: "piano", label: "Grand finale", hint: "Finish piano lesson 6 or higher", key: "piano.lesson", need: 6 },
	{ id: "lumen-first", game: "lumen", label: "First light", hint: "Light a ring of the spire in Lumen Bay", key: "lumen.rings", need: 1 },
	{ id: "lumen-fires", game: "lumen", label: "Fire watch", hint: "Send drones to put out 3 fires", key: "lumen.fires", need: 3 },
	{ id: "lumen-city", game: "lumen", label: "City lights", hint: "Grow a city of 1,800 people", key: "lumen.people", need: 1800 },
	{ id: "lumen-beacon", game: "lumen", label: "Beacon of the Bay", hint: "Light all 5 rings of the spire", key: "lumen.rings", need: 5 },
	{ id: "ridge-first", game: "ridge", label: "First descent", hint: "Finish a downhill trail", key: "ridge.goes", need: 1 },
	{ id: "ridge-score", game: "ridge", label: "Gate chaser", hint: "Score 1,500 points on one trail", key: "ridge.best", need: 1500 },
	{ id: "ridge-five", game: "ridge", label: "Trail rider", hint: "Finish 5 downhill runs", key: "ridge.goes", need: 5 },
	{ id: "ridge-peak", game: "ridge", label: "Peak form", hint: "Score 2,500 points on one trail", key: "ridge.best", need: 2500 },
	{ id: "squishy-first", game: "squishy", label: "First squish", hint: "Make a squishy", key: "squishy.made", need: 1 },
	{ id: "squishy-dress", game: "squishy", label: "Squishy stylist", hint: "Dress squishies up 25 times", key: "squishy.wears", need: 25 },
	{ id: "squishy-care", game: "squishy", label: "Best buddy", hint: "Feed, wash or play ball 20 times", key: "squishy.care", need: 20 },
	{ id: "squishy-maker", game: "squishy", label: "Squish master", hint: "Make 15 squishies", key: "squishy.made", need: 15 },
];

export const trophyHave = (t: Trophy, r: PlayRecords) => Math.min(r[t.key] ?? 0, t.need);
export const trophyEarned = (t: Trophy, r: PlayRecords) => (r[t.key] ?? 0) >= t.need;
export const trophiesEarned = (r: PlayRecords) => TROPHIES.filter((t) => trophyEarned(t, r));

/** The game played the longest, once one has had a couple of minutes. */
export function favoriteGame(r: PlayRecords): PlayGame | null {
	const [game, seconds] = PLAY_GAMES.map((g) => [g, r[`${g}.time`] ?? 0] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
	return seconds >= 120 ? game : null;
}
