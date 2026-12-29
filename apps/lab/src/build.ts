import R from "@dimforge/rapier2d-compat";
import { knockout } from "./combat";
import { isFloor } from "./floors";
import type { Game } from "./game";
import { canEquip, gear, type Life, life } from "./living";
import { toy } from "./workshop";

// Body order is defined by Game.spawn. Never persist native handles or WASM memory.
export function snapshot(game: Game, speed: number) {
	const parts = [...game.parts.values()];
	return {
		version: 1,
		floors: parts.flatMap((p) => (p.floor ? [p.floor] : [])),
		actors: parts.flatMap((p, i) => (p.life ? [{ index: i, ...p.life }] : [])),
		speed,
		gravity: game.world.gravity.y,
		score: game.score,
		combo: game.combo,
		elapsed: Math.min(3, game.time - game.last),
		kinds: parts.flatMap(({ id, kind }, i) => (parts[i - 1]?.id === id ? [] : [kind === "torso" ? "bot" : kind])),
		poses: parts.map(({ body, fuse, until }) => {
			const p = body.translation(),
				v = body.linvel();
			return [
				p.x,
				p.y,
				body.rotation(),
				v.x,
				v.y,
				body.angvel(),
				Number.isFinite(fuse) ? Math.max(0, fuse - game.time) : -1,
				Math.max(0, until - game.time),
			] as const;
		}),
		held: game.held ? parts.indexOf(game.held) : -1,
		links: game.links.map(({ a, b }) => [parts.indexOf(a), parts.indexOf(b)] as const),
	};
}

type Build = ReturnType<typeof snapshot>;
function validate(data: Build) {
	if (
		data.version !== 1 ||
		![1, 0.5, 0.25].includes(data.speed) ||
		![0, -16].includes(data.gravity) ||
		!Number.isSafeInteger(data.score) ||
		data.score < 0 ||
		!Number.isInteger(data.combo) ||
		data.combo < 0 ||
		data.combo > 12 ||
		!Number.isFinite(data.elapsed) ||
		data.elapsed < 0 ||
		data.elapsed > 3
	)
		return false;
	const { poses, kinds, held, links } = data;
	if (!Array.isArray(kinds) || kinds.length > 113 || !Array.isArray(poses) || !Array.isArray(links) || links.length > 50) return false;
	if (
		data.floors !== undefined &&
		(!Array.isArray(data.floors) || data.floors.length !== kinds.filter((k) => k === "floor").length || !data.floors.every(isFloor))
	)
		return false;
	const actors = new Map<number, string>();
	let count = 0,
		validHead = held === -1;
	for (const kind of kinds) {
		if (
			count > 112 ||
			typeof kind !== "string" ||
			(!toy(kind) && !["bot", "wheel", "spring", "fan", "ball", "beam", "bomb", "barrel", "crate"].includes(kind))
		)
			return false;
		if (kind === "bot" && held === count + 1) validHead = true;
		const name = kind === "bot" ? "torso" : kind;
		if (life(name)) actors.set(count, name);
		count += kind === "bot" ? 6 : 1;
	}
	if (
		!validHead ||
		poses.length !== count ||
		!poses.every((p) => Array.isArray(p) && p.length === 8 && p.every((n) => Number.isFinite(n) && Math.abs(n) <= 1000))
	)
		return false;
	// Older blueprints have no actor data.
	if (data.actors !== undefined) {
		if (!Array.isArray(data.actors) || data.actors.length > actors.size) return false;
		for (const a of data.actors) {
			const kind = actors.get(a?.index);
			if (!kind || !validLife(a, kind)) return false;
			actors.delete(a.index);
		}
	}
	return links.every((pair) => Array.isArray(pair) && pair.length === 2 && pair.every((i) => Number.isInteger(i) && i >= 0 && i < count));
}

function validLife(a: Life, kind: string) {
	return (
		[a.ko, a.rise, a.attack, a.walk, a.stride].every((n) => n === undefined || (Number.isFinite(n) && n >= 0)) &&
		(a.ko ?? 0) <= (kind === "windigo" ? 0 : 5) &&
		(a.rise ?? 0) <= 0.75 &&
		(a.attack ?? 0) <= 0.68 &&
		(a.walk ?? 0) <= 1 &&
		(a.stride ?? 0) <= 1.2 &&
		gear.includes(a.gear) &&
		(a.gear === "bare" || canEquip(kind)) &&
		["", "uranium", "radium"].includes(a.form) &&
		[a.remaining, a.swing, a.wait, a.clock].every((n) => Number.isFinite(n) && n >= 0) &&
		a.swing <= 0.3 &&
		a.remaining <= 6 &&
		a.wait <= 1.25 &&
		a.clock < 10 &&
		(a.clock < 7 || kind === "cat" || kind === "rabbit") &&
		Math.abs(a.facing) === 1 &&
		Number.isFinite(a.facing)
	);
}
export function parseBuild(raw: string) {
	if (raw.length > 65536) return;
	const data: Build = JSON.parse(raw);
	if (!data || !validate(data)) return;
	return data;
}

export function restore(game: Game, data: Build) {
	game.clear();
	let floor = 0;
	for (const kind of data.kinds) game.spawn(kind, 0, 0, 0, kind === "floor" ? data.floors?.[floor++] : undefined);
	const parts = [...game.parts.values()];
	for (const [i, p] of parts.entries()) {
		const [x, y, angle, vx, vy, spin, fuse, until] = data.poses[i]!;
		p.body.setTranslation({ x, y }, true);
		p.body.setRotation(angle, true);
		p.body.setLinvel({ x: vx, y: vy }, true);
		p.body.setAngvel(spin, true);
		p.fuse = fuse < 0 ? Infinity : fuse;
		p.until = until;
	}
	for (const { index, gear, form, remaining, clock, wait, swing, facing, ko, rise = 0, attack = 0, walk = 0, stride = 0 } of data.actors ??
		[]) {
		const p = parts[index]!;
		p.life = { gear, form, remaining, clock, wait, swing, facing, ko: 0, rise, attack, walk, stride };
		if (ko) knockout(p, ko);
		if (form === "radium") p.body.setGravityScale(0.35, true);
	}
	game.held = parts[data.held];
	game.held?.body.setBodyType(R.RigidBodyType.Fixed, true);
	game.bounds(game.width, game.height);
	game.world.propagateModifiedBodyPositionsToColliders();
	for (const [a, b] of data.links) {
		game.link(parts[a]!);
		game.link(parts[b]!);
	}
	game.world.gravity.y = data.gravity;
	game.score = data.score;
	game.combo = data.combo;
	game.last = -data.elapsed;
	game.crane.position.y = game.height + 4;
	game.sync(0);
	return data.speed;
}
