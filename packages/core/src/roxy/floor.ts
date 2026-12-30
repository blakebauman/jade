import type { Block2, PlaceKit, Spot2 } from "./world.ts";

const PAD = 0.3;
const round = (n: number) => Math.round(n * 100) / 100;
export const hits = (b: Block2, at: Spot2, pad = PAD) => at.x > b.x0 - pad && at.x < b.x1 + pad && at.z > b.z0 - pad && at.z < b.z1 + pad;

/** Everything standing on the floor: the furniture, and what's under each table and counter (wall shelves are over theirs). */
export const solid = (kit: PlaceKit): Block2[] => [...(kit.blocks ?? []), ...kit.surfaces.filter((s) => !s.secret && s.y > 0 && s.y < 1.5)];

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
