import { Color, InstancedBufferAttribute, InstancedMesh, type Material, Object3D } from "three";
import { at, type City, inside } from "../sim/city.ts";
import { KIND, N, SIZE } from "../sim/data.ts";
import { Kit, PART, ring, round } from "./kit.ts";

/** How high the maglev runs: over the skyways, under the towers' first gardens. */
export const RAIL = 1.02;
const SIDES = [
	[0, 1],
	[1, 0],
	[0, -1],
	[-1, 0],
] as const;
const CARS = 4;
const TRAINS = 12;
const PEOPLE = 300;
const middle = (i: number) => ({ x: (i % N) - N / 2 + 0.5, z: Math.floor(i / N) - N / 2 + 0.5 });

/** The shortest way along connected roads from one tile to another, or null. */
export function route(c: Pick<City, "kind" | "linked">, from: number, to: (i: number) => boolean) {
	const came = new Int32Array(SIZE).fill(-1);
	came[from] = from;
	const queue = [from];
	for (let q = 0; q < queue.length; q++) {
		const i = queue[q]!;
		if (to(i)) {
			const path = [i];
			while (path[0] !== from) path.unshift(came[path[0]!]!);
			return path;
		}
		for (const [dx, dy] of SIDES) {
			const [x, y] = [(i % N) + dx, Math.floor(i / N) + dy];
			if (!inside(x, y)) continue;
			const o = at(x, y);
			if (came[o]! >= 0 || c.kind[o] !== KIND.road || !c.linked[o]) continue;
			came[o] = i;
			queue.push(o);
		}
	}
	return null;
}

/** One line for each station: the first runs out to the edge of the map, the rest to the nearest one before. */
export function lines(c: City) {
	const stops: number[] = [];
	const out: number[][] = [];
	for (const b of c.built) {
		if (b.type !== "station") continue;
		const road = c.access[at(b.x, b.y)]!;
		if (road < 0 || !c.linked[road] || stops.includes(road)) continue;
		const path = route(c, road, stops.length ? (i) => stops.includes(i) : (i) => i < N && c.fixed[i]! > 0);
		stops.push(road);
		if (path && path.length > 2) out.push(path);
	}
	return out;
}

function flock(g: ReturnType<Kit["build"]>, material: Material, n: number) {
	const live = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
	for (let i = 0; i < n; i++) live.setXYZW(i, (i * 0.618) % 1, 1, 1, 0);
	g.setAttribute("live", live);
	const m = new InstancedMesh(g, material, n);
	m.frustumCulled = false;
	m.count = 0;
	return m;
}
/** One carriage, pointing along +z. */
function carriage() {
	const k = new Kit();
	const s = round(0.13, 0.4, 0.05, 2);
	k.rise(s, 0, 0, 0, 0.045, { paint: "pearl", top: null }, { soft: true, bottom: true });
	k.rise(s, 0, 0, 0.045, 0.085, { paint: "deep", part: PART.glass, top: null }, { grow: 0.94, soft: true });
	k.rise(round(0.122, 0.376, 0.05, 2), 0, 0, 0.085, 0.11, { paint: "pearl" }, { grow: 0.72, soft: true });
	for (const x of [-0.066, 0.066]) k.box(0.006, 0.012, 0.34, x, 0.028, 0, { paint: "violet", part: PART.glow });
	return k.box(0.06, 0.014, 0.01, 0, 0.03, 0.2, { paint: "white", part: PART.glow }).build();
}
/** Half a tile of beam, from the middle of a tile out along +z. */
function beam() {
	return new Kit()
		.rise(round(0.085, 0.5, 0, 0), 0, 0.25, RAIL - 0.08, RAIL - 0.03, { paint: "mist", top: "slate" }, { bottom: true })
		.box(0.01, 0.01, 0.5, -0.038, RAIL - 0.03, 0.25, { paint: "violet", part: PART.glow })
		.box(0.01, 0.01, 0.5, 0.038, RAIL - 0.03, 0.25, { paint: "violet", part: PART.glow })
		.build();
}
function post() {
	return new Kit()
		.rise(ring(0.032, 7), 0, 0, 0.05, RAIL - 0.2, { paint: "titanium", top: null }, { soft: true })
		.rise(ring(0.032, 7), 0, 0, RAIL - 0.2, RAIL - 0.08, { paint: "pearl", top: null }, { grow: 2.4, soft: true })
		.rise(ring(0.06, 10), 0, 0, RAIL - 0.095, RAIL - 0.028, { paint: "pearl" }, { bottom: true, soft: true })
		.build();
}
function person() {
	return new Kit()
		.rise(ring(0.011, 5), 0, 0, 0, 0.05, { paint: "pearl" }, { grow: 1.25, soft: true })
		.rise(ring(0.009, 5), 0, 0, 0.053, 0.07, { paint: "copper" }, { soft: true, bottom: true })
		.build();
}
const COATS = [0xf5efe2, 0x57d9b2, 0xa98bff, 0xff8fc6, 0xe8b45a, 0x6fb4de, 0xd3654f, 0x3d4a63].map((h) => new Color(h));

type Line = { path: number[]; long: number };
type Walker = { i: number; d: number; side: number; t: number; speed: number };

/** What makes a city look lived in close up: trains gliding between stations, and people on the pavements. */
export class Life {
	readonly cars: InstancedMesh;
	readonly beams: InstancedMesh;
	readonly posts: InstancedMesh;
	readonly people: InstancedMesh;
	/** The most people on the pavements at once. */
	most = 260;
	/** Told when a train goes by close to the camera. */
	onTrain: (x: number, z: number) => void = () => {};
	private lines: Line[] = [];
	private key = "";
	private clock = 0;
	private heard = 0;
	private walkers: Walker[] = [];
	private streets: number[] = [];
	private seen = { version: -1, x: 1e9, z: 1e9 };
	private o = new Object3D();

	constructor(material: Material) {
		this.cars = flock(carriage(), material, TRAINS * CARS);
		this.beams = flock(beam(), material, 1024);
		this.posts = flock(post(), material, 512);
		this.people = flock(person(), material, PEOPLE);
		for (let i = 0; i < PEOPLE; i++) this.people.setColorAt(i, COATS[i % COATS.length]!);
		this.cars.castShadow = this.beams.castShadow = this.posts.castShadow = true;
	}
	get meshes() {
		return [this.cars, this.beams, this.posts, this.people];
	}

	private lay(c: City) {
		const key = c.built
			.filter((b) => b.type === "station")
			.map((b) => `${b.uid}:${c.access[at(b.x, b.y)]}`)
			.join();
		let roads = 0;
		if (key) for (let i = 0; i < SIZE; i++) if (c.kind[i] === KIND.road && c.linked[i]) roads = (Math.imul(roads, 31) + i) | 0;
		if (this.key === key + roads) return;
		this.key = key + roads;
		this.lines = lines(c).map((path) => ({ path, long: path.length - 1 }));
		const mask = new Map<number, number>();
		for (const { path } of this.lines)
			path.forEach((i, k) => {
				for (const n of [path[k - 1], path[k + 1]]) {
					if (n === undefined) continue;
					const s = SIDES.findIndex(([dx, dy]) => i + dy * N + dx === n);
					mask.set(i, (mask.get(i) ?? 0) | (1 << s));
				}
				// The line to the rest of the world runs on off the map.
				if (i < N && c.fixed[i]) mask.set(i, (mask.get(i) ?? 0) | 4);
			});
		let [b, p] = [0, 0];
		const o = this.o;
		o.scale.setScalar(1);
		for (const [i, m] of mask) {
			const { x, z } = middle(i);
			o.position.set(x, 0, z);
			for (let s = 0; s < 4; s++) {
				if (!(m & (1 << s)) || b >= 1024) continue;
				o.rotation.set(0, (s * Math.PI) / 2, 0);
				o.updateMatrix();
				this.beams.setMatrixAt(b++, o.matrix);
			}
			if (p >= 512) continue;
			o.rotation.set(0, 0, 0);
			o.updateMatrix();
			this.posts.setMatrixAt(p++, o.matrix);
		}
		this.beams.count = b;
		this.posts.count = p;
		this.beams.instanceMatrix.needsUpdate = this.posts.instanceMatrix.needsUpdate = true;
	}

	/** A place along a line, its corners rounded off. */
	private along(l: Line, s: number): [number, number] {
		const spot = (v: number): [number, number] => {
			const k = Math.min(l.long, Math.max(0, v));
			const i = Math.min(l.long - 1, Math.floor(k));
			const [a, b] = [middle(l.path[i]!), middle(l.path[i + 1]!)];
			return [a.x + (b.x - a.x) * (k - i), a.z + (b.z - a.z) * (k - i)];
		};
		const [a, b] = [spot(s - 0.22), spot(s + 0.22)];
		return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
	}

	update(c: City, dt: number, focus: { x: number; z: number; far: number }) {
		if (this.seen.version !== c.version) this.lay(c);
		this.clock += dt;
		let n = 0;
		const o = this.o;
		o.scale.setScalar(1);
		const half = CARS * 0.21;
		this.lines.slice(0, TRAINS).forEach((l, k) => {
			const room = Math.max(0.1, l.long - half * 2);
			const [go, wait] = [room / 3.4 + 1, 2.6];
			const u = (this.clock + k * 7.3) % ((go + wait) * 2);
			const back = u >= go + wait;
			const t = Math.min(1, (back ? u - go - wait : u) / go);
			const e = t * t * (3 - 2 * t);
			const mid = half + room * (back ? 1 - e : e);
			for (let q = 0; q < CARS; q++) {
				const s = mid + (q - (CARS - 1) / 2) * 0.42;
				const [x, z] = this.along(l, s);
				const [ax, az] = this.along(l, s - 0.05);
				const [bx, bz] = this.along(l, s + 0.05);
				o.position.set(x, RAIL, z);
				o.rotation.set(0, Math.atan2(bx - ax, bz - az), 0);
				o.updateMatrix();
				this.cars.setMatrixAt(n++, o.matrix);
				if (q === 1 && t > 0.05 && t < 0.9 && focus.far < 26 && Math.hypot(x - focus.x, z - focus.z) < 4 && this.clock > this.heard) {
					this.heard = this.clock + 6;
					this.onTrain(x, z);
				}
			}
		});
		this.cars.count = n;
		this.cars.instanceMatrix.needsUpdate = n > 0;
		this.walk(c, dt, focus);
		this.seen.version = c.version;
	}

	private walk(c: City, dt: number, focus: { x: number; z: number; far: number }) {
		// From high up they're less than a pixel.
		const want = focus.far > 27 ? 0 : Math.min(this.most, PEOPLE, Math.round(c.totals.people / 3));
		if (!want) {
			this.people.count = 0;
			return;
		}
		if (this.seen.version !== c.version || Math.hypot(focus.x - this.seen.x, focus.z - this.seen.z) > 1.5) {
			Object.assign(this.seen, { x: focus.x, z: focus.z });
			this.streets = [];
			const [fx, fy] = [Math.floor(focus.x + N / 2), Math.floor(focus.z + N / 2)];
			for (let y = fy - 9; y <= fy + 9; y++)
				for (let x = fx - 9; x <= fx + 9; x++) {
					if (!inside(x, y) || c.kind[at(x, y)] !== KIND.road || c.fixed[at(x, y)]) continue;
					if (SIDES.some(([dx, dy]) => inside(x + dx, y + dy) && c.kind[at(x + dx, y + dy)]! >= KIND.homes && c.level[at(x + dx, y + dy)]))
						this.streets.push(at(x, y));
				}
		}
		if (!this.streets.length) {
			this.people.count = 0;
			return;
		}
		const go = (i: number, d: number) => {
			const [x, y] = [(i % N) + SIDES[d]![0], Math.floor(i / N) + SIDES[d]![1]];
			return inside(x, y) && c.kind[at(x, y)] === KIND.road ? at(x, y) : -1;
		};
		const place = (w: Walker) => {
			w.i = this.streets[Math.floor(Math.random() * this.streets.length)]!;
			const ways = [0, 1, 2, 3].filter((d) => go(w.i, d) >= 0);
			w.d = ways[Math.floor(Math.random() * ways.length)] ?? 0;
			w.t = Math.random();
		};
		while (this.walkers.length < want) {
			const w = { i: 0, d: 0, side: Math.random() < 0.5 ? -1 : 1, t: 0, speed: 0.1 + Math.random() * 0.09 };
			place(w);
			this.walkers.push(w);
		}
		this.walkers.length = want;
		const o = this.o;
		this.walkers.forEach((w, k) => {
			w.t += dt * w.speed;
			const p = middle(w.i);
			if (c.kind[w.i] !== KIND.road || Math.abs(p.x - focus.x) + Math.abs(p.z - focus.z) > 17) place(w);
			if (w.t >= 1) {
				const next = go(w.i, w.d);
				w.t -= 1;
				if (next >= 0) w.i = next;
				else {
					w.d = (w.d + 2) % 4;
					w.side *= -1;
				}
			}
			const { x, z } = middle(w.i);
			const [dx, dz] = SIDES[w.d]!;
			const off = w.side * (0.4 + (k % 5) * 0.016);
			o.position.set(
				x + dx * (w.t - 0.5) + dz * off,
				0.05 + Math.abs(Math.sin((w.t * 26 + k) * 1.6)) * 0.004,
				z + dz * (w.t - 0.5) - dx * off,
			);
			o.rotation.set(0, 0, 0);
			o.scale.setScalar(0.92 + (k % 7) * 0.03);
			o.updateMatrix();
			this.people.setMatrixAt(k, o.matrix);
		});
		this.people.count = want;
		this.people.instanceMatrix.needsUpdate = true;
	}

	dispose() {
		for (const m of this.meshes) {
			m.geometry.dispose();
			m.dispose();
		}
	}
}
