import { at, type City, day, findAccess, inside, planStorm, roll, SPIRE, stormy } from "./city.ts";
import {
	CARE,
	CIVIC,
	CLIMB,
	DAY,
	DEBT_DAYS,
	EARNS,
	KIND,
	LOAN,
	MAX_LEVEL,
	N,
	RANKS,
	ROAD,
	SIZE,
	SMOKE,
	STORM_RANK,
	VALUE_FOR,
	ZONE,
	ZONES,
	type ZoneId,
} from "./data.ts";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const SIDES = [
	[0, 1],
	[1, 0],
	[0, -1],
	[-1, 0],
] as const;

/** The four neighbours of a tile, or -1 off the map. */
const next = new Int32Array(SIZE * 4);
for (let i = 0; i < SIZE; i++)
	SIDES.forEach(([dx, dy], s) => {
		const [x, y] = [(i % N) + dx, Math.floor(i / N) + dy];
		next[i * 4 + s] = inside(x, y) ? at(x, y) : -1;
	});

const zoneOf = (k: number): ZoneId | null => (k === KIND.homes ? "homes" : k === KIND.shops ? "shops" : k === KIND.works ? "works" : null);

/** Who's in a building: people in homes, jobs in shops and works. */
export function holds(c: City, i: number) {
	const z = zoneOf(c.kind[i]!);
	return z ? (ZONE[z].holds[c.level[i]!]! * c.fill[i]!) / 255 : 0;
}

const queue = new Int32Array(SIZE);
/** Steps along roads from the nearest start, or -1. Returns how many roads were reached; `queue` holds them nearest first. */
function spread(c: City, dist: Int32Array, starts: Iterable<number>) {
	dist.fill(-1);
	let [head, tail] = [0, 0];
	for (const r of starts)
		if (r >= 0 && dist[r]! < 0) {
			dist[r] = 0;
			queue[tail++] = r;
		}
	while (head < tail) {
		const r = queue[head++]!;
		for (let s = 0; s < 4; s++) {
			const o = next[r * 4 + s]!;
			if (o >= 0 && dist[o]! < 0 && c.kind[o] === KIND.road) {
				dist[o] = dist[r]! + 1;
				queue[tail++] = o;
			}
		}
	}
	return tail;
}

const far = new Int32Array(SIZE);
const net = new Int32Array(SIZE);

/** What a power plant gives right now. A storm takes some, until the spire is lit. */
export function output(c: City, type: keyof typeof CIVIC) {
	const t = CIVIC[type];
	if (t.power <= 0) return 0;
	return Math.round(t.power * (stormy(c) && c.rank < RANKS.length - 1 ? (t.storm ?? 1) : 1));
}

/**
 * Roads carry everything. This finds what the highway reaches, shares power out along the roads (nearest the plants
 * first, so the far end of town goes dark when there isn't enough), and says what each service reaches.
 */
export function refresh(c: City) {
	const reached = spread(c, far, [at(31, 0)]);
	c.linked.fill(0);
	for (let k = 0; k < reached; k++) c.linked[queue[k]!] = 1;
	for (let i = 0; i < SIZE; i++) if (c.kind[i] !== KIND.road && c.access[i]! >= 0) c.linked[i] = c.linked[c.access[i]!]!;

	// Each separate road network has its own power.
	const plants = c.built.filter((b) => CIVIC[b.type].power > 0);
	const id = new Int32Array(SIZE).fill(-1);
	const left: number[] = [];
	for (let i = 0; i < SIZE; i++) {
		if (c.kind[i] !== KIND.road || id[i]! >= 0) continue;
		const n = left.push(0) - 1;
		let [head, tail] = [0, 0];
		id[i] = n;
		net[tail++] = i;
		while (head < tail) {
			const r = net[head++]!;
			for (let s = 0; s < 4; s++) {
				const o = next[r * 4 + s]!;
				if (o >= 0 && id[o]! < 0 && c.kind[o] === KIND.road) {
					id[o] = n;
					net[tail++] = o;
				}
			}
		}
	}
	let made = 0;
	for (const b of plants) {
		const road = c.access[at(b.x, b.y)]!;
		if (road < 0) continue;
		const p = output(c, b.type);
		left[id[road]!]! += p;
		made += p;
	}
	c.power.fill(0);
	// Tiles waiting on each road, nearest a plant served first.
	const waiting = new Map<number, number[]>();
	let used = 0;
	for (let i = 0; i < SIZE; i++) {
		const road = c.access[i]!;
		if (road < 0) continue;
		const list = waiting.get(road);
		if (list) list.push(i);
		else waiting.set(road, [i]);
	}
	const count = spread(
		c,
		far,
		plants.map((b) => c.access[at(b.x, b.y)]!),
	);
	const done = new Set<number>();
	let dark = 0;
	const need = (i: number) => {
		const z = zoneOf(c.kind[i]!);
		if (z) return ZONE[z].power[c.level[i]!]!;
		const uid = c.ref[i]!;
		if (!uid || done.has(uid)) return 0;
		done.add(uid);
		return Math.max(0, -CIVIC[c.built.find((b) => b.uid === uid)!.type].power);
	};
	const lit = new Set<number>();
	const serve = (turn: 0 | 1) => {
		for (let k = 0; k < count; k++) {
			const road = queue[k]!;
			if (!turn) c.power[road] = 1;
			for (const i of waiting.get(road) ?? []) {
				// Services come first, so a school doesn't shut because a tower went up.
				if ((c.kind[i] === KIND.civic) !== (turn === 0)) continue;
				const uid = c.ref[i]!;
				if (uid && done.has(uid)) continue;
				const n = need(i);
				used += n;
				const net = id[road]!;
				if (left[net]! >= n) {
					left[net]! -= n;
					c.power[i] = 1;
					if (uid) lit.add(uid);
				} else dark++;
			}
		}
	};
	serve(0);
	serve(1);
	for (let i = 0; i < SIZE; i++) {
		if (c.ref[i]) c.power[i] = lit.has(c.ref[i]!) ? 1 : 0;
		else if (c.access[i]! >= 0 && far[c.access[i]!]! < 0) {
			used += need(i);
			if (c.level[i]) dark++;
		}
	}
	c.totals.made = made;
	c.totals.used = used;
	c.totals.dark = dark;

	c.park.fill(0);
	c.safety.fill(0);
	c.school.fill(0);
	c.clinic.fill(0);
	c.transit.fill(0);
	for (const b of c.built) {
		const t = CIVIC[b.type];
		const grid =
			b.type === "park" || b.type === "grove"
				? c.park
				: b.type === "hub"
					? c.safety
					: b.type === "school"
						? c.school
						: b.type === "clinic"
							? c.clinic
							: b.type === "station"
								? c.transit
								: null;
		if (!grid || !working(c, b)) continue;
		const mid = (t.size - 1) / 2;
		const strong = b.type === "park" ? 55 : 100;
		for (let y = b.y - t.reach; y <= b.y + t.reach + 1; y++)
			for (let x = b.x - t.reach; x <= b.x + t.reach + 1; x++) {
				if (!inside(x, y)) continue;
				const d = Math.hypot(x - b.x - mid, y - b.y - mid) / (t.reach + 0.5);
				// Full strength for most of the way, then it falls off.
				if (d <= 1) grid[at(x, y)] = Math.min(100, Math.max(grid[at(x, y)]!, 0) + (b.type === "park" ? strong * (1 - d * 0.6) : 0)) || 0;
				if (d <= 1 && b.type !== "park") grid[at(x, y)] = Math.max(grid[at(x, y)]!, Math.round(strong * Math.min(1, 1.5 - d)));
			}
	}
}

/** Whether a building does its job: parks always do, the rest need power and a road to the highway. */
export function working(c: City, b: { type: keyof typeof CIVIC; x: number; y: number }) {
	const i = at(b.x, b.y);
	return CIVIC[b.type].power >= 0 ? true : !!c.power[i] && !!c.linked[i];
}

const flow = new Float32Array(SIZE);
const dist = new Int32Array(SIZE);

/** People go to the nearest work and goods go out by the highway, down the shortest roads. Busy roads fill up. */
function traffic(c: City) {
	flow.fill(0);
	const jobs: number[] = [];
	for (let i = 0; i < SIZE; i++)
		if ((c.kind[i] === KIND.shops || c.kind[i] === KIND.works) && c.fill[i] && c.access[i]! >= 0) jobs.push(c.access[i]!);
	const run = (starts: number[], load: (i: number) => number) => {
		const n = spread(c, dist, starts);
		const f = new Float32Array(SIZE);
		for (let i = 0; i < SIZE; i++) {
			const road = c.access[i]!;
			if (road >= 0 && dist[road]! >= 0) f[road]! += load(i) * (1 - (0.65 * c.transit[i]!) / 100);
		}
		// From the far end in, each road passes what it carries to a road one step nearer.
		for (let k = n - 1; k >= 0; k--) {
			const r = queue[k]!;
			flow[r]! += f[r]!;
			if (!dist[r]) continue;
			let ways = 0;
			for (let s = 0; s < 4; s++) {
				const o = next[r * 4 + s]!;
				if (o >= 0 && c.kind[o] === KIND.road && dist[o] === dist[r]! - 1) ways++;
			}
			for (let s = 0; s < 4; s++) {
				const o = next[r * 4 + s]!;
				if (o >= 0 && c.kind[o] === KIND.road && dist[o] === dist[r]! - 1) f[o]! += f[r]! / ways;
			}
		}
	};
	run(jobs, (i) => (c.kind[i] === KIND.homes ? holds(c, i) * 0.08 : 0));
	run([at(31, 0)], (i) =>
		c.kind[i] === KIND.homes
			? holds(c, i) * 0.02
			: c.kind[i] === KIND.works
				? holds(c, i) * 0.06
				: c.kind[i] === KIND.shops
					? holds(c, i) * 0.03
					: 0,
	);
	for (let i = 0; i < SIZE; i++) {
		if (c.kind[i] !== KIND.road) {
			c.traffic[i] = 0;
			continue;
		}
		const want = clamp((flow[i]! / (c.level[i] === 2 ? ROAD.skyway.carries : ROAD.street.carries)) * 100, 0, 200);
		c.traffic[i] = toward(c.traffic[i]!, want, 0.4);
	}
}

/** Part of the way from a to b, always at least one. */
function toward(a: number, b: number, share: number) {
	const d = b - a;
	if (Math.abs(d) <= 1) return Math.round(b);
	return Math.round(a + Math.sign(d) * Math.max(1, Math.abs(d) * share));
}

const air = new Float32Array(SIZE);
const hold = new Float32Array(SIZE);
function smoke(c: City) {
	air.fill(0);
	for (let i = 0; i < SIZE; i++) {
		if (c.kind[i] === KIND.works) air[i] = (SMOKE[c.level[i]!]! * c.fill[i]!) / 255;
		else if (c.kind[i] === KIND.road) air[i] = c.traffic[i]! * 0.1;
		if (c.fire[i]) air[i]! += 40;
		if (c.tree[i]) air[i]! -= 2;
	}
	for (const b of c.built) if (CIVIC[b.type].smoke) air[at(b.x, b.y)]! += CIVIC[b.type].smoke;
	// Two soft passes each way carry it a few tiles.
	const blur = (from: Float32Array, to: Float32Array, dx: number, dy: number) => {
		for (let y = 0; y < N; y++)
			for (let x = 0; x < N; x++) {
				let sum = 0;
				for (let k = -2; k <= 2; k++) if (inside(x + k * dx, y + k * dy)) sum += from[at(x + k * dx, y + k * dy)]!;
				to[at(x, y)] = sum / 5;
			}
	};
	blur(air, hold, 1, 0);
	blur(hold, air, 0, 1);
	blur(air, hold, 1, 0);
	blur(hold, air, 0, 1);
	for (let i = 0; i < SIZE; i++) c.smoke[i] = toward(c.smoke[i]!, clamp(air[i]! * 2.6, 0, 100), 0.25);
}

function worth(c: City) {
	for (let i = 0; i < SIZE; i++) {
		if (!c.ground[i]) continue;
		const [x, y] = [i % N, Math.floor(i / N)];
		const road = c.access[i]!;
		const jam = road >= 0 ? Math.max(0, c.traffic[road]! - 70) : 0;
		const spire = Math.max(0, 1 - Math.hypot(x - SPIRE.x - 1.5, y - SPIRE.y - 1.5) / 16) * (10 + c.rank * 5);
		const v =
			20 +
			Math.max(0, 6 - c.shore[i]!) * 3.5 +
			spire +
			c.park[i]! * 0.2 +
			c.school[i]! * 0.12 +
			c.clinic[i]! * 0.12 +
			c.safety[i]! * 0.08 +
			c.transit[i]! * 0.09 +
			c.rank * 2 -
			c.smoke[i]! * 0.55 -
			jam * 0.18;
		c.value[i] = toward(c.value[i]!, clamp(v, 0, 100), 0.25);
	}
}

function mood(c: City) {
	const t = c.totals;
	const work = t.people * 0.5;
	const jobless = work > 20 ? clamp(1 - (t.shopJobs + t.workJobs) / work, 0, 1) : 0;
	const noShops = t.people > 40 ? clamp(1 - t.shopJobs / (t.people * 0.15), 0, 1) : 0;
	for (let i = 0; i < SIZE; i++) {
		if (c.kind[i] !== KIND.homes) continue;
		const road = c.access[i]!;
		const jam = road >= 0 ? Math.max(0, c.traffic[road]! - 70) / 130 : 0;
		const h =
			62 +
			(c.value[i]! - 34) * 0.3 +
			c.park[i]! * 0.1 +
			c.school[i]! * 0.08 +
			c.clinic[i]! * 0.1 +
			c.safety[i]! * 0.06 -
			c.smoke[i]! * 0.5 -
			jam * 26 -
			(c.tax.homes - 9) * 2.4 -
			jobless * 26 -
			noShops * 12 -
			// A bigger place expects more.
			c.rank * 3.5 -
			(c.power[i] ? 0 : 34) -
			(c.fire[i] ? 40 : 0);
		c.happy[i] = toward(c.happy[i]!, clamp(h, 0, 100), 0.3);
	}
}

function count(c: City) {
	const t = c.totals;
	let [people, shop, work, mood] = [0, 0, 0, 0];
	for (let i = 0; i < SIZE; i++) {
		const n = holds(c, i);
		if (!n) continue;
		if (c.kind[i] === KIND.homes) {
			people += n;
			mood += n * c.happy[i]!;
		} else if (c.kind[i] === KIND.shops) shop += n;
		else work += n;
	}
	t.people = Math.round(people);
	t.shopJobs = Math.round(shop);
	t.workJobs = Math.round(work);
	t.happy = people > 0 ? Math.round(mood / people) : 65;
	const jobs = shop + work;
	const like = clamp((t.happy - 30) / 30, 0, 1.2);
	const homes = (jobs * 1.12 + 36 - people * 0.5) / Math.max(36, people * 0.18);
	const shops = (people * 0.21 + 4 - shop) / Math.max(12, people * 0.07) - (c.tax.shops - 9) * 0.07;
	const works = (people * 0.33 + 16 - work) / Math.max(18, people * 0.1) - (c.tax.works - 9) * 0.07;
	c.demand.homes = clamp((homes > 0 ? homes * like : homes) - (c.tax.homes - 9) * 0.05, -1, 1);
	c.demand.shops = clamp(shops, -1, 1);
	c.demand.works = clamp(works, -1, 1);
}

/** A tile's own reasons to do well, about -1 to 1. */
function quality(c: City, i: number, z: ZoneId) {
	const road = c.access[i]!;
	const jam = road >= 0 ? Math.max(0, c.traffic[road]! - 80) / 120 : 0;
	if (z === "homes") return clamp((c.happy[i]! - 46) / 24, -1, 1);
	if (z === "shops") return clamp((c.value[i]! * 0.5 + c.totals.happy * 0.5 - 26) / 24 - jam * 0.4 - c.smoke[i]! / 160, -1, 1);
	return clamp(0.7 - jam * 0.9, -1, 1);
}

/** The highest a building can go where it is, and what it's waiting for. */
export function ceiling(c: City, i: number, z: ZoneId): { level: number; wants: string } {
	const l = c.level[i]! + 1;
	if (l > MAX_LEVEL) return { level: MAX_LEVEL, wants: "" };
	const stop = (wants: string) => ({ level: l - 1, wants });
	if (l === 5 && c.rank < 4) return stop("a bigger city");
	if (z !== "works" && c.value[i]! < VALUE_FOR[l]!) return stop("nicer land: parks, clean air, water or services");
	if (z === "homes") {
		if (l >= 3 && c.school[i]! < 40) return stop("a Learning campus nearby");
		if (l >= 4 && c.clinic[i]! < 40) return stop("a Healing centre nearby");
		if (l === 5 && c.transit[i]! < 30) return stop("a Maglev station nearby");
	} else if (l >= 3 && c.safety[i]! < 40) return stop("a Drone hub nearby");
	if (z === "shops" && l >= 4 && c.transit[i]! < 30) return stop("a Maglev station nearby");
	if (z === "works" && l >= 4 && c.school[i]! < 30) return stop("a Learning campus nearby");
	return { level: MAX_LEVEL, wants: "" };
}

function grow(c: City, i: number) {
	const z = zoneOf(c.kind[i]!);
	if (!z || c.fire[i]) return;
	const level = c.level[i]!;
	const served = c.access[i]! >= 0 && c.linked[i] && (c.power[i] || (!level && c.power[c.access[i]!]));
	const demand = c.demand[z];
	if (!served) {
		if (!level) return;
		c.fill[i] = Math.max(0, c.fill[i]! - 14);
		c.growth[i] = Math.max(0, c.growth[i]! - 6);
		if (!c.growth[i]) drop(c, i);
		return;
	}
	const q = quality(c, i, z);
	if (!level) {
		if (demand > 0.02 && roll(c) < 0.12 + demand * 0.4) {
			c.level[i] = 1;
			c.fill[i] = 60;
			c.growth[i] = 100;
			c.tree[i] = 0;
			c.rubble[i] = 0;
			c.version++;
			c.events.push({ t: "spawn", i });
		}
		return;
	}
	const want = clamp(0.62 + q * 0.35 + demand * 0.4, 0, 1) * 255;
	c.fill[i] = toward(c.fill[i]!, want, 0.18);
	let push = demand * 7 + q * 5;
	if (push > 0 && c.fill[i]! < 170) push = 0;
	if (push < 0 && (demand > -0.12 || q > 0) && q > -0.25) push = 0;
	c.growth[i] = clamp(c.growth[i]! + (push > 0 ? Math.floor(push * CLIMB[level]! + roll(c)) : Math.round(push)), 0, 200);
	if (c.growth[i] === 200) {
		if (ceiling(c, i, z).level > level && demand > 0.03) {
			c.level[i] = level + 1;
			c.growth[i] = 100;
			c.fill[i] = Math.round((c.fill[i]! * ZONE[z].holds[level]!) / ZONE[z].holds[level + 1]!);
			c.version++;
			c.events.push({ t: "grow", i });
		}
	} else if (!c.growth[i]) drop(c, i);
}

function drop(c: City, i: number) {
	c.level[i]!--;
	c.growth[i] = 100;
	c.version++;
	c.events.push({ t: "shrink", i });
}

function books(c: City) {
	const l = c.ledger;
	const earn = { homes: 0, shops: 0, works: 0 };
	let roads = 0;
	for (let i = 0; i < SIZE; i++) {
		const z = zoneOf(c.kind[i]!);
		if (z) earn[z] += holds(c, i) * EARNS[z] * (c.tax[z] / 100) * (z === "works" ? 1 : 0.65 + c.value[i]! / 115);
		else if (c.kind[i] === KIND.road && !c.fixed[i]) roads += c.level[i] === 2 ? ROAD.skyway.upkeep : ROAD.street.upkeep;
	}
	Object.assign(l, earn, { roads, services: 0, power: 0, care: c.totals.people * CARE.each * (1 + c.totals.people / CARE.crowd), loan: 0 });
	for (const b of c.built) l[CIVIC[b.type].power > 0 ? "power" : "services"] += CIVIC[b.type].upkeep;
	if (c.loan > 0) {
		l.loan = LOAN.perDay;
		if (!--c.loan) c.events.push({ t: "loanpaid" });
	}
	l.net = l.homes + l.shops + l.works - l.roads - l.services - l.power - l.care - l.loan;
	c.money = Math.round((c.money + l.net) * 100) / 100;
	if (c.money < 0) {
		if (!c.debt) c.events.push({ t: "debt" });
		if (++c.debt >= DEBT_DAYS) {
			c.over = true;
			c.events.push({ t: "over" });
		}
	} else c.debt = 0;
}

function ignite(c: City, i: number) {
	if (c.fire[i] || !c.level[i] || c.kind[i]! < KIND.homes || c.kind[i]! > KIND.works) return;
	c.fire[i] = 20;
	c.help[i] = 0;
	c.version++;
	c.events.push({ t: "fire", i });
}

/** Any building, for a spark. Shielded ones are passed over most of the time. */
function victim(c: City) {
	const list: number[] = [];
	for (let i = 0; i < SIZE; i++) if (c.level[i] && zoneOf(c.kind[i]!) && !c.fire[i]) list.push(i);
	return list.length ? list[Math.floor(roll(c) * list.length)]! : -1;
}

function fires(c: City) {
	// A working hub looks after two fires at once.
	let crews = c.built.filter((b) => b.type === "hub" && working(c, b)).length * 2;
	for (let i = 0; i < SIZE; i++) {
		if (!c.fire[i]) continue;
		if (!c.help[i] && c.safety[i]! >= 40 && crews > 0) {
			crews--;
			c.help[i] = 1;
		} else if (c.help[i]) crews--;
		if (c.help[i]) {
			c.help[i] = Math.min(255, c.help[i]! + 1);
			// Drones take a moment to arrive.
			if (c.help[i]! > 8) c.fire[i] = Math.max(0, c.fire[i]! - 9);
			if (!c.fire[i]) {
				c.help[i] = 0;
				c.firesOut++;
				c.version++;
				c.events.push({ t: "saved", i });
			}
			continue;
		}
		c.fire[i] = Math.min(255, c.fire[i]! + 1);
		if (c.fire[i]! > 110 && roll(c) < 0.008) {
			const o = next[i * 4 + Math.floor(roll(c) * 4)]!;
			if (o >= 0) ignite(c, o);
		}
		if (c.fire[i] === 255) {
			c.fire[i] = 0;
			c.level[i] = 0;
			c.fill[i] = 0;
			c.growth[i] = 100;
			c.rubble[i] = 1;
			c.version++;
			c.events.push({ t: "burnt", i });
		}
	}
}

function trouble(c: City) {
	const today = day(c);
	if (c.rank >= 1) {
		if (!c.nextFire) c.nextFire = today + 30;
		if (today >= c.nextFire) {
			const i = victim(c);
			if (i >= 0 && (c.safety[i]! < 40 || roll(c) < 0.6)) ignite(c, i);
			// The more there is to look after, the more goes wrong.
			c.nextFire = today + Math.max(9, 48 - Math.floor(c.totals.people / 900)) + Math.floor(roll(c) * 26);
		}
	}
	if (c.rank < STORM_RANK) return;
	if (!c.stormAt) {
		planStorm(c);
		c.stormAt -= 70;
		c.stormEnds -= 70;
	}
	if (today === c.stormAt - 14) c.events.push({ t: "stormwarn" });
	if (today === c.stormAt) c.events.push({ t: "storm" });
	if (stormy(c) && today % 2 === 0) {
		const i = victim(c);
		if (i >= 0) {
			c.events.push({ t: "strike", i });
			if (c.safety[i]! < 60) ignite(c, i);
		}
	}
	if (today >= c.stormEnds) {
		c.events.push({ t: "stormover" });
		planStorm(c);
	}
}

function promote(c: City) {
	const up = RANKS[c.rank + 1];
	if (!up || c.totals.people < up.people) return;
	c.rank++;
	c.money += up.gift;
	c.version++;
	c.events.push({ t: "rank", rank: c.rank });
}

/** One step of the city: an eighth of a day. Work is shared across the day so no step is slow. */
export function step(c: City) {
	if (c.over) return;
	const part = c.step % DAY;
	for (let i = part; i < SIZE; i += DAY) grow(c, i);
	fires(c);
	if (part === 0) {
		const dark = c.totals.dark;
		refresh(c);
		if (c.totals.dark > 0 && !dark) c.events.push({ t: "powercut" });
		if (!c.totals.dark && dark > 0) c.events.push({ t: "powerback" });
	} else if (part === 1) traffic(c);
	else if (part === 2) smoke(c);
	else if (part === 3) worth(c);
	else if (part === 4) mood(c);
	else if (part === 5) count(c);
	else if (part === 6) {
		books(c);
		promote(c);
	} else trouble(c);
	c.step++;
}

export function run(c: City, days: number) {
	for (let k = 0; k < days * DAY && !c.over; k++) step(c);
}

/** What a place needs, in the player's words. Empty when all is well. */
export function needs(c: City, i: number): string[] {
	const z = zoneOf(c.kind[i]!);
	const list: string[] = [];
	if (!z && c.kind[i] !== KIND.civic) return list;
	if (c.fire[i]) list.push(c.help[i] ? "On fire. Drones are coming" : "On fire! Send drones");
	if (c.access[i]! < 0) return [...list, "Needs a road close by"];
	if (!c.linked[i]) list.push("Its road doesn’t reach the highway");
	if (
		z
			? !c.power[i] && !(!c.level[i] && c.power[c.access[i]!])
			: CIVIC[c.built.find((b) => b.uid === c.ref[i])!.type].power < 0 && !c.power[i]
	)
		list.push(c.totals.made > 0 ? "No power left for it. Build more" : "Needs power");
	if (!z || list.length) return list;
	if (c.demand[z] <= 0.02)
		list.push(
			z === "homes" ? "Nobody new is moving in. More jobs would help" : z === "shops" ? "Enough shops for now" : "Enough works for now",
		);
	if (z === "homes" && c.smoke[i]! > 25) list.push("Smoky air is upsetting people");
	if (c.traffic[c.access[i]!]! > 95) list.push("Its road is jammed");
	if (c.level[i]) {
		const { wants } = ceiling(c, i, z);
		if (wants) list.push(`To grow it wants ${wants}`);
	}
	return list;
}

export { findAccess, ZONES };
