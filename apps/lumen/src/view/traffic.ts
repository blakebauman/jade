import { InstancedBufferAttribute, InstancedMesh, type Material, Object3D } from "three";
import { at, type City, inside } from "../sim/city.ts";
import { KIND, N } from "../sim/data.ts";
import { car, drone } from "./buildings.ts";

const SIDES = [
	[0, 1],
	[1, 0],
	[0, -1],
	[-1, 0],
] as const;
const MANY = 700;
const SKY = 150;
export const DECK = 0.62;

type Car = { i: number; from: number; to: number; t: number; speed: number; kind: number };

/** Hover cars in three layers: along the streets, up on the skyways, and in wide lanes over the rooftops. */
export class Traffic {
	readonly meshes: InstancedMesh[] = [];
	readonly sky: InstancedMesh;
	readonly drones: InstancedMesh;
	private cars: Car[] = [];
	private roads: number[] = [];
	private o = new Object3D();
	private version = -1;
	/** The most cars this screen can take. */
	most = 420;

	constructor(material: Material) {
		const flock = (g: ReturnType<typeof car>, n: number) => {
			const live = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
			for (let i = 0; i < n; i++) live.setXYZW(i, i / n, 1, 1, 0);
			g.setAttribute("live", live);
			const m = new InstancedMesh(g, material, n);
			m.frustumCulled = false;
			m.count = 0;
			return m;
		};
		for (const k of [0, 1, 2] as const) this.meshes.push(flock(car(k), MANY / 2));
		this.sky = flock(car(0), SKY);
		this.drones = flock(drone(), 60);
	}

	private pick(c: City) {
		// Three looks, and the busiest road wins: jams look like jams.
		let best = -1;
		for (let k = 0; k < 3; k++) {
			const i = this.roads[Math.floor(Math.random() * this.roads.length)]!;
			if (best < 0 || c.traffic[i]! > c.traffic[best]!) best = i;
		}
		return best;
	}

	private onward(c: City, i: number, from: number) {
		let best = -1;
		let score = -1;
		for (const [dx, dy] of SIDES) {
			const [x, y] = [(i % N) + dx, Math.floor(i / N) + dy];
			if (!inside(x, y)) continue;
			const o = at(x, y);
			if (o === from || c.kind[o] !== KIND.road) continue;
			const s = Math.random() * (20 + c.traffic[o]!);
			if (s > score) [best, score] = [o, s];
		}
		return best < 0 ? from : best;
	}

	update(c: City, dt: number, time: number, focus: { x: number; z: number; far: number }) {
		if (this.version !== c.version) {
			this.version = c.version;
			this.roads = [];
			for (let i = 0; i < c.kind.length; i++) if (c.kind[i] === KIND.road && c.linked[i]) this.roads.push(i);
		}
		const people = c.totals.people;
		const want = this.roads.length < 4 ? 0 : Math.min(this.most, Math.round(people / 9) + (people > 0 ? 4 : 0), this.roads.length * 2);
		while (this.cars.length < want) {
			const i = this.pick(c);
			this.cars.push({
				i,
				from: -1,
				to: this.onward(c, i, -1),
				t: Math.random(),
				speed: 0.8 + Math.random() * 0.5,
				kind: Math.floor(Math.random() * 5),
			});
		}
		if (this.cars.length > want) this.cars.length = want;
		const count = [0, 0, 0];
		for (const q of this.cars) {
			if (c.kind[q.i] !== KIND.road || q.to < 0 || c.kind[q.to] !== KIND.road) {
				q.i = this.pick(c);
				q.to = this.onward(c, q.i, -1);
				q.t = 0;
				if (q.to < 0) continue;
			}
			const jam = Math.max(0, c.traffic[q.i]! - 70) / 130;
			q.t += dt * q.speed * (c.level[q.i] === 2 ? 2.1 : 1.15) * (1 - Math.min(0.85, jam));
			if (q.t >= 1) {
				// A car far from the camera now and then turns up somewhere busier.
				const far = Math.abs((q.i % N) - N / 2 - focus.x) + Math.abs(Math.floor(q.i / N) - N / 2 - focus.z) > focus.far * 1.3;
				if (far && Math.random() < 0.3) {
					q.i = this.pick(c);
					q.from = -1;
					q.to = this.onward(c, q.i, -1);
				} else {
					q.from = q.i;
					q.i = q.to;
					q.to = this.onward(c, q.i, q.from);
				}
				q.t %= 1;
				if (q.to < 0) continue;
			}
			const [x0, z0] = [(q.i % N) - N / 2 + 0.5, Math.floor(q.i / N) - N / 2 + 0.5];
			const [x1, z1] = [(q.to % N) - N / 2 + 0.5, Math.floor(q.to / N) - N / 2 + 0.5];
			const [dx, dz] = [x1 - x0, z1 - z0];
			// Keep right, and swing through corners.
			let turn = Math.atan2(dx, dz);
			let [lx, lz] = [-dz * 0.15, dx * 0.15];
			if (q.from >= 0 && q.t < 0.4) {
				const [px, pz] = [x0 - ((q.from % N) - N / 2 + 0.5), z0 - (Math.floor(q.from / N) - N / 2 + 0.5)];
				const k = 0.5 + (q.t / 0.4) * 0.5;
				let d = turn - Math.atan2(px, pz);
				if (d > Math.PI) d -= Math.PI * 2;
				if (d < -Math.PI) d += Math.PI * 2;
				turn -= d * (1 - k);
				[lx, lz] = [lx * k - pz * 0.15 * (1 - k), lz * k + px * 0.15 * (1 - k)];
			}
			const high = (c.level[q.i] === 2 ? DECK + 0.02 : 0) * (1 - q.t) + (c.level[q.to] === 2 ? DECK + 0.02 : 0) * q.t;
			this.o.position.set(x0 + dx * q.t + lx, 0.1 + high + Math.sin(time * 3 + q.speed * 40) * 0.008, z0 + dz * q.t + lz);
			this.o.rotation.set(0, turn, 0);
			this.o.scale.setScalar(1);
			this.o.updateMatrix();
			const k = q.kind === 0 ? 1 : q.kind === 1 ? 2 : 0;
			const m = this.meshes[k]!;
			if (count[k]! < MANY / 2) m.setMatrixAt(count[k]!++, this.o.matrix);
		}
		this.meshes.forEach((m, k) => {
			m.count = count[k]!;
			m.instanceMatrix.needsUpdate = true;
		});

		// The high lanes: long loops out over the bay and back, busier as the city grows.
		const up = Math.min(this.most > 300 ? SKY : 70, people < 1 ? 0 : people < 60 ? 3 : 10 + Math.round(Math.sqrt(people) * 1.1));
		// The lanes climb with the skyline.
		const rise = Math.min(2.6, people / 16_000);
		for (let i = 0; i < up; i++) {
			const lane = i % 4;
			const back = i % 2 ? 1 : -1;
			const [rx, rz, y] = [
				[15, 11, 4.2],
				[22, 15, 5.4],
				[18, 24, 6.4],
				[30, 19, 7.4],
			][lane]! as [number, number, number];
			const a = back * (time * (0.9 / rx) * 2.6) + (i / up) * Math.PI * 2 * 7.13 + lane;
			const tip = lane * 0.7;
			const [ex, ez] = [Math.cos(a) * rx, Math.sin(a) * rz];
			const [tx, tz] = [-Math.sin(a) * rx * back, Math.cos(a) * rz * back];
			const [cs, sn] = [Math.cos(tip), Math.sin(tip)];
			this.o.position.set(ex * cs - ez * sn - 1, y + rise + Math.sin(a * 3) * 0.25 + (i % 3) * 0.14, ex * sn + ez * cs + 3);
			this.o.rotation.set(0, Math.atan2(tx * cs - tz * sn, tx * sn + tz * cs), 0);
			this.o.scale.setScalar(1.15);
			this.o.updateMatrix();
			this.sky.setMatrixAt(i, this.o.matrix);
		}
		this.sky.count = up;
		this.sky.instanceMatrix.needsUpdate = true;
	}

	/** Drones circling whatever they've been sent to. `at` is where each stands, and how near arriving. */
	send(list: { x: number; y: number; z: number; near: number }[], time: number) {
		let n = 0;
		for (const f of list)
			for (let k = 0; k < 3 && n < 60; k++) {
				const a = time * 1.7 + (k / 3) * Math.PI * 2;
				const away = (1 - f.near) * 7;
				this.o.position.set(
					f.x + Math.cos(a) * (0.62 + away),
					f.y + 0.55 + away * 0.5 + Math.sin(time * 4 + k) * 0.05,
					f.z + Math.sin(a) * (0.62 + away),
				);
				this.o.rotation.set(0.12, -a, 0);
				this.o.scale.setScalar(1.5);
				this.o.updateMatrix();
				this.drones.setMatrixAt(n++, this.o.matrix);
			}
		this.drones.count = n;
		this.drones.instanceMatrix.needsUpdate = n > 0;
	}

	dispose() {
		for (const m of [...this.meshes, this.sky, this.drones]) {
			m.geometry.dispose();
			m.dispose();
		}
	}
}
