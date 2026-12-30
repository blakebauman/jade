import { type Actor, openFloor, type PlaceKit, THING, type Vec } from "@jade/core/roxy";

/**
 * Picking up and putting down, as plain geometry: which thing a finger touched, and where what's in the hand would
 * land. A small finger is never exact, so both reach further than what's drawn.
 */

export type Ray = { o: Vec; d: Vec };

/** How big people are in the sky city, against the studio's model (whose hips are 1 up and whose head is at 2.2). */
export const PERSON = 0.8;
export const HIP = PERSON;
/** The parts of someone standing, from the floor. */
const HEAD_FROM = 1.36;
const TALL = 2.15;
const PET_TALL = 0.75;

/** Someone in the room, as drawn: where their feet would be, and whether they're lying down. */
export type Body = { uid: string; x: number; y: number; z: number; pet: boolean; lying?: boolean };

export type Landing =
	| { kind: "person"; uid: string; do: "hold" | "eat" | "wear"; at: Vec }
	| { kind: "machine"; at: Vec }
	| { kind: "seat"; seat: string; at: Vec }
	| { kind: "surface"; at: Vec }
	| { kind: "floor"; at: Vec };

const at = (r: Ray, t: number): Vec => ({ x: r.o.x + r.d.x * t, y: r.o.y + r.d.y * t, z: r.o.z + r.d.z * t });

/** How near the ray passes to an upright line from `y0` to `y1`: the distance, how far up, and how far along the ray. */
export function nearUpright(r: Ray, x: number, z: number, y0: number, y1: number) {
	// Closest in plan first, then held to the line's ends.
	const dd = r.d.x * r.d.x + r.d.z * r.d.z;
	let t = dd > 1e-9 ? ((x - r.o.x) * r.d.x + (z - r.o.z) * r.d.z) / dd : 0;
	let up = Math.min(y1, Math.max(y0, r.o.y + r.d.y * t));
	const full = dd + r.d.y * r.d.y;
	t = ((x - r.o.x) * r.d.x + (up - r.o.y) * r.d.y + (z - r.o.z) * r.d.z) / full;
	up = Math.min(y1, Math.max(y0, r.o.y + r.d.y * t));
	const p = at(r, t);
	return { off: Math.hypot(p.x - x, p.y - up, p.z - z), up, t };
}

const PERSON_REACH = 0.55;
const MACHINE_REACH = 0.85;
const SEAT_REACH = 0.8;
/** How far past a table's edge still counts as on it. */
const LIP = 0.16;
const INSET = 0.12;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** What's being carried: a thing (by kind), or someone. */
export type Held = { kind: "thing"; thing: string } | { kind: "actor"; uid: string; pet: boolean };

/**
 * Where what's held would land if it were let go now. There's always somewhere: past the edges of the room it's the
 * nearest bit of floor, so nothing can be dropped out of the world.
 */
export function landing(ray: Ray, kit: PlaceKit, bodies: readonly Body[], held: Held, open: boolean, machineFull = false): Landing {
	if (held.kind === "thing") {
		const use = THING.get(held.thing)?.use;
		let best: { off: number; body: Body; up: number } | null = null;
		for (const b of bodies) {
			const tall = b.pet || b.lying ? PET_TALL : TALL;
			const n = nearUpright(ray, b.x, b.z, b.y + 0.2, b.y + tall);
			if (n.t > 0 && n.off < PERSON_REACH && (!best || n.off < best.off)) best = { off: n.off, body: b, up: n.up - b.y };
		}
		const eats = use === "eat" || use === "drink";
		if (best && (!best.body.pet || eats)) {
			const { body, up } = best;
			const head = body.pet || body.lying || up > HEAD_FROM;
			const y = body.y + (body.pet || body.lying ? 0.5 : head ? 1.7 : 1.05);
			return {
				kind: "person",
				uid: body.uid,
				do: head && eats ? "eat" : head && use === "wear" ? "wear" : "hold",
				at: { x: body.x, y, z: body.z },
			};
		}
		const m = kit.machine.in;
		if (!machineFull && nearUpright(ray, m.x, m.z, m.y - 0.6, m.y + 0.2).off < MACHINE_REACH) return { kind: "machine", at: m };
	} else {
		let best: { off: number; id: string; at: Vec } | null = null;
		for (const s of kit.seats) {
			const { off } = nearUpright(ray, s.x, s.z, s.y, s.y + 0.9);
			if (off < SEAT_REACH && (!best || off < best.off)) best = { off, id: s.id, at: { x: s.x, y: s.y, z: s.z } };
		}
		if (best) return { kind: "seat", seat: best.id, at: best.at };
	}

	const plane = (y: number) => (ray.d.y < -1e-6 ? (y - ray.o.y) / ray.d.y : Number.POSITIVE_INFINITY);
	if (held.kind === "thing") {
		let near: { t: number; at: Vec } | null = null;
		for (const s of kit.surfaces) {
			if (s.secret || s.y <= 0) continue;
			const t = plane(s.y);
			if (!Number.isFinite(t)) continue;
			const p = at(ray, t);
			if (p.x < s.x0 - LIP || p.x > s.x1 + LIP || p.z < s.z0 - LIP || p.z > s.z1 + LIP) continue;
			if (near && near.t < t) continue;
			near = { t, at: { x: clamp(p.x, s.x0 + INSET, s.x1 - INSET), y: s.y, z: clamp(p.z, s.z0 + INSET, s.z1 - INSET) } };
		}
		if (near) return { kind: "surface", at: near.at };
	}

	const t = plane(0);
	// Looking up past the walls: straight down from where it meets the back of the room.
	const p = Number.isFinite(t) ? at(ray, t) : { x: ray.o.x, y: 0, z: 0 };
	const nook = kit.surfaces.find((s) => s.secret);
	if (open && nook && p.x < 0 && p.x > nook.x0 - 0.4 && p.z > nook.z0 - 0.3 && p.z < nook.z1 + 0.3)
		return { kind: "floor", at: { x: clamp(p.x, nook.x0 + 0.2, nook.x1), y: 0, z: clamp(p.z, nook.z0 + 0.2, nook.z1 - 0.2) } };
	return { kind: "floor", at: clearOf(kit, { x: clamp(p.x, 0.4, kit.area.w - 0.4), y: 0, z: clamp(p.z, 0.5, kit.area.d - 0.4) }) };
}

/** Out from under a counter or a table: the nearest open floor to a spot that's inside one. */
export function clearOf(kit: PlaceKit, spot: Vec, pad = 0.12): Vec {
	if (kit.blocks?.some((b) => spot.x > b.x0 && spot.x < b.x1 && spot.z > b.z0 && spot.z < b.z1))
		return { ...openFloor(kit, spot), y: spot.y };
	for (const s of kit.surfaces) {
		// Wall shelves are over their floor, not on it.
		if (s.secret || s.y > 1.5 || s.y <= 0) continue;
		const { x0, x1, z0, z1 } = { x0: s.x0 - pad, x1: s.x1 + pad, z0: s.z0 - pad, z1: s.z1 + pad };
		if (spot.x <= x0 || spot.x >= x1 || spot.z <= z0 || spot.z >= z1) continue;
		// Out the front if it can, where it can be seen; else the nearer side.
		if (z1 < kit.area.d - 0.4) return { ...spot, z: z1 };
		return { ...spot, x: spot.x - x0 < x1 - spot.x ? x0 : x1 };
	}
	return spot;
}

/** Something that can be picked up, as it is on screen: its middle, how big it looks (px), and which is in front. */
export type Target = {
	kind: "thing" | "actor";
	uid: string;
	x: number;
	y: number;
	r: number;
	depth: number;
	top?: { x: number; y: number };
};

/** The smallest a target is to a finger, and to a mouse. */
export const FINGER = 30;
export const MOUSE = 16;

/** What was touched: the nearest by how far off it is for its size. Things win over the people holding them. */
export function pick(x: number, y: number, targets: readonly Target[], reach: number): Target | null {
	let best: Target | null = null;
	let score = Number.POSITIVE_INFINITY;
	for (const t of targets) {
		const r = Math.max(t.r, reach);
		// People are tall: measured to the line from their feet to their head.
		let d = Math.hypot(x - t.x, y - t.y);
		if (t.top) {
			const dx = t.top.x - t.x;
			const dy = t.top.y - t.y;
			const k = clamp(((x - t.x) * dx + (y - t.y) * dy) / Math.max(1, dx * dx + dy * dy), 0, 1);
			d = Math.hypot(x - t.x - dx * k, y - t.y - dy * k);
		}
		if (d > r) continue;
		const s = d / r + (t.kind === "actor" ? 0.6 : 0) + t.depth * 0.001;
		if (s < score) {
			best = t;
			score = s;
		}
	}
	return best;
}

/** Where someone's feet are when they're put somewhere, before any easing. */
export function bodyOf(actor: Actor, kit: PlaceKit): Body {
	const pet = actor.who.kind === "pet";
	if (!("seat" in actor.at)) return { uid: actor.uid, x: actor.at.x, y: 0, z: actor.at.z, pet };
	const id = actor.at.seat;
	const s = kit.seats.find((o) => o.id === id);
	if (!s) return { uid: actor.uid, x: kit.start.x, y: 0, z: kit.start.z, pet };
	if (pet) return { uid: actor.uid, x: s.x, y: s.y, z: s.z, pet };
	if (s.pose === "lie") return { uid: actor.uid, x: s.x, y: s.y, z: s.z, pet, lying: true };
	return { uid: actor.uid, x: s.x, y: s.y - HIP + 0.1, z: s.z, pet };
}
