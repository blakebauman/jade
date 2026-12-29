import R from "@dimforge/rapier2d-compat";
import * as T from "three";
import { knockout } from "./combat";
import { type Floor, platform } from "./floors";
import { decorate, expose, type Life, life, tick } from "./living";
import { model } from "./models";
import { rig } from "./rig";
import { toy } from "./workshop";

type Point = { x: number; y: number };
export type Part = {
	torso?: Part;
	motors?: { joint: R.RevoluteImpulseJoint; strength: number }[];
	floor?: Floor;
	life?: Life;
	body: R.RigidBody;
	kind: string;
	mesh: T.Group;
	id: number;
	until: number;
	speed: number;
	fuse: number;
};
const zero = { x: 0, y: 0 };
const size: Record<string, [number, number]> = {
	head: [0.72, 0.62],
	torso: [0.78, 0.9],
	arm: [0.27, 0.65],
	leg: [0.34, 0.72],
	crate: [1.35, 1.35],
	barrel: [1, 1.45],
	beam: [3, 0.34],
	wheel: [1.2, 1.2],
	spring: [1.8, 0.44],
	fan: [2.2, 0.6],
	ball: [1, 1],
	bomb: [0.8, 0.8],
};
export function dimensions(name: string): [number, number] {
	const item = toy(name);
	return item ? [item[1], item[2]] : size[name]!;
}
export type Cue = "swipe" | "bass" | "push" | "pull" | "blast" | "hit" | "launch" | "add" | "click";
export class Game {
	world = new R.World({ x: 0, y: -16 });
	queue = new R.EventQueue(true);
	parts = new Map<number, Part>();
	links: { a: Part; b: Part; line: T.Mesh; joint: R.ImpulseJoint }[] = [];
	serial = 0;
	time = 0;
	score = 0;
	combo = 0;
	last = -10;
	drag?: Part;
	first?: Part;
	target = zero;
	crane = rig();
	held?: Part;
	width = 11.95;
	height = 10;
	rod = new T.BoxGeometry(1, 0.09, 0.09);
	material = new T.MeshBasicMaterial({ color: 0xc4ff34 });
	constructor(
		public scene: T.Scene,
		public cue: (event: Cue, p: Point) => void,
	) {
		scene.add(this.crane);
	}
	clear() {
		this.drag = this.first = undefined;
		for (const p of [...this.parts.values()]) this.remove(p);
		this.world.free();
		this.world = new R.World({ x: 0, y: -16 });
		this.world.timestep = 1 / 90;
		this.world.numSolverIterations = 8;
		this.walls = [];
		this.bounds(this.width, this.height);
		this.score = this.combo = this.time = 0;
		this.last = -10;
	}
	reset() {
		this.clear();
		this.spawn("crate", -7, 0.68);
		this.spawn("crate", -5.6, 0.68);
		this.spawn("crate", -6.3, 2.04);
		this.spawn("barrel", -4.3, 0.74);
		this.spawn("bot", -2.25, 1.18);
		this.spawn("spring", 0, 0.23);
		this.spawn("barrel", 2, 0.74);
		this.spawn("crate", 4, 0.68);
		this.spawn("bot", 4, 2.54);
		this.spawn("barrel", 6, 0.74);
		this.spawn("wheel", 7.45, 0.61);
		this.spawn("bot", 0.55, this.height * 0.6);
		this.held = [...this.parts.values()].find((p) => p.id === this.serial && p.kind === "head");
		this.held?.body.setBodyType(R.RigidBodyType.Fixed, true);
	}
	walls: R.Collider[] = [];
	bounds(width: number, height: number) {
		if (!this.held && this.crane.position.y >= this.height) this.crane.position.y = height + 4;
		this.width = width;
		this.height = height;
		for (const wall of this.walls) this.world.removeCollider(wall, true);
		this.walls = [];
		for (const [x, y, w, h] of [
			[0, -1, 100, 1],
			[0, height + 1, 100, 1],
			[-width - 1, 5, 1, 100],
			[width + 1, 5, 1, 100],
		] as const)
			this.walls.push(this.world.createCollider(R.ColliderDesc.cuboid(w, h).setTranslation(x, y)));
		// Preserve the suspended robot's pose when rotating a phone.
		const offset = this.held ? height * 0.6 + 0.77 - this.held.body.translation().y : 0;
		for (const { body, id, kind } of this.parts.values()) {
			const t = body.translation();
			// Older Windigo saves use a shorter body. Keep the new silhouette inside the chamber.
			if (kind === "wall" || kind === "floor" || kind === "windigo") {
				body.setTranslation(this.placement(kind, t, body.rotation()), true);
				continue;
			}
			const x = T.MathUtils.clamp(t.x, -width + 0.5, width - 0.5),
				y = Math.min(height - 0.6, t.y + (id === this.held?.id ? offset : 0));
			if (x !== t.x || y !== t.y) body.setTranslation({ x, y }, true);
		}
	}
	release() {
		if (!this.held) return;
		this.held.body.setBodyType(R.RigidBodyType.Dynamic, true);
		this.cue("launch", this.held.body.translation());
		this.held = undefined;
	}
	// Clamp the rotated footprint, including horizontal walls used as shelves.
	placement(kind: string, point: Point, angle: number) {
		const [w, h] = kind === "bot" ? [1.4, 2.4] : dimensions(kind);
		const round = kind === "ball" || kind === "wheel" || kind === "bomb";
		const c = round ? 1 : Math.abs(Math.cos(angle)),
			s = round ? 0 : Math.abs(Math.sin(angle));
		const dx = (w * c + h * s) / 2,
			dy = (w * s + h * c) / 2;
		return { x: T.MathUtils.clamp(point.x, -this.width + dx, this.width - dx), y: T.MathUtils.clamp(point.y, dy, this.height - dy) };
	}
	spawn(kind: string, x: number, y: number, angle = 0, floor: Floor = "deck") {
		if (this.parts.size > 112) return false;
		const id = ++this.serial;
		const part = (name: string, dx = 0, dy = 0) => {
			const [w, h] = dimensions(name);
			const body = this.world.createRigidBody(
				R.RigidBodyDesc.dynamic()
					.setTranslation(x + dx, y + dy)
					.setCcdEnabled(true)
					.setAngularDamping(0.65)
					.setLinearDamping(0.12),
			);
			if (name === "wall" || name === "floor" || name === "spring" || name === "fan") body.setBodyType(R.RigidBodyType.Fixed, true);
			const shape =
				name === "ball" || name === "wheel" || name === "bomb"
					? R.ColliderDesc.ball(w / 2)
					: R.ColliderDesc.roundCuboid(w / 2 - 0.035, h / 2 - 0.035, 0.035);
			shape.setFriction(0.85).setRestitution(0.09).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS);
			if (name === "sofa" || name === "blob") shape.setRestitution(0.8).setRestitutionCombineRule(R.CoefficientCombineRule.Max);
			if (name === "ball") shape.setFriction(0.35).setRestitution(0.94).setRestitutionCombineRule(R.CoefficientCombineRule.Max);
			const collider = this.world.createCollider(shape, body);
			const mesh = name === "floor" ? platform(floor) : model(name);
			this.scene.add(mesh);
			const p: Part = {
				floor: name === "floor" ? floor : undefined,
				life: life(name),
				body,
				kind: name,
				id,
				mesh,
				until: 0,
				speed: 0,
				fuse: name === "bomb" ? this.time + 1.6 : Infinity,
			};
			this.parts.set(collider.handle, p);
			return p;
		};
		if (kind !== "bot") {
			const p = part(kind);
			if (angle) {
				p.body.setRotation(angle, true);
				this.world.propagateModifiedBodyPositionsToColliders();
			}
			return true;
		}
		const torso = part("torso");
		const hinge = (name: string, dx: number, dy: number, ax: number, ay: number, limit: number) => {
			const limb = part(name, dx, dy);
			const j = this.world.createImpulseJoint(
				R.JointData.revolute({ x: ax, y: ay }, { x: ax - dx, y: ay - dy }),
				torso.body,
				limb.body,
				true,
			) as R.RevoluteImpulseJoint;
			j.setContactsEnabled(false);
			j.setLimits(-limit, limit);
			limb.torso = torso;
			const strength = name === "leg" ? 12 : 1;
			torso.motors ??= [];
			torso.motors.push({ joint: j, strength });
			j.configureMotorPosition(0, strength, 0.6);
		};
		hinge("head", 0, 0.77, 0, 0.45, 0.5);
		for (const s of [-1, 1]) {
			hinge("leg", s * 0.19, -0.81, s * 0.19, -0.45, 1.3);
			hinge("arm", s * 0.54, 0.08, s * 0.54, 0.35, 2.7);
		}
		return true;
	}
	pick(point: Point) {
		let found: Part | undefined;
		let dist = 0.32;
		for (const p of this.parts.values()) {
			const hit = p.body.collider(0).projectPoint(point, true);
			if (!hit) continue;
			const d = hit.point;
			const r = Math.hypot(point.x - d.x, point.y - d.y);
			if (r < dist) {
				dist = r;
				found = p;
			}
		}
		return found;
	}
	link(p: Part) {
		const a = this.first;
		if (!a) {
			this.first = p;
			return;
		}
		this.first = undefined;
		if (a === p || this.links.length >= 50 || this.links.some((l) => (l.a === a && l.b === p) || (l.a === p && l.b === a))) return;
		const [base, end] = a.kind === "wheel" ? [p, a] : [a, p];
		const A = base.body.translation(),
			B = end.body.translation(),
			r = base.body.rotation();
		const dx = B.x - A.x,
			dy = B.y - A.y;
		const anchor = { x: dx * Math.cos(r) + dy * Math.sin(r), y: dy * Math.cos(r) - dx * Math.sin(r) };
		const motor = end.kind === "wheel";
		const joint = this.world.createImpulseJoint(
			motor ? R.JointData.revolute(anchor, zero) : R.JointData.fixed(anchor, 0, zero, r - end.body.rotation()),
			base.body,
			end.body,
			true,
		);
		joint.setContactsEnabled(false);
		if (motor) (joint as R.RevoluteImpulseJoint).configureMotorVelocity(-9, 4);
		const line = new T.Mesh(this.rod, this.material);
		this.scene.add(line);
		this.links.push({ a, b: p, line, joint });
	}
	cut(part: Part) {
		const count = this.links.length;
		this.links = this.links.filter(({ a, b, line, joint }) => {
			if (a.id !== part.id && b.id !== part.id) return true;
			this.world.removeImpulseJoint(joint, true);
			this.scene.remove(line);
			return false;
		});
		return count - this.links.length;
	}
	useTool(action: string, part: Part, point: Point) {
		if (action === "snip") return this.cut(part) ? "Links cut" : "No links here";
		const b = part.body;
		if (action === "turn") {
			if (!toy(part.kind) && !["beam", "crate", "barrel", "wheel", "ball", "bomb"].includes(part.kind)) return "Try a wall or a beam";
			if (this.links.some((l) => l.a === part || l.b === part)) return "Snip the links first";
			const angle = b.rotation() - Math.PI / 4;
			b.setTranslation(this.placement(part.kind, b.translation(), angle), true);
			b.setRotation(angle, true);
			b.setAngvel(0, true);
			this.world.propagateModifiedBodyPositionsToColliders();
			return "Turned 45°";
		}
		if (b.isFixed()) return "Pick a loose part";
		b.setLinvel({ x: point.x < b.translation().x ? 10 : -10, y: 12 }, true);
		b.setAngvel(6, true);
		return "Hammer hit";
	}
	private pulse(p: Part) {
		const origin = p.body.translation();
		const bass = p.kind === "boombox";
		this.cue(bass ? "bass" : p.kind === "uranium" ? "push" : "pull", origin);
		for (const q of this.parts.values()) {
			const { body } = q;
			if (body === p.body || body.isFixed()) continue;
			const pos = body.translation(),
				dx = pos.x - origin.x,
				dy = pos.y - origin.y;
			const d = Math.hypot(dx, dy);
			if (d >= 4) continue;
			expose(q, p.kind);
			const f = ((4 - d) * (p.kind === "radium" ? -3 : 3)) / (d + 0.25);
			body.setLinvel({ x: dx * f, y: bass ? 9 : dy * f + 4 }, true);
		}
	}
	remove(p: Part) {
		if (this.held?.id === p.id) this.held = undefined;
		for (const q of this.parts.values())
			if (q.id === p.id) {
				this.parts.delete(q.body.collider(0).handle);
				this.scene.remove(q.mesh);
				this.world.removeRigidBody(q.body);
				if (this.drag === q) this.drag = undefined;
				if (this.first === q) this.first = undefined;
				this.links = this.links.filter((l) => {
					if (l.a !== q && l.b !== q) return true;
					this.scene.remove(l.line);
					return false;
				});
			}
	}
	blast(origin: Point) {
		this.cue("blast", origin);
		this.award(100);
		for (const q of this.parts.values()) {
			const v = q.body.translation(),
				dx = v.x - origin.x,
				dy = v.y - origin.y;
			const d = Math.hypot(dx, dy);
			if (d > 6 || q.body.isFixed()) continue;
			if (d < 3.8 && q.id !== this.drag?.id && q.id !== this.held?.id) knockout(q);
			if (q.life) q.life.clock = 0;
			if (q.kind === "barrel" || q.kind === "bomb") q.fuse = Math.min(q.fuse, this.time + 0.15 + d * 0.045);
			const f = (6 - d) * 4;
			q.body.setLinvel({ x: (f * dx) / (d + 0.35), y: f * (0.83 + dy / (d + 0.5)) }, true);
			q.body.setAngvel(dx * 3, true);
		}
	}
	detonate() {
		this.release();
		let i = 0;
		for (const p of this.parts.values())
			if (p.kind === "barrel" || p.kind === "bomb") p.fuse = Math.min(p.fuse, this.time + 0.1 + 0.23 * i++);
		if (!i) this.blast({ x: 0, y: 0.5 });
	}
	award(n: number) {
		this.combo = Math.min(12, this.combo + 1);
		this.score += n * this.combo;
		this.last = this.time;
	}
	// A fan pushes upward over its grille. The lift tapers off with height,
	// so objects bob in the jet instead of sticking to the ceiling.
	private blow(origin: Point) {
		for (const { body } of this.parts.values()) {
			if (body.isFixed()) continue;
			const { x, y } = body.translation();
			const height = y - origin.y;
			if (Math.abs(x - origin.x) > 1.1 || height <= 0 || height >= 6) continue;
			const v = body.linvel();
			const lift = Math.max(0, 44 * (1 - height / 6) - 2 * v.y);
			if (lift) body.setLinvel({ x: v.x, y: v.y + lift * this.world.timestep }, true);
		}
	}
	step() {
		this.time += this.world.timestep;
		if (this.time - this.last > 3) this.combo = 0;
		if (this.drag) {
			const b = this.drag.body,
				t = b.translation();
			const v = { x: (this.target.x - t.x) * 18, y: (this.target.y - t.y) * 18 };
			const s = Math.max(1, Math.hypot(v.x, v.y) / 32);
			b.setLinvel({ x: v.x / s, y: v.y / s }, true);
		}
		for (const p of this.parts.values()) {
			if (p.life) tick(this, p, p.life);
			if (p.kind === "fan") this.blow(p.body.translation());
			if (p.until > this.time) continue;
			if (p.kind === "boombox" || p.kind === "uranium" || p.kind === "radium") {
				this.pulse(p);
				p.until = this.time + (p.kind === "boombox" ? 0.8 : 1.4);
			}
		}
		for (const p of this.parts.values()) {
			const v = p.body.linvel();
			p.speed = Math.hypot(v.x, v.y);
		}
		this.world.step(this.queue);
		this.queue.drainCollisionEvents((i, j, start) => {
			if (!start) return;
			for (const [q, o] of [
				[this.parts.get(i), this.parts.get(j)],
				[this.parts.get(j), this.parts.get(i)],
			]) {
				if (!q || q.id === o?.id) continue;
				if (o && (q.kind === "sword" || q.kind === "saber") && q.speed > 2 && this.cut(o)) {
					this.cue("hit", o.body.translation());
					this.award(25);
				}
				if (
					(q.life || q.torso) &&
					q.id !== this.drag?.id &&
					q.id !== this.held?.id &&
					o?.kind !== "spring" &&
					Math.max(q.speed, o?.speed ?? 0) > 12
				)
					knockout(q);
				if (q.until > this.time) continue;
				const b = q.body,
					v = b.linvel(),
					speed = q.speed;
				if (o?.kind === "spring" && b.translation().y > o.body.translation().y) {
					b.setLinvel({ x: v.x + 2, y: 16 }, true);
					q.until = this.time + 0.45;
					this.cue("launch", b.translation());
					this.award(30);
				} else if (speed > 6) {
					q.until = this.time + 0.28;
					this.cue("hit", b.translation());
					this.award(10);
					if (q.kind === "barrel" && speed > 11) q.fuse = this.time + 0.08;
				}
			}
		});
		for (const p of this.parts.values())
			if (this.time >= p.fuse) {
				const t = p.body.translation();
				this.remove(p);
				this.blast(t);
			}
	}
	move(point: Point, paused: boolean) {
		const q = this.drag;
		if (!q) return;
		this.target = point;
		if (paused || q.body.isFixed()) {
			const t = q.body.translation();
			if (!["leg", "arm", "head", "torso"].includes(q.kind)) point = this.placement(q.kind, point, q.body.rotation());
			for (const p of this.parts.values())
				if (p.id === q.id) {
					const v = p.body.translation();
					p.body.setTranslation({ x: v.x + point.x - t.x, y: v.y + point.y - t.y }, true);
					p.body.setLinvel(zero, true);
				}
			this.world.propagateModifiedBodyPositionsToColliders();
		}
	}
	sync(dt: number) {
		if (this.held) {
			const t = this.held.body.translation();
			this.crane.position.set(t.x, t.y + 0.31, -0.15);
		} else this.crane.position.y = Math.min(this.height + 4, this.crane.position.y + dt * 17);
		for (const p of this.parts.values()) {
			const t = p.body.translation();
			p.mesh.position.set(t.x, t.y, 0);
			p.mesh.rotation.z = p.body.rotation();
			if (p.life) decorate(p, p.life, this.time);
			if (p.kind === "fan") {
				const jet = p.mesh.getObjectByName("airflow")!;
				jet.position.y = (this.time * 2) % 1;
				jet.scale.y = Math.min(1, Math.max(0, (this.height - t.y - jet.position.y) / 5.1));
			}
			p.mesh.scale.setScalar(p === this.first ? 1.12 : p.fuse < Infinity ? 1 + 0.065 * Math.sin(30 * this.time) : 1);
		}
		for (const { a, b, line } of this.links) {
			const A = a.body.translation(),
				B = b.body.translation();
			line.position.set((A.x + B.x) / 2, (A.y + B.y) / 2, 1);
			line.rotation.z = Math.atan2(B.y - A.y, B.x - A.x);
			line.scale.x = Math.hypot(B.x - A.x, B.y - A.y);
		}
	}
}
