/** The kid's home: which tiles there are, the order they come in, and how the wall of games is laid out. */

export const GAME_IDS = [
	"squishy",
	"havoc",
	"roxy",
	"gobble",
	"jelly",
	"town",
	"woods",
	"phoenix",
	"ridge",
	"bloom",
	"pulse",
	"lumen",
	"piano",
] as const;
export const LEARN_IDS = ["spelling", "math", "code"] as const;
export type GameId = (typeof GAME_IDS)[number];
export type LearnId = (typeof LEARN_IDS)[number];
export type TileId = GameId | LearnId;

const ALL: readonly TileId[] = [...GAME_IDS, ...LEARN_IDS];
export const isGame = (id: TileId): id is GameId => (GAME_IDS as readonly string[]).includes(id);

const orderKey = (childId: string) => `jade.shelf.${childId}`;

/**
 * What the kid played last comes first. A tile added since the order was saved goes before everything, so something new
 * is seen; playing anything saves the whole order, and it settles in from there.
 */
export function tileOrder(childId: string): TileId[] {
	try {
		const saved = JSON.parse(localStorage.getItem(orderKey(childId)) ?? "[]") as string[];
		const known = new Set(saved.filter((id): id is TileId => (ALL as readonly string[]).includes(id)));
		if (known.size === 0) return [...ALL];
		return [...ALL.filter((id) => !known.has(id)), ...known];
	} catch {
		return [...ALL];
	}
}

export function markPlayed(childId: string, id: TileId) {
	try {
		localStorage.setItem(orderKey(childId), JSON.stringify([id, ...tileOrder(childId).filter((t) => t !== id)]));
	} catch {}
}

/** Column counts each kind of screen can take, the best first: a laptop or tablet on its side, an upright tablet, a phone. */
export const WALL_COLUMNS = { wide: [5, 4, 6, 7], mid: [5, 4, 3], narrow: [2] } as const;

export type Place = { col: number; row: number; span: 1 | 2 };
export type Wall = { columns: number; places: Place[] };

const MAX_DOUBLES = 4;

/** Drops each tile into the first gap it fits, `doubles` of them twice the size. Null if the last row isn't whole. */
function pack(count: number, columns: number, doubles: number): Place[] | null {
	const taken = new Set<number>();
	const places: Place[] = [];
	let rows = 0;
	for (let i = 0; i < count; i++) {
		const span = i < doubles ? 2 : 1;
		for (let at = 0; ; at++) {
			const col = at % columns;
			const row = Math.floor(at / columns);
			if (col + span > columns) continue;
			const cells = Array.from({ length: span * span }, (_, n) => (row + Math.floor(n / span)) * columns + col + (n % span));
			if (cells.some((c) => taken.has(c))) continue;
			for (const c of cells) taken.add(c);
			rows = Math.max(rows, row + span);
			places.push({ col: col + 1, row: row + 1, span });
			break;
		}
	}
	return taken.size === rows * columns ? places : null;
}

/**
 * Lays `count` games out so every row is whole: the first few (what was played last) take a double tile, as few as it
 * takes. With no way to do that, all are the same size.
 */
export function wallLayout(count: number, columns: readonly number[]): Wall {
	for (const c of columns)
		for (const doubles of [1, 2, 3, 4, 0].filter((d) => d <= Math.min(count, MAX_DOUBLES))) {
			const places = c < 2 && doubles ? null : pack(count, c, doubles);
			if (places) return { columns: c, places };
		}
	const c = columns[0] ?? 1;
	return { columns: c, places: Array.from({ length: count }, (_, i) => ({ col: (i % c) + 1, row: Math.floor(i / c) + 1, span: 1 })) };
}

type Box = { left: number; top: number; right: number; bottom: number };

/** Where an arrow key goes from tile `from`: the nearest tile that way, or the same one at an edge. */
export function nextTile(tiles: readonly Box[], from: number, key: string): number {
	if (key === "Home") return 0;
	if (key === "End") return tiles.length - 1;
	const a = tiles[from];
	if (!a) return from;
	const across = key === "ArrowLeft" || key === "ArrowRight";
	const forward = key === "ArrowRight" || key === "ArrowDown";
	const span = (b: Box) => (across ? ([b.left, b.right, b.top, b.bottom] as const) : ([b.top, b.bottom, b.left, b.right] as const));
	const [aStart, aEnd, aLow, aHigh] = span(a);
	let best = from;
	let score = Number.POSITIVE_INFINITY;
	tiles.forEach((b, i) => {
		const [start, end, low, high] = span(b);
		const gap = forward ? start - aEnd : aStart - end;
		// Tiles grow a touch when lit, so neighbours can overlap by a hair.
		if (i === from || gap < -2) return;
		const aside = Math.max(0, low - aHigh + 1, aLow - high + 1);
		// Sideways, only along the same row: the end of a row is the end.
		if (across && aside > 0) return;
		const s = gap * 4 + aside + Math.abs(low - aLow) * 0.01;
		if (s < score) [best, score] = [i, s];
	});
	return best;
}
