import { beforeEach, describe, expect, it, vi } from "vitest";
import { GAME_IDS, LEARN_IDS, markPlayed, nextTile, tileOrder, WALL_COLUMNS, wallLayout } from "./wall.ts";

describe("wallLayout", () => {
	for (const [screen, columns] of Object.entries(WALL_COLUMNS)) {
		for (let count = 5; count <= 14; count++) {
			it(`${screen}: ${count} games fill whole rows, with nothing overlapping`, () => {
				const { columns: cols, places } = wallLayout(count, columns);
				expect(places).toHaveLength(count);
				const cells = new Set<string>();
				for (const p of places)
					for (let r = p.row; r < p.row + p.span; r++)
						for (let c = p.col; c < p.col + p.span; c++) {
							expect(c).toBeLessThanOrEqual(cols);
							expect(cells.has(`${r},${c}`)).toBe(false);
							cells.add(`${r},${c}`);
						}
				const rows = Math.max(...places.map((p) => p.row + p.span - 1));
				expect(cells.size).toBe(rows * cols);
			});
		}
	}

	it("gives seven games one double on a laptop and a phone, and it's the first", () => {
		for (const columns of [WALL_COLUMNS.wide, WALL_COLUMNS.narrow])
			expect(wallLayout(7, columns).places.map((p) => p.span)).toEqual([2, 1, 1, 1, 1, 1, 1]);
	});

	it("keeps five columns as games are added, so Learn stays lined up under them", () => {
		for (let count = 7; count <= 14; count++)
			for (const columns of [WALL_COLUMNS.wide, WALL_COLUMNS.mid]) expect(wallLayout(count, columns).columns).toBe(5);
	});

	it("still places every game when no whole number of rows works", () => {
		expect(wallLayout(1, [5]).places).toHaveLength(1);
		expect(wallLayout(0, [5]).places).toEqual([]);
	});
});

describe("tileOrder", () => {
	beforeEach(() => {
		const kept = new Map<string, string>();
		vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
	});

	it("starts a new kid on the built-in order", () => {
		expect(tileOrder("k")).toEqual([...GAME_IDS, ...LEARN_IDS]);
	});

	it("puts what was played last first, per kid", () => {
		markPlayed("k", "woods");
		markPlayed("k", "jelly");
		expect(tileOrder("k").slice(0, 2)).toEqual(["jelly", "woods"]);
		expect(tileOrder("other")[0]).toBe(GAME_IDS[0]);
	});

	it("shows a game added since the order was saved first, and drops ids it doesn't know", () => {
		localStorage.setItem("jade.shelf.k", JSON.stringify(["roxy", "gone", "town", "gobble", "jelly", "woods", "spelling", "math", "code"]));
		expect(tileOrder("k").slice(0, 9)).toEqual(["squishy", "havoc", "phoenix", "ridge", "bloom", "pulse", "lumen", "piano", "roxy"]);
	});

	it("survives a broken saved order", () => {
		localStorage.setItem("jade.shelf.k", "{nope");
		expect(tileOrder("k")).toHaveLength(GAME_IDS.length + LEARN_IDS.length);
	});
});

describe("nextTile", () => {
	// One double, four small beside it, one below on the left.
	const box = (left: number, top: number, size = 10) => ({ left, top, right: left + size, bottom: top + size });
	const tiles = [box(0, 0, 20), box(20, 0), box(30, 0), box(20, 10), box(30, 10), box(0, 20)];

	it("moves along a row and stops at its end", () => {
		expect(nextTile(tiles, 1, "ArrowRight")).toBe(2);
		expect(nextTile(tiles, 2, "ArrowRight")).toBe(2);
		expect(nextTile(tiles, 1, "ArrowLeft")).toBe(0);
	});

	it("moves between rows", () => {
		expect(nextTile(tiles, 1, "ArrowDown")).toBe(3);
		expect(nextTile(tiles, 4, "ArrowUp")).toBe(2);
		expect(nextTile(tiles, 0, "ArrowDown")).toBe(5);
		expect(nextTile(tiles, 5, "ArrowUp")).toBe(0);
	});

	it("reaches a row that has nothing straight below", () => {
		expect(nextTile(tiles, 4, "ArrowDown")).toBe(5);
	});

	it("goes to either end", () => {
		expect(nextTile(tiles, 3, "Home")).toBe(0);
		expect(nextTile(tiles, 3, "End")).toBe(5);
	});
});
