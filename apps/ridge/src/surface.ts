import type { Ride } from "./ride.ts";

type Trail = Ride["trail"];
export const deckLength = 4.5;
export const dropOffset = 1.6;
export const dropHalfWidth = 0.53;
// Convert the existing steering and collision coordinates to metres. The same
// conversion keeps the bike, ghosts, gates and obstacles on their original lines.
export const across = (offset: number) => offset * 0.52;
function smooth(x: number, lo: number, hi: number) {
	const u = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
	return u * u * (3 - 2 * u);
}

export function profile(t: Trail, d: number) {
	const phase = t.seed;
	// Ease into the traverse from an open start pad. The menu camera sits uphill.
	const approach = smooth(d, 0, 10);
	const garden = smooth(d, 180, 205) * (1 - smooth(d, 365, 390));
	let line = 0.14 * Math.sin(0.43 * d + phase) + 0.1 * Math.sin(0.83 * d);
	let apron = 0;
	let deck = 0;
	for (const f of t.features) {
		const gap = d - f.d;
		if (gap < -17) break;
		if (gap > 51) continue;
		const gate = 1 - smooth(Math.abs(gap), 0, 16);
		line += gate * (across(f.x) * 0.84 - line);
		if (f.obstacle === "clear") continue;
		const ramp = f.obstacle === "ramp";
		if (ramp) deck = Math.max(deck, 1 - smooth(Math.abs(gap - 30 + deckLength / 2), deckLength / 2, 4));
		const weight = 1 - smooth(Math.abs(gap - 30), ramp ? 5 : 2, 16);
		// Bend around the obstructed side and open up at takeoffs and landings.
		line += weight * (across(f.side * (ramp ? 1.35 : -1.64)) - line);
		apron = Math.max(apron, weight * (ramp ? 0.45 : 0.22), ramp ? 0.32 * (1 - smooth(Math.abs(gap - 44), 0, 7)) : 0);
	}
	const width = 0.78 + (1 - approach) * 0.45 + garden * 0.19 + apron + 0.1 * Math.sin(0.24 * d + phase) + 0.07 * Math.sin(1.27 * d);
	const left = width + 0.09 * Math.sin(2.4 * d + phase);
	const right = width + 0.1 * Math.cos(1.89 * d + phase);
	const drop = t.drops.find((f) => d > f.d - 17 && d < f.d + 31);
	const gap = drop ? d - drop.d : 0;
	// Leave room for a fast rider to touch down before the two paths converge.
	const split = drop ? smooth(gap, -17, -5) * (1 - smooth(gap, 21, 31)) : 0;
	const alternate = drop ? line + (drop.side * dropOffset - line) * split : line;
	const lip = split * 0.65 * smooth(gap, -12, -1) * (1 - smooth(gap, 0, 1.6));
	const half = dropHalfWidth + 0.18 * smooth(gap, 3, 14);
	const aspect = Math.cos(phase * 0.07) > 0 ? 1 : -1;
	const slope = aspect * (0.69 + 0.23 * Math.sin(d * 0.047 + phase) + 0.13 * Math.cos(d * 0.17)) * approach;
	const bed = d < 0 ? t.y(0) - d * 0.11 : t.y(d),
		bank = t.bank(d);
	// A shallow wheel groove blends into a broken shoulder. Keep the climb and
	// drop gentle within steering range and expose the hillside beyond it.
	function ground(x: number) {
		const u = x - line;
		const edge = Math.abs(u) - (u < 0 ? left : right);
		const rim = smooth(edge, -0.24, 0.48);
		const outside = Math.max(0, Math.abs(x) - 2.35);
		const cross = slope * x;
		const rough = 0.061 * Math.sin(d * 1.37 + x * 2.3) + 0.052 * Math.cos(d * 0.72 - x * 4.9);
		const bluff = (t.biome === "Sedona" ? 1.38 : 1) * (1 + garden * 0.38);
		const hillside =
			outside *
			((slope * Math.sign(x) * (cross < 0 ? 1.14 : 0.84) * bluff) / (1 + outside * 0.025) +
				0.13 * approach * Math.sin(x * 0.68 + d * 0.13) -
				0.014 * outside);
		// A short stone shelf lifts one line above the ordinary trail. Both
		// treads taper back together on the same continuous terrain mesh.
		const branch = split * (1 - smooth(Math.abs(x - alternate), half - 0.12, half + 0.24));
		const rut = -0.055 * Math.exp(-24 * u * u);
		return (
			bed +
			approach * (0.056 * cross + (1 - deck) * (branch * lip + (1 - branch) * (rut + rim * (0.09 + 0.048 * cross + rough)))) +
			hillside +
			(1 - deck) * 0.106 * Math.min(2.45, Math.max(0, -x * bank)) ** 2
		);
	}
	return { line, left, right, ground, drop, alternate, split, half, lip };
}
export function groundAt(t: Trail, d: number, x: number) {
	return profile(t, d).ground(x);
}
export function groundPitch(t: Trail, d: number, x: number) {
	return (groundAt(t, d + 0.6, x) - groundAt(t, d - 0.6, x)) / 1.2;
}
