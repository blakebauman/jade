import { PerspectiveCamera, Plane, Raycaster, type Vector2, Vector3 } from "three";
import { N } from "../sim/data.ts";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const FLOOR = new Plane(new Vector3(0, 1, 0), 0);

export type Pose = { x: number; z: number; far: number; turn: number; tilt: number };
export const START_POSE: Pose = { x: -3, z: 0, far: 30, turn: 2.66, tilt: -0.1 };

/** Looks at a point on the ground and glides to wherever it's sent. */
export class Rig {
	readonly camera = new PerspectiveCamera(32, 1, 0.5, 420);
	now: Pose = { ...START_POSE };
	goal: Pose = { ...START_POSE };
	/** Goes up when the camera moves, so what's in view is worked out again. */
	moved = 1;
	private ray = new Raycaster();
	private hit = new Vector3();
	private shake = 0;
	calm = false;
	/** How high the roofs are at a place: the camera rides over them, never through. */
	roof: (x: number, z: number) => number = () => 0;
	private lift = 0;
	/** The view still sliding after a flick, in tiles a second. */
	private slide = { x: 0, z: 0 };
	/** How fast it closes on where it's going. Slower for a flight across the city. */
	private haste = 11;

	/** How steeply it looks down: flatter close up, more like a map from far away. */
	private pitch(p: Pose) {
		return clamp(0.5 + ((p.far - 8) / 70) * 0.5 + p.tilt, 0.24, 1.42);
	}

	jolt(n: number) {
		if (!this.calm) this.shake = Math.min(1, this.shake + n);
	}

	/** Lets go of the ground with this much speed. Zero stops it dead. */
	fling(x: number, z: number) {
		const n = Math.hypot(x, z);
		const most = this.goal.far * 1.3;
		const k = this.calm || n < 0.8 ? 0 : Math.min(1, most / n);
		this.slide = { x: x * k, z: z * k };
	}
	get sliding() {
		return this.slide.x !== 0 || this.slide.z !== 0;
	}
	/** A smooth flight to somewhere else. The next touch takes over. */
	fly(p: Partial<Pose>) {
		this.fling(0, 0);
		Object.assign(this.goal, p);
		if (p.turn !== undefined) {
			// The short way round.
			const d = (((p.turn - this.now.turn) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2);
			this.goal.turn = this.now.turn + d - Math.PI;
		}
		this.fit();
		this.haste = this.calm ? 40 : 3.4;
	}
	/** The player has the camera now. */
	take() {
		this.haste = 11;
		this.fling(0, 0);
	}

	pan(dx: number, dz: number) {
		const [c, s] = [Math.cos(this.goal.turn), Math.sin(this.goal.turn)];
		this.goal.x += dx * c + dz * s;
		this.goal.z += -dx * s + dz * c;
		this.fit();
	}

	/** Zooms toward a point on the ground, so what's under the finger stays there. */
	zoom(by: number, at?: { x: number; z: number } | null) {
		const far = clamp(this.goal.far * by, 7, 92);
		const k = far / this.goal.far;
		if (at) {
			this.goal.x = at.x + (this.goal.x - at.x) * k;
			this.goal.z = at.z + (this.goal.z - at.z) * k;
		}
		this.goal.far = far;
		this.fit();
	}

	rotate(turn: number, tilt = 0) {
		this.goal.turn += turn;
		this.goal.tilt = clamp(this.goal.tilt + tilt, -0.45, 0.6);
	}

	look(x: number, z: number, far = this.goal.far) {
		Object.assign(this.goal, { x, z, far });
		this.fit();
	}

	private fit() {
		this.goal.x = clamp(this.goal.x, -N / 2, N / 2);
		this.goal.z = clamp(this.goal.z, -N / 2, N / 2 + 4);
	}

	set(p: Pose) {
		this.now = { ...p };
		this.goal = { ...p };
		this.moved++;
	}

	resize(w: number, h: number) {
		this.camera.aspect = w / h;
		// An upright phone sees as much from side to side as it can without shrinking the city.
		this.camera.fov = w < h ? 46 : 36;
		this.camera.updateProjectionMatrix();
		this.moved++;
	}

	update(dt: number, time: number) {
		if (this.sliding) {
			this.goal.x += this.slide.x * dt;
			this.goal.z += this.slide.z * dt;
			this.fit();
			const slow = Math.exp(-dt * 4.2);
			this.slide.x *= slow;
			this.slide.z *= slow;
			if (Math.hypot(this.slide.x, this.slide.z) < 0.25) this.fling(0, 0);
		}
		const k = 1 - Math.exp(-dt * this.haste);
		let gap = 0;
		for (const f of ["x", "z", "far", "turn", "tilt"] as const) {
			const d = this.goal[f] - this.now[f];
			gap += Math.abs(d);
			this.now[f] += d * k;
		}
		if (gap < 0.05) this.haste = 11;
		if (gap > 0.0005 || this.shake > 0) this.moved++;
		this.shake = Math.max(0, this.shake - dt * 1.6);
		const p = this.now;
		const pitch = this.pitch(p);
		const flat = Math.cos(pitch) * p.far;
		const s = this.shake * this.shake * 0.35;
		const [jx, jy] = [Math.sin(time * 47) * s, Math.sin(time * 61 + 2) * s];
		const [cx, cy, cz] = [p.x + Math.sin(p.turn) * flat, Math.sin(pitch) * p.far, p.z + Math.cos(p.turn) * flat];
		const need = Math.max(0, this.roof(cx, cz) - cy);
		if (Math.abs(need - this.lift) > 0.002) this.moved++;
		this.lift += (need - this.lift) * (1 - Math.exp(-dt * 7));
		this.camera.position.set(cx + jx, cy + this.lift + jy, cz);
		this.camera.lookAt(p.x + jx, 0.4 + jy, p.z);
		this.camera.updateMatrixWorld();
	}

	/** Where a point on the screen (-1 to 1) meets the ground. */
	ground(ndc: Vector2) {
		this.ray.setFromCamera(ndc, this.camera);
		const p = this.ray.ray.intersectPlane(FLOOR, this.hit);
		return p && p.distanceTo(this.camera.position) < 300 ? { x: p.x, z: p.z } : null;
	}

	/** Walks along the sight line to the first building it meets, so a tall tower can be tapped anywhere. */
	building(ndc: Vector2, height: (tx: number, ty: number) => number): number | null {
		this.ray.setFromCamera(ndc, this.camera);
		const { origin: o, direction: d } = this.ray.ray;
		if (d.y >= 0) return null;
		for (let t = Math.max(0, (12.5 - o.y) / d.y); ; t += 0.12) {
			const y = o.y + d.y * t;
			const [tx, ty] = [Math.floor(o.x + d.x * t + N / 2), Math.floor(o.z + d.z * t + N / 2)];
			if (tx >= 0 && ty >= 0 && tx < N && ty < N && y <= height(tx, ty)) return ty * N + tx;
			if (y <= 0) return null;
		}
	}
}
