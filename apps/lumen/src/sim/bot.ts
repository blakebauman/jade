import { type City, newCity, sectorOf } from "./city.ts";
import { CIVIC, type CivicId, KIND, LAND_RANK, N, SIZE, ZONES } from "./data.ts";
import { type Ask, perform, plan, sendDrones, spot } from "./plan.ts";
import { run } from "./rules.ts";

/**
 * A plain, sensible player, for tests and for making a big city to look at. It lays blocks of streets out from the
 * highway, zones what's in demand, adds power before it runs short and puts services where they're missing.
 */
const ROAD_EVERY = 5;

function blocks(c: City) {
	// Streets every 5 tiles across and 8 down, on the highway's grid. Nearest the gate first.
	const list: { x: number; y: number; d: number }[] = [];
	for (let y = 2; y < 60; y += ROAD_EVERY)
		for (let x = 1; x < 60; x += ROAD_EVERY) {
			const d = Math.hypot(x + 2 - 31, y + 2 - 28);
			const tiles = [at4(x, y), at4(x + 5, y), at4(x, y + 5), at4(x + 5, y + 5)];
			if (tiles.every((i) => i >= 0 && c.ground[i] && c.land.includes(sectorOf(i)))) list.push({ x, y, d });
		}
	return list.sort((a, b) => a.d - b.d);
}
const at4 = (x: number, y: number) => (x < N && y < N ? y * N + x : -1);

export type Bot = { done: Set<string>; spend: number };
export const newBot = (): Bot => ({ done: new Set(), spend: 0.55 });

const go = (c: City, ask: Ask) => !!perform(c, ask).done;

/** Finds a free spot for a building near where it's wanted. */
function place(c: City, type: CivicId, want: (i: number) => number): boolean {
	let best: { i: number; score: number } | null = null;
	for (let i = 0; i < SIZE; i++) {
		if (!c.ground[i] || (c.kind[i] !== KIND.empty && c.level[i])) continue;
		const score = want(i);
		if (score > 0 && (!best || score > best.score) && plan(c, { do: "build", type, at: spot(i) }).ok) best = { i, score };
	}
	return !!best && go(c, { do: "build", type, at: spot(best.i) });
}

/** One look at the city: does the most pressing thing it can pay for. */
export function think(c: City, bot: Bot) {
	for (let i = 0; i < SIZE; i++) if (c.fire[i] && !c.help[i] && c.safety[i]! < 40) sendDrones(c, i);
	const t = c.totals;
	const spare = c.money - 600;
	const can = (id: CivicId) => c.rank >= CIVIC[id].rank && spare > CIVIC[id].cost && c.ledger.net > CIVIC[id].upkeep * 0.7;
	if (t.used > t.made * 0.85 - 12 && c.built.length + c.kind.filter((k) => k === KIND.homes).length > 0) {
		const type = (["fusion", "solar", "bio", "wind"] as const).find((id) => (id === "wind" ? c.money > 520 : can(id)));
		if (type) {
			const far = type === "bio" ? (i: number) => 200 - c.value[i]! : () => 1;
			if (place(c, type, far)) return;
		}
	}
	const gap = (id: CivicId, grid: Uint8Array) => {
		const reach = CIVIC[id].reach;
		return place(c, id, (i) => {
			let n = 0;
			const s = spot(i);
			for (let y = Math.max(0, s.y - reach); y < Math.min(N, s.y + reach); y += 2)
				for (let x = Math.max(0, s.x - reach); x < Math.min(N, s.x + reach); x += 2) {
					const o = y * N + x;
					if (c.level[o] && c.kind[o] !== KIND.road && grid[o]! < 40) n++;
				}
			return n - 6;
		});
	};
	for (const [id, grid] of [
		["hub", c.safety],
		["school", c.school],
		["clinic", c.clinic],
		["station", c.transit],
		["grove", c.park],
	] as const)
		if (can(id) && gap(id, grid)) return;
	if (c.rank >= 2 && spare > 1000)
		for (let i = 0; i < SIZE; i++)
			if (c.kind[i] === KIND.road && c.level[i] === 1 && c.traffic[i]! > 90) go(c, { do: "skyway", from: spot(i), to: spot(i) });
	const wants = ZONES.filter((z) => c.demand[z] > 0.12).sort((a, b) => c.demand[b] - c.demand[a]);
	const empty = { homes: 0, shops: 0, works: 0 };
	for (let i = 0; i < SIZE; i++) for (const z of ZONES) if (c.kind[i] === KIND[z] && !c.level[i]) empty[z]++;
	for (const z of wants) {
		if (empty[z] > 10) continue;
		const list = blocks(c).filter((b) => !bot.done.has(`${b.x},${b.y}`));
		// Works go upwind, away from the water.
		const b = z === "works" ? list.sort((p, q) => p.d + (p.y > 24 ? 12 : 0) - q.d - (q.y > 24 ? 12 : 0))[0] : list[0];
		if (!b) {
			if (c.rank >= LAND_RANK) for (let s = 0; s < 16; s++) if (c.money > 4000 && go(c, { do: "land", sector: s })) return;
			continue;
		}
		if (c.money < 700) return;
		const [p, q] = [
			{ x: b.x, y: b.y },
			{ x: b.x + 5, y: b.y + 5 },
		];
		go(c, { do: "road", from: p, to: q });
		go(c, { do: "road", from: q, to: { x: b.x, y: b.y + 5 } });
		go(c, { do: "road", from: p, to: { x: b.x, y: b.y + 5 } });
		go(c, { do: "road", from: { x: b.x + 5, y: b.y }, to: q });
		if (z !== "works") go(c, { do: "build", type: "park", at: { x: b.x + 1, y: b.y + 1 } });
		go(c, { do: z, from: { x: b.x + 1, y: b.y + 1 }, to: { x: b.x + 4, y: b.y + 4 } });
		bot.done.add(`${b.x},${b.y}`);
		return;
	}
}

/** Plays a city for some days. */
export function town(seed: number, days: number, each?: (c: City) => void): City {
	const c = newCity(seed);
	const bot = newBot();
	for (let d = 0; d < days && !c.over; d++) {
		if (d % 2 === 0) think(c, bot);
		run(c, 1);
		each?.(c);
	}
	return c;
}
