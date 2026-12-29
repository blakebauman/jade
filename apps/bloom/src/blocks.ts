import type { Stroke } from "./paint.ts";

export const gridSpec = { margin: 60, step: 110, side: 8 } as const;
export const heights = { Auto: 0, Low: 24, Medium: 84, High: 162 } as const;
export type BlockLevel = keyof typeof heights;

// Sample the middle of each interval between grid crossings. A diagonal passing
// exactly through a corner visits two cells, never a pair of extra edge neighbors.
export function extendBlocks(s: Stroke, from: number[], to: number[], idAt: (x: number, y: number) => number) {
	const cells = s.cells;
	if (!cells) return;
	const x = from[0]!,
		y = from[1]!,
		dx = to[0]! - x,
		dy = to[1]! - y;
	const times = [0, 1];
	for (let k = 0; k <= gridSpec.side; k++) {
		const edge = gridSpec.margin + k * gridSpec.step;
		for (const t of [(edge - x) / dx, (edge - y) / dy]) if (t > 0 && t < 1) times.push(t);
	}
	times.sort((a, b) => a - b);
	const add = (t: number) => {
		const px = x + dx * t,
			py = y + dy * t;
		const id = idAt(px, py);
		if (!id || cells.includes(id)) return;
		cells.push(id);
		s.points.push([px, py, 1]);
	};
	for (let i = 1; i < times.length; i++) {
		const a = times[i - 1]!,
			b = times[i]!;
		if (a !== b) add((a + b) / 2);
	}
	add(1);
}
