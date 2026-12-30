import { FURNITURE_BY_ID, footprint, type Home } from "./home.ts";
import type { SkyPlaceId } from "./things.ts";
import type { Block2, PlaceKit, Seat, Spot2, Surface, Vec, World } from "./world.ts";
import { PLACE_KIT } from "./world.ts";

/**
 * The cloud loft is the kid's own home: its furniture is where they put it, so where people can sit and things can
 * stand comes from the saved home rather than a fixed list. Measured to match the furniture's shapes in the web app.
 */

type Sit = readonly [x: number, y: number, z: number, pose: Seat["pose"], where?: string];
const SITS: Record<string, readonly Sit[]> = {
	bed: [[0, 0.72, 0, "lie"]],
	bunkbed: [
		[0, 0.72, 0, "lie", "bottom"],
		[0, 1.87, 0, "lie", "top"],
	],
	sofa: [
		[-0.85, 0.58, 0.1, "sit", "left"],
		[0, 0.58, 0.1, "sit", "middle"],
		[0.85, 0.58, 0.1, "sit", "right"],
	],
	armchair: [[0, 0.5, 0.08, "sit"]],
	beanbag: [[0, 0.52, 0, "sit"]],
	chair: [[0, 0.52, 0.02, "sit"]],
	bike: [[0, 1.02, -0.35, "ride"]],
};
/** Flat tops, as [x0, z0, x1, z1, y] about the middle of the piece. */
const TOPS: Record<string, readonly [number, number, number, number, number]> = {
	dresser: [-0.9, -0.33, 0.9, 0.33, 0.96],
	table: [-0.6, -0.6, 0.6, 0.6, 0.8],
	desk: [-0.9, -0.36, -0.15, 0.36, 0.8],
	piano: [-0.9, -0.34, 0.9, 0.2, 1.06],
};

const PAD = 0.3;
const round = (n: number) => Math.round(n * 100) / 100;
const hits = (b: Block2, at: Spot2, pad = PAD) => at.x > b.x0 - pad && at.x < b.x1 + pad && at.z > b.z0 - pad && at.z < b.z1 + pad;

/** The open floor nearest a spot. A room packed wall to wall has none: then it's the spot itself. */
export function openFloor(kit: Pick<PlaceKit, "area" | "blocks">, near: Spot2, taken: readonly Spot2[] = []): Spot2 {
	const blocks = kit.blocks ?? [];
	const free = (s: Spot2, pad: number) =>
		!blocks.some((b) => hits(b, s, pad)) && taken.every((t) => Math.hypot(t.x - s.x, t.z - s.z) > 0.7);
	if (free(near, PAD)) return near;
	for (const pad of [PAD, 0.05]) {
		let best: Spot2 | null = null;
		let off = Number.POSITIVE_INFINITY;
		for (let x = 0.5; x <= kit.area.w - 0.5; x += 0.25)
			for (let z = 0.6; z <= kit.area.d - 0.4; z += 0.25) {
				const d = Math.hypot(x - near.x, z - near.z);
				if (d < off && free({ x, z }, pad)) {
					best = { x: round(x), z: round(z) };
					off = d;
				}
			}
		if (best) return best;
	}
	return near;
}

export function loftKit(home: Home): PlaceKit {
	const base = PLACE_KIT.loft;
	const seats: Seat[] = [];
	const surfaces: Surface[] = [...base.surfaces];
	const blocks: Block2[] = [];
	for (const p of home.items) {
		const item = FURNITURE_BY_ID.get(p.item);
		if (item?.kind !== "floor") continue;
		const f = footprint(p, item);
		const cx = f.x0 + f.w / 2;
		const cz = f.z0 + f.d / 2;
		blocks.push({ x0: f.x0, z0: f.z0, x1: f.x0 + f.w, z1: f.z0 + f.d });
		const face = (-p.rot * Math.PI) / 2;
		const turn = (x: number, z: number): Spot2 => ({
			x: round(cx + x * Math.cos(face) + z * Math.sin(face)),
			z: round(cz - x * Math.sin(face) + z * Math.cos(face)),
		});
		SITS[p.item]?.forEach(([x, y, z, pose, where], i) => {
			seats.push({ id: `h:${p.uid}:${i}`, label: where ? `${item.label}, ${where}` : item.label, ...turn(x, z), y, face, pose });
		});
		const t = TOPS[p.item];
		if (t) {
			const a = turn(t[0], t[1]);
			const b = turn(t[2], t[3]);
			surfaces.push({
				id: `h:${p.uid}`,
				label: `the ${item.label.toLowerCase()}`,
				x0: Math.min(a.x, b.x),
				z0: Math.min(a.z, b.z),
				x1: Math.max(a.x, b.x),
				z1: Math.max(a.z, b.z),
				y: t[4],
			});
		}
	}
	const start = openFloor({ area: base.area, blocks }, base.start);
	const out = openFloor({ area: base.area, blocks }, base.machine.out, [start]);
	return { ...base, seats, surfaces, blocks, start, machine: { in: base.machine.in, out: { ...out, y: 0 } } };
}

/**
 * After furniture has moved: anyone whose seat has gone stands up, and anything left in mid-air or inside a wardrobe
 * comes out onto open floor. Nothing is ever lost. The same world back when everything's already fine.
 */
export function settle(w: World, place: SkyPlaceId, kit: PlaceKit): World {
	const here = w.places[place];
	const inBlock = (at: Spot2) => at.x >= 0 && (kit.blocks ?? []).some((b) => hits(b, at, 0));
	const standing: Spot2[] = [];
	const actors = here.actors.map((a) => {
		if ("seat" in a.at) {
			const { seat } = a.at;
			if (kit.seats.some((s) => s.id === seat)) return a;
		} else if (!inBlock(a.at)) {
			standing.push(a.at);
			return a;
		}
		const at = openFloor(kit, "seat" in a.at ? kit.start : a.at, standing);
		standing.push(at);
		return { ...a, at };
	});
	const things = here.things.map((t) => {
		if (!("x" in t.at)) return t;
		const at: Vec = t.at;
		if (at.y > 0.05) {
			const on = kit.surfaces.some(
				(s) => Math.abs(s.y - at.y) < 0.1 && at.x >= s.x0 - 0.2 && at.x <= s.x1 + 0.2 && at.z >= s.z0 - 0.2 && at.z <= s.z1 + 0.2,
			);
			if (on) return t;
		} else if (!inBlock(at)) return t;
		return { ...t, at: { ...openFloor(kit, at), y: 0 } };
	});
	if (actors.every((a, i) => a === here.actors[i]) && things.every((t, i) => t === here.things[i])) return w;
	return { ...w, places: { ...w.places, [place]: { ...here, actors, things } } };
}
