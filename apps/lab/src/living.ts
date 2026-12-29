import { hunt, recover } from "./combat";
import type { Game, Part } from "./game";
import { model } from "./models";
import { pose } from "./windigo";
import { toys } from "./workshop";

export const gear = ["bare", "sword", "saber", "mallet"] as const;
type Gear = (typeof gear)[number];
export function life(kind: string) {
	if (!["builder", "torso", "rabbit", "cat", "windigo", "blob"].includes(kind)) return;
	return {
		gear: "bare" as Gear,
		form: "" as "" | "uranium" | "radium",
		remaining: 0,
		clock: 0,
		wait: 0,
		swing: 0,
		facing: 1,
		stride: 0,
		walk: 0,
		attack: 0,
		ko: 0,
		rise: 0,
	};
}
export type Life = NonNullable<ReturnType<typeof life>>;
const pet = (p: Part) => p.kind === "cat" || p.kind === "rabbit";
const monster = (p: Part) => p.kind === "windigo" || p.kind === "blob";
export const canEquip = (kind: string) => ["builder", "torso", "windigo"].includes(kind);

export function equip(game: Game, part: Part, item: Gear) {
	for (const p of game.parts.values()) {
		if (p.id !== part.id || !p.life || !canEquip(p.kind)) continue;
		p.life.gear = item;
		p.life.wait = p.life.swing = 0;
		return true;
	}
	return false;
}

export function expose(p: Part, source: string) {
	const a = p.life;
	if (!a) return;
	a.clock = 0;
	if (source !== "uranium" && source !== "radium") return;
	a.form = source;
	a.remaining = 6;
	p.body.setGravityScale(source === "radium" ? 0.35 : 1, true);
}

function nearest(game: Game, p: Part, range: number, accept: (q: Part) => boolean) {
	const pos = p.body.translation();
	let best: Part | undefined;
	for (const q of game.parts.values()) {
		if (q.id === p.id || q.life?.ko || q.torso?.life?.ko || !accept(q)) continue;
		const t = q.body.translation();
		const d = Math.hypot(t.x - pos.x, t.y - pos.y);
		if (d < range) {
			best = q;
			range = d;
		}
	}
	return best;
}

function swing(game: Game, p: Part, a: Life) {
	const hammer = a.gear === "mallet";
	const target = nearest(game, p, 2.3, (q) =>
		hammer ? !q.body.isFixed() && q !== game.drag : game.links.some((l) => l.a === q || l.b === q),
	);
	if (!target) return;
	const pos = target.body.translation();
	a.facing = Math.sign(pos.x - p.body.translation().x) || 1;
	if (hammer) target.body.setLinvel({ x: 8 * a.facing, y: 9 }, true);
	else {
		game.cut(target);
		game.award(25);
	}
	game.cue("hit", pos);
	a.swing = 0.3;
	a.wait = 1;
}

export function tick(game: Game, p: Part, a: Life) {
	const dt = game.world.timestep;
	if (a.form) {
		a.remaining = Math.max(0, a.remaining - dt);
		if (!a.remaining) {
			a.form = "";
			p.body.setGravityScale(1, true);
		}
	}
	if (game.drag?.id === p.id || game.held?.id === p.id) {
		a.clock = 0;
		return;
	}
	if (recover(p, a, dt)) return;
	if (p.kind === "windigo") return hunt(game, p, a);
	if (pet(p)) a.clock = (a.clock + dt) % 10;
	a.swing = Math.max(0, a.swing - dt);
	a.wait = Math.max(0, a.wait - dt);
	if (a.wait > 0) return;
	a.wait = 0.2;
	if (a.gear !== "bare") swing(game, p, a);
	if ((!pet(p) && !monster(p)) || !game.world.gravity.y) return;
	const pos = p.body.translation();
	const danger = nearest(game, p, 3, (q) => q.kind === "bomb" || (pet(p) && monster(q)));
	if (danger) a.clock = 0;
	if (a.clock >= 7 || Math.abs(p.body.linvel().y) > 0.22) return;
	// A low vertical speed also occurs at the top of a jump.
	let touching = false;
	game.world.contactPairsWith(p.body.collider(0), () => {
		touching = true;
	});
	if (!touching) return;
	const goal =
		danger ??
		nearest(game, p, monster(p) ? 24 : 7, (q) => q.kind === "ball" || (monster(p) && (q.kind === "builder" || q.kind === "torso")));
	const dx = goal ? goal.body.translation().x - pos.x : 0;
	const direction = goal
		? (Math.sign(dx) || 1) * (danger ? -1 : 1)
		: Math.abs(pos.x) > game.width - 2
			? -Math.sign(pos.x)
			: Math.sin(a.clock + p.id + game.time * 0.4) > 0
				? 1
				: -1;
	if (!danger && goal?.kind === "ball" && Math.abs(dx) < 1.6) goal.body.setLinvel({ x: direction * 6, y: 6 }, true);
	const jump = p.kind === "cat" ? 4 : 6;
	p.body.setAngvel(-p.body.rotation() * 2, true);
	p.body.setLinvel({ x: direction * (goal ? 4 : 1.8), y: a.form === "uranium" ? jump * 1.5 : jump }, true);
	a.wait = Math.max(a.wait, monster(p) ? 0.85 : 1.25);
}

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
// Accessories share the model cache and follow the actor without extra colliders.
export function decorate(p: Part, a: Life, time: number) {
	const palm = p.kind === "windigo" ? pose(p.mesh, a, time) : undefined;
	const height = p.kind === "torso" ? 1.1 : toys[p.kind as keyof typeof toys][2] / 2;
	const effect = a.ko ? "dizzy" : a.clock >= 7 ? "sleep" : a.form;
	const gearName = a.gear === "bare" ? "" : a.gear;
	for (const [index, name] of [gearName, effect].entries()) {
		const key = index ? "effect" : "gear";
		let item = p.mesh.getObjectByName(key);
		if (item && item.userData.variant !== name) {
			item.removeFromParent();
			item = undefined;
		}
		if (!name) continue;
		if (!item) {
			item = model(name === "uranium" ? "crest" : name === "radium" ? "wings" : name);
			item.name = key;
			item.userData.variant = name;
			(!index && palm ? palm : p.mesh).add(item);
		}
		if (!index) {
			item.scale.setScalar(0.76);
			const grip = (name === "mallet" ? 0.75 : 0.86) * item.scale.y;
			if (palm) {
				item.position.y = grip;
				continue;
			}
			const angle = 0.5 + a.swing * 3.6;
			item.rotation.z = -a.facing * angle;
			// Brick and the bot have fixed gloves.
			const handX = p.kind === "builder" ? 0.405 : 0.54;
			const handY = p.kind === "builder" ? -0.11 : -0.19;
			item.position.set(a.facing * (handX + grip * Math.sin(angle)), handY + grip * Math.cos(angle), 0.78);
		} else if (name === "dizzy") {
			const angle = p.mesh.rotation.z;
			const h =
				p.kind === "torso"
					? 1.1
					: height * Math.abs(Math.cos(angle)) + (toys[p.kind as keyof typeof toys][1] / 2) * Math.abs(Math.sin(angle));
			const beat = reduced.matches ? 0 : Math.sin(time * 6);
			const y = h + 0.41 + 0.06 * beat;
			item.position.set(y * Math.sin(angle), y * Math.cos(angle), 1);
			item.rotation.z = -angle + beat * 0.16;
		} else if (name === "radium") {
			item.scale.x = 1 + 0.13 * Math.sin(8 * time);
			item.position.z = -0.38;
		} else {
			item.position.y = height + 0.24 + 0.075 * Math.sin(4 * time);
			item.position.z = 0.52;
			item.rotation.z = name === "sleep" ? -p.mesh.rotation.z : 0;
		}
	}
}
