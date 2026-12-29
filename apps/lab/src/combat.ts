import type { Game, Part } from "./game";
import type { Life } from "./living";

function motors(p: Part, limp: boolean) {
	for (const { joint, strength } of p.motors ?? []) joint.configureMotorPosition(0, limp ? 0 : strength, limp ? 0 : 0.6);
}

export function knockout(part: Part, seconds = 5) {
	const p = part.torso ?? part,
		a = p.life;
	if (!a || p.kind === "windigo" || a.ko) return;
	a.ko = seconds;
	a.swing = a.clock = a.wait = a.rise = 0;
	motors(p, true);
}

export function wake(part: Part) {
	const p = part.torso ?? part,
		a = p.life;
	if (!a) return;
	a.clock = a.walk = a.attack = 0;
	if (a.ko) {
		a.ko = 0;
		a.rise = 0.75;
		motors(p, false);
	}
}

export function recover(p: Part, a: Life, dt: number) {
	if (a.ko) {
		if (a.ko <= dt) wake(p);
		else a.ko -= dt;
		return true;
	}
	if (a.rise) {
		a.rise = Math.max(0, a.rise - dt);
		upright(p);
		return true;
	}
	return false;
}

function upright(p: Part) {
	const angle = p.body.rotation();
	p.body.setAngvel(Math.max(-8, Math.min(8, -angle * 12)), true);
}

// A swipe samples the world again at contact. A pet can dodge during the wind-up.
const contact = 0.36;
function eligible(game: Game, q: Part) {
	return q.id !== game.drag?.id && q.id !== game.held?.id && !q.body.isFixed() && !q.life?.ko && !q.torso;
}
function prey(q: Part) {
	return q.kind === "ball" || (!!q.life && q.kind !== "windigo");
}

function strike(game: Game, p: Part, a: Life, reach: number) {
	const pos = p.body.translation();
	for (const q of game.parts.values()) {
		if (q === p || !eligible(game, q)) continue;
		const t = q.body.translation(),
			dx = (t.x - pos.x) * a.facing;
		if (dx < 0 || dx > reach || Math.abs(t.y - pos.y + 0.55) > 1.35) continue;
		if ((a.gear === "sword" || a.gear === "saber") && game.cut(q)) game.award(25);
		const hammer = a.gear === "mallet";
		q.body.setLinvel({ x: a.facing * (hammer ? 11 : 7), y: hammer ? 10 : 6 }, true);
		q.body.setAngvel(-a.facing * 5, true);
		knockout(q);
		game.cue("swipe", { x: t.x - 0.35 * a.facing, y: t.y });
	}
}

export function hunt(game: Game, p: Part, a: Life) {
	const dt = game.world.timestep,
		b = p.body,
		v = b.linvel(),
		pos = b.translation();
	a.wait = Math.max(0, a.wait - dt);
	// Drive the feet only on upward-facing contacts. A wall or jump apex isn't support.
	let supported = false,
		blocked = 0;
	const feet = b.collider(0);
	if (game.world.gravity.y && Math.abs(v.y) < 0.65) {
		game.world.contactPairsWith(feet, (other) => {
			game.world.contactPair(feet, other, (m, flip) => {
				if (!m.numSolverContacts()) return;
				const normal = m.normal(),
					sign = flip ? -1 : 1;
				if (normal.y * sign < -0.55) supported = true;
				if (Math.abs(normal.x) > 0.7) blocked = normal.x * sign;
			});
		});
	}
	// A foot can lose contact for one step when settling across a platform seam.
	const settling = a.attack > 0 && game.world.gravity.y !== 0 && Math.abs(v.y) < 0.8;
	const walking = (supported || settling) && Math.abs(b.rotation()) < 0.28 && Math.abs(v.x) < 5;
	if (!walking) {
		a.walk = Math.max(0, a.walk - dt * 8);
		a.attack = 0;
		if (supported && Math.abs(v.x) < 5) {
			// Short stand-up hop gives the long body clearance to rotate off its side.
			a.rise = 0.55;
			b.setLinvel({ x: v.x, y: 5.8 }, true);
			upright(p);
		}
		return;
	}
	upright(p);
	const reach = a.gear === "bare" ? 2.05 : 2.65;
	let goal: Part | undefined,
		prop: Part | undefined,
		danger: Part | undefined,
		distance = Infinity,
		nearby = reach;
	for (const q of game.parts.values()) {
		if (q === p || !eligible(game, q)) continue;
		const t = q.body.translation(),
			dx = t.x - pos.x,
			dy = t.y - pos.y;
		const d = Math.hypot(dx, dy);
		if (q.kind === "bomb" && d < 3) danger = q;
		if (prey(q)) {
			if (d < distance) {
				goal = q;
				distance = d;
			}
		} else if (
			Math.abs(dx) < nearby &&
			Math.abs(dy + 0.55) < 1.35 &&
			(a.gear === "mallet" || (a.gear !== "bare" && game.links.some((l) => l.a === q || l.b === q)))
		) {
			prop = q;
			nearby = Math.abs(dx);
		}
	}
	const target = danger ?? prop ?? goal;
	const t = target?.body.translation(),
		dx = t ? t.x - pos.x : 0;
	const direction = (Math.sign(dx) || a.facing) * (danger ? -1 : 1);
	const close = t && Math.abs(dx) < reach - 0.2 && Math.abs(t.y - pos.y + 0.55) < 1.35;
	if (danger) a.attack = 0;
	if (!a.attack && target) {
		a.facing = direction;
		if (close && !danger && !a.wait) {
			a.attack = dt;
			a.wait = 1.2;
		}
	} else if (a.attack) {
		const previous = a.attack;
		a.attack += dt;
		if (previous < contact && a.attack >= contact) strike(game, p, a, reach);
		if (a.attack >= 0.68) a.attack = 0;
	}
	const leap = danger || (target && !close && blocked * direction > 0);
	const move = !a.attack && target && (!close || danger);
	a.walk = Math.max(0, Math.min(1, a.walk + (move ? 1 : -1) * dt * 9));
	if (move) a.stride = (a.stride + Math.abs(v.x) * dt) % 1.2;
	if (move || Math.abs(v.x) > 0.01)
		b.setLinvel({ x: move ? direction * (leap ? 4 : 2.7) : 0, y: leap ? (a.form === "uranium" ? 13.5 : 9) : v.y }, true);
}
