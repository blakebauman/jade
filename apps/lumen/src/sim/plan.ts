import { at, type Built, type City, findAccess, footprint, inside, roadBeside, sectorOf } from "./city.ts";
import { CIVIC, type CivicId, DRONES, KIND, LAND_RANK, LOAN, landPrice, N, ROAD, SECTORS, SKYWAY_RANK, ZONE, type ZoneId } from "./data.ts";
import { refresh } from "./rules.ts";

/** Something the player asks for. The same plan is shown before it's done and then carried out. */
export type Ask =
	| { do: "road" | "skyway"; from: Spot; to: Spot }
	| { do: ZoneId | "clear"; from: Spot; to: Spot }
	| { do: "build"; type: CivicId; at: Spot; turn?: number }
	| { do: "land"; sector: number };
export type Spot = { x: number; y: number };
export type Plan = {
	ok: boolean;
	cost: number;
	/** Tiles that will change, and tiles that can't. */
	good: number[];
	bad: number[];
	/** Why not, in words for the player. Also set when only part of it will be done. */
	why: string;
};

const WHY = {
	water: "That’s water",
	land: "You don’t own that land yet",
	taken: "Something’s already there",
	money: "Not enough money",
	road: "It has to touch a road",
	nothing: "Nothing to clear here",
	fixed: "The highway stays",
	rank: "Not open yet",
	same: "Already done",
} as const;

const owned = (c: City, i: number) => c.land.includes(sectorOf(i));

/** Along the longer way first, then round the corner. */
export function elbow(a: Spot, b: Spot): number[] {
	const tiles: number[] = [];
	const [dx, dy] = [Math.sign(b.x - a.x), Math.sign(b.y - a.y)];
	let { x, y } = a;
	tiles.push(at(x, y));
	const wide = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
	const goX = () => {
		while (x !== b.x) {
			x += dx;
			tiles.push(at(x, y));
		}
	};
	const goY = () => {
		while (y !== b.y) {
			y += dy;
			tiles.push(at(x, y));
		}
	};
	if (wide) goX();
	goY();
	goX();
	return tiles;
}

export function box(a: Spot, b: Spot): number[] {
	const tiles: number[] = [];
	for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++)
		for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) tiles.push(at(x, y));
	return tiles;
}

export function plan(c: City, ask: Ask): Plan {
	const good: number[] = [];
	const bad: number[] = [];
	let cost = 0;
	let why: string = "";
	const no = (i: number, reason: keyof typeof WHY) => {
		bad.push(i);
		why ||= WHY[reason];
	};
	const done = (): Plan => {
		if (good.length && cost > c.money) return { ok: false, cost, good: [], bad: [...good, ...bad], why: WHY.money };
		return { ok: good.length > 0, cost, good, bad, why: why || (good.length ? "" : WHY.same) };
	};

	if (ask.do === "road" || ask.do === "skyway") {
		if (ask.do === "skyway" && c.rank < SKYWAY_RANK) return { ok: false, cost: 0, good, bad: elbow(ask.from, ask.to), why: WHY.rank };
		const tier = ask.do === "road" ? 1 : 2;
		const price = ask.do === "road" ? ROAD.street.cost : ROAD.skyway.cost;
		let stopped = false;
		for (const i of elbow(ask.from, ask.to)) {
			const k = c.kind[i]!;
			// A road stops at the first thing in its way, so it never jumps a gap.
			if (stopped) bad.push(i);
			else if (!c.ground[i]) no(i, "water");
			else if (!owned(c, i) && k !== KIND.road) no(i, "land");
			else if (k === KIND.road) {
				if (c.level[i]! < tier) {
					good.push(i);
					cost += price - ROAD.street.cost;
				}
			} else if (k === KIND.empty || (k <= KIND.works && !c.level[i])) {
				good.push(i);
				cost += price;
			} else no(i, "taken");
			stopped ||= bad.length > 0;
		}
		return done();
	}

	if (ask.do === "build") {
		const t = CIVIC[ask.type];
		if (c.rank < t.rank) why = WHY.rank;
		for (const [x, y] of footprint(ask.type, ask.at.x, ask.at.y)) {
			if (!inside(x, y)) {
				why ||= WHY.water;
				continue;
			}
			const i = at(x, y);
			const k = c.kind[i]!;
			if (!c.ground[i]) no(i, "water");
			else if (!owned(c, i)) no(i, "land");
			else if (k !== KIND.empty && !(k >= KIND.homes && k <= KIND.works && !c.level[i])) no(i, "taken");
			else good.push(i);
		}
		if (!why && roadBeside(c, ask.type, ask.at.x, ask.at.y) < 0) why = WHY.road;
		if (why) return { ok: false, cost: t.cost, good: [], bad: [...good, ...bad], why };
		cost = t.cost;
		return done();
	}

	if (ask.do === "land") {
		cost = landPrice(c.bought);
		const beside = c.land.some((s) => {
			const [dx, dy] = [(s % SECTORS) - (ask.sector % SECTORS), Math.floor(s / SECTORS) - Math.floor(ask.sector / SECTORS)];
			return Math.abs(dx) + Math.abs(dy) === 1;
		});
		why = c.rank < LAND_RANK ? WHY.rank : c.land.includes(ask.sector) ? WHY.same : beside ? "" : "Buy the land next to yours first";
		if (!why && cost > c.money) why = WHY.money;
		return { ok: !why, cost, good, bad, why };
	}

	const tiles = box(ask.from, ask.to);
	if (ask.do === "clear") {
		const seen = new Set<number>();
		for (const i of tiles) {
			const k = c.kind[i]!;
			if (k === KIND.spire || (k === KIND.road && c.fixed[i])) no(i, "fixed");
			else if (!c.ground[i]) continue;
			else if (!owned(c, i)) no(i, "land");
			else if (k === KIND.empty && !c.tree[i] && !c.rubble[i]) continue;
			else {
				good.push(i);
				const uid = k === KIND.civic ? c.ref[i]! : 0;
				if (uid && seen.has(uid)) continue;
				if (uid) {
					seen.add(uid);
					const b = c.built.find((x) => x.uid === uid)!;
					for (const [x, y] of footprint(b.type, b.x, b.y)) if (!tiles.includes(at(x, y))) good.push(at(x, y));
				}
				cost += k === KIND.empty ? 2 : 5;
			}
		}
		if (!good.length && !why) why = WHY.nothing;
		return done();
	}

	const zone = KIND[ask.do];
	for (const i of tiles) {
		const k = c.kind[i]!;
		if (!c.ground[i]) no(i, "water");
		else if (!owned(c, i)) no(i, "land");
		else if (k === zone) continue;
		// Roads run through a painted district without a fuss.
		else if (k === KIND.road) continue;
		else if (k === KIND.empty || (k <= KIND.works && !c.level[i])) {
			good.push(i);
			cost += ZONE[ask.do].cost;
		} else no(i, "taken");
	}
	return done();
}

const KEPT = ["kind", "level", "fill", "growth", "tree", "rubble", "fire", "help"] as const;
type Before = { i: number; ref: number } & Record<(typeof KEPT)[number], number>;
/** One thing done, with what was there before it. */
export type Done = { label: Ask["do"]; paid: number; before: Before[]; added: number[]; removed: Built[]; sector: number };

export function perform(c: City, ask: Ask): { plan: Plan; done: Done | null } {
	const p = c.over ? { ok: false, cost: 0, good: [], bad: [], why: "" } : plan(c, ask);
	if (!p.ok) return { plan: p, done: null };
	const done: Done = { label: ask.do, paid: p.cost, before: [], added: [], removed: [], sector: -1 };
	for (const i of p.good)
		done.before.push({
			i,
			ref: c.ref[i]!,
			...(Object.fromEntries(KEPT.map((g) => [g, c[g][i]!])) as Record<(typeof KEPT)[number], number>),
		});
	c.money -= p.cost;
	const wipe = (i: number) => {
		for (const g of KEPT) c[g][i] = 0;
		c.growth[i] = 100;
		c.ref[i] = 0;
	};
	if (ask.do === "land") {
		c.land.push(ask.sector);
		c.bought++;
		done.sector = ask.sector;
	} else if (ask.do === "build") {
		const b: Built = { uid: c.nextUid++, type: ask.type, x: ask.at.x, y: ask.at.y, turn: ask.turn ?? 0 };
		c.built.push(b);
		done.added.push(b.uid);
		for (const i of p.good) {
			wipe(i);
			c.kind[i] = KIND.civic;
			c.ref[i] = b.uid;
		}
	} else
		for (const i of p.good) {
			const uid = c.ref[i]!;
			const was = uid ? c.built.findIndex((b) => b.uid === uid) : -1;
			if (was >= 0) done.removed.push(...c.built.splice(was, 1));
			wipe(i);
			if (ask.do === "road" || ask.do === "skyway") {
				c.kind[i] = KIND.road;
				c.level[i] = ask.do === "road" ? 1 : 2;
			} else if (ask.do !== "clear") c.kind[i] = KIND[ask.do];
		}
	changed(c);
	return { plan: p, done };
}

/** Puts back what was there and gives the money back. */
export function undo(c: City, d: Done) {
	for (const uid of d.added) {
		const at = c.built.findIndex((b) => b.uid === uid);
		if (at >= 0) c.built.splice(at, 1);
	}
	c.built.push(...d.removed);
	if (d.sector >= 0) {
		c.land.splice(c.land.indexOf(d.sector), 1);
		c.bought--;
	}
	for (const b of d.before) {
		for (const g of KEPT) c[g][b.i] = b[g];
		c.ref[b.i] = b.ref;
	}
	c.money += d.paid;
	changed(c);
}

function changed(c: City) {
	c.version++;
	findAccess(c);
	refresh(c);
}

/** Sends drones to a fire. */
export function sendDrones(c: City, i: number): boolean {
	if (c.over || !c.fire[i] || c.help[i] || c.money < DRONES.cost) return false;
	c.money -= DRONES.cost;
	c.help[i] = 1;
	return true;
}

export function borrow(c: City): boolean {
	if (c.over || c.loanUsed) return false;
	c.loanUsed = true;
	c.loan = LOAN.days;
	c.money += LOAN.gives;
	return true;
}

/** Every tile of the building on `i`, or just `i`. */
export function whole(c: City, i: number): number[] {
	const b = c.ref[i] ? c.built.find((x) => x.uid === c.ref[i]) : undefined;
	return b ? footprint(b.type, b.x, b.y).map(([x, y]) => at(x, y)) : [i];
}
export const spot = (i: number): Spot => ({ x: i % N, y: Math.floor(i / N) });
