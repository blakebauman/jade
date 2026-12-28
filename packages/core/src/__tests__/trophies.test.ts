import { describe, expect, it } from "vitest";
import { FINDS } from "../roxy/index.ts";
import { addRecords, favoriteGame, PLAY_GAMES, recordsOf, TROPHIES, trophiesEarned } from "../trophies.ts";

describe("play records and trophies", () => {
	it("adds up sums and keeps the highest of bests", () => {
		const one = recordsOf({ game: "jelly", rows: 12, score: 2_900 });
		const both = addRecords(one, recordsOf({ game: "jelly", rows: 8, score: 1_000 }));
		expect(both).toEqual({ "jelly.goes": 2, "jelly.best": 2_900, "jelly.rows": 20, "jelly.mostRows": 12 });
		expect(one["jelly.goes"]).toBe(1);
	});

	it("earns a trophy at its number and never before", () => {
		const ids = (n: number) => trophiesEarned({ "gobble.goes": 1, "gobble.best": n }).map((t) => t.id);
		expect(ids(999)).toEqual(["gobble-first"]);
		expect(ids(1_000)).toEqual(["gobble-first", "gobble-big"]);
	});

	it("has four trophies for every game, each with its own id, and only finds that exist", () => {
		for (const g of PLAY_GAMES) expect(TROPHIES.filter((t) => t.game === g)).toHaveLength(4);
		expect(new Set(TROPHIES.map((t) => t.id)).size).toBe(TROPHIES.length);
		for (const t of TROPHIES) expect(t.key.startsWith(`${t.game}.`)).toBe(true);
		expect(TROPHIES.find((t) => t.id === "town-all")?.need).toBe(FINDS.length);
	});

	it("picks a favorite by time, once there's enough to say", () => {
		expect(favoriteGame({})).toBeNull();
		expect(favoriteGame({ "woods.time": 119 })).toBeNull();
		expect(favoriteGame({ "woods.time": 300, "jelly.time": 900 })).toBe("jelly");
	});
});
