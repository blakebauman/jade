// Orthogonal transforms about the middle of the sheet. The same basis also
// orients the marker nib, so a reflected stroke has a reflected chisel tip.
type Basis = readonly [number, number, number, number];
function radial(n: number, mirrored = false) {
	const result: Basis[] = [];
	for (let i = 0; i < n; i++) {
		const angle = (i * 2 * Math.PI) / n;
		const c = +Math.cos(angle).toFixed(12),
			s = +Math.sin(angle).toFixed(12);
		result.push([c, -s, s, c]);
		if (mirrored) result.push([-c, -s, -s, c]);
	}
	return result;
}
export const patterns = {
	off: { name: "Off", bases: radial(1), axes: 0 },
	mirror: {
		name: "Left and right",
		bases: [
			[1, 0, 0, 1],
			[-1, 0, 0, 1],
		],
		axes: 1,
	},
	flip: {
		name: "Top and bottom",
		bases: [
			[1, 0, 0, 1],
			[1, 0, 0, -1],
		],
		axes: 1,
	},
	four: { name: "4 petals", bases: radial(4), axes: 2 },
	six: { name: "6 petals", bases: radial(6), axes: 3 },
	eight: { name: "8 petals", bases: radial(8), axes: 4 },
	kaleidoscope: { name: "Kaleidoscope", bases: radial(6, true), axes: 6 },
} as const satisfies Record<string, { name: string; bases: readonly Basis[]; axes: number }>;
export type Symmetry = keyof typeof patterns;
export const patternKeys = Object.keys(patterns) as Symmetry[];
