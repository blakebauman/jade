import { finish, type Ride, random } from "./ride.ts";
import { profile } from "./surface.ts";

type Point = [number, number, number];
type Triangle = (a: Point, b: Point, c: Point, tint: number, shade?: number) => void;

const layers = {
	Alpine: [0x504339, 0x725743, 0x917359, 0x645041, 0x7c9136],
	Autumn: [0x422b20, 0x744129, 0x985332, 0x6c3a23, 0xbe6325],
	Snowline: [0x435567, 0x728396, 0x98aab7, 0xb6d2dc, 0xeefaff],
	Sedona: [0x76301f, 0xb94b28, 0xe67c45, 0x92361f, 0xe8975d],
} as const;

// The exposed face is cut into the uphill shoulder beyond steering range.
// Keep its random stream independent of the trees, ramps and gate dressing.
export function verge(t: Ride["trail"], start: number, tri: Triangle) {
	const rng = random(t.seed * 137 + start);
	const desert = t.biome === "Sedona",
		snow = t.biome === "Snowline";
	const tones = layers[t.biome];
	for (let patch = 0; patch < 4; patch++) {
		const begin = start + patch * 12 + rng() * 2;
		if (begin < 4 || begin > finish - 15) continue;
		const garden = begin > 188 && begin < 360;
		const length = 5 + rng() * 6;
		const height = (0.65 + rng() * 1.08) * (garden ? 1.6 : desert ? 1.28 : 0.88);
		const bed = profile(t, begin);
		const side = bed.ground(5) > bed.ground(-5) ? 1 : -1;
		const setback = 2.78 + rng() * (garden ? 0.35 : 1.25);
		// Interrupt the seam with a fault instead of running a continuous stripe.
		const fault = 4 + Math.floor(rng() * 5);
		let last: Point[] = [];
		for (let j = 0; j <= 12; j++) {
			const d = begin + (length * j) / 12;
			const { ground } = profile(t, d);
			const toe = setback + 0.21 * Math.sin(j * 0.8 + begin) + rng() * 0.23 + (j >= fault ? 0.46 : 0);
			const y = ground(side * toe);
			const h = height * Math.sin((Math.PI * j) / 12) ** 0.58 * (0.72 + rng() * 0.49) * (j === fault ? 0.12 : 1);
			const shelf = 0.2 + rng() * 0.29;
			const seam = j < fault ? 0.47 : 0.31;
			const point = (dx: number, dy: number): Point => [t.x(d) + side * (toe + dx), y + dy, -d];
			const row = [
				point(0, -0.32),
				point(0.04, 0.19 * h),
				point(shelf, seam * h),
				point(shelf - 0.12, (seam + 0.09) * h),
				point(shelf + 0.18, h),
				point(1.95, -0.15),
			];
			if (j) {
				const light = 0.82 + rng() * 0.31;
				for (let k = 0; k < tones.length; k++) {
					tri(last[k]!, row[k]!, row[k + 1]!, tones[k]!, light);
					tri(last[k]!, row[k + 1]!, last[k + 1]!, tones[k]!, light * 1.04);
				}
			}
			last = row;
		}
	}
	// Small groups of folded leaves catch light at different angles. Keep the
	// spiky desert rosettes low enough to see through the outside of a bend.
	for (let i = 0; i < (snow ? 6 : 26); i++) {
		const d = start + rng() * 48;
		if (d < 4 || d > finish - 4) continue;
		const side = rng() < 0.5 ? 1 : -1;
		const bed = profile(t, d);
		const width = side < 0 ? bed.left : bed.right;
		const offset = bed.line + side * (width + 0.76 + rng() ** 2 * 2.7);
		if (bed.split > 0 && Math.abs(offset - bed.alternate) < bed.half + 0.76) continue;
		const x = t.x(d) + offset,
			y = bed.ground(offset) - 0.045;
		const size = 0.22 + rng() * 0.38;
		const tint = desert ? 0x679281 : snow ? 0x466758 : t.biome === "Autumn" ? 0xbe5224 : 0x488032;
		for (let j = 0; j < 10; j++) {
			const angle = j * 2.4 + d,
				dx = Math.sin(angle),
				dz = Math.cos(angle);
			const point = (r: number, h: number, w: number): Point => [x + size * (r * dx - w * dz), y + size * h, -d + size * (r * dz + w * dx)];
			const a = point(0, 0, 0),
				b = point(0.37, 0.57, 0.14),
				c = point(0.37, 0.57, -0.14);
			const tip = point(0.52 + rng() * 0.44, desert ? 0.75 + rng() * 0.72 : 0.24 + rng() * 0.61, 0);
			tri(a, b, tip, tint, 0.7 + rng() * 0.27);
			tri(a, tip, c, tint, 1.08 + rng() * 0.51);
		}
	}
}
