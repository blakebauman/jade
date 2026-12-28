import { describe, expect, it } from "vitest";
import { levelAt, levelPoints, REWARDS, rewardsBetween } from "../level.ts";
import { addRecords, PLAY_GAMES, type PlayRecords, RECORD_KEYS, recordsOf } from "../trophies.ts";

describe("the level", () => {
	it("starts at 1 and takes a little longer each time", () => {
		expect(levelAt(0)).toEqual({ level: 1, into: 0, need: 100 });
		expect(levelAt(99).level).toBe(1);
		expect(levelAt(100)).toEqual({ level: 2, into: 0, need: 150 });
		expect(levelAt(250)).toEqual({ level: 3, into: 0, need: 200 });
	});

	it("goes up in the first go of a game, with its first trophy", () => {
		expect(levelAt(levelPoints(recordsOf({ game: "gobble", score: 150, ate: {}, holes: 0 }))).level).toBe(2);
	});

	it("never goes down, whatever is added", () => {
		let r: PlayRecords = {};
		let last = 0;
		for (let i = 0; i < 400; i++) {
			r = addRecords(r, { [RECORD_KEYS[(i * 7) % RECORD_KEYS.length]!]: (i * 37) % 90 });
			const now = levelPoints(r);
			expect(now).toBeGreaterThanOrEqual(last);
			last = now;
		}
	});

	it("is fed by every game, and not by time", () => {
		for (const g of PLAY_GAMES) {
			const some = Object.fromEntries(
				[...RECORD_KEYS, "town.finds", "roxy.items"].filter((k) => k.startsWith(`${g}.`) && !k.endsWith(".time")).map((k) => [k, 5000]),
			);
			expect(levelPoints(some)).toBeGreaterThan(100);
			expect(levelPoints({ [`${g}.time`]: 1e6 })).toBe(0);
		}
	});

	it("opens each reward once, on its level", () => {
		expect(rewardsBetween(1, 2).map((r) => r.id)).toEqual(["bubblegum"]);
		expect(rewardsBetween(2, 2)).toEqual([]);
		expect(rewardsBetween(0, 99)).toHaveLength(REWARDS.length);
		expect(new Set(REWARDS.map((r) => r.id)).size).toBe(REWARDS.length);
	});
});
