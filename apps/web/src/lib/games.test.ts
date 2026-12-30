import { QUEST_BY_ID } from "@jade/core";
import { beforeEach, expect, it, vi } from "vitest";
import { gameAt, gameName, nextUp } from "./games.ts";
import { GAME_IDS, markPlayed } from "./wall.ts";

/** A plain in-memory store: some jsdom setups leave `localStorage` undefined. */
function memoryStorage(): Storage {
	const m = new Map<string, string>();
	return {
		get length() {
			return m.size;
		},
		clear: () => m.clear(),
		getItem: (k) => m.get(k) ?? null,
		key: (i) => [...m.keys()][i] ?? null,
		removeItem: (k) => void m.delete(k),
		setItem: (k, v) => void m.set(k, String(v)),
	};
}

beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));

it("suggests a game with a quest still to do, never the one just played", () => {
	const todo = [QUEST_BY_ID["gobble-play"]!, QUEST_BY_ID["studio-try"]!];
	expect(nextUp("k", "gobble", todo)).toEqual({ id: "roxy", quest: todo[1] });
	expect(nextUp("k", "jelly", todo)).toEqual({ id: "gobble", quest: todo[0] });
});

it("with no quests left, suggests the game played longest ago", () => {
	for (const id of GAME_IDS) markPlayed("k", id);
	expect(nextUp("k", "phoenix", [])).toEqual({ id: GAME_IDS[0] });
	expect(nextUp("k", GAME_IDS[0], [])).toEqual({ id: GAME_IDS[1] });
});

it("names Roxy’s games after the kid’s character", () => {
	expect(gameName("town", "Moon")).toBe("Moon’s Sky City");
	expect(gameName("jelly", "Moon")).toBe("Jelly Blocks");
});

it("knows which game a page is part of", () => {
	expect(gameAt("/play/k/games/jelly")).toBe("jelly");
	expect(gameAt("/play/k/games/roxy/home")).toBe("roxy");
	expect(gameAt("/play/k/games/roxy/town")).toBe("town");
	expect(gameAt("/play/k/games/roxy/place/park")).toBe("town");
	expect(gameAt("/play/k/games/")).toBeNull();
});
