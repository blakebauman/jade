import type { Stroke } from "./paint.ts";

// Remap shared pigments together. Preserve relative brightness when changing palettes,
// and space a small set of source colors across the full range of the target palette.
function brightness(hex: string) {
	const rgb = Number.parseInt(hex.slice(1), 16);
	return 0.2126 * (rgb >> 16) + 0.7152 * ((rgb >> 8) & 255) + 0.0722 * (rgb & 255);
}
function tones(colors: string[]) {
	return [...new Set(colors)].sort((a, b) => brightness(a) - brightness(b));
}
export function swatches(palette: string[], shift: number) {
	const sorted = tones(palette);
	return sorted.map((_, index) => sorted[(index + shift) % sorted.length]!);
}
export function recolor(log: Stroke[], palette: string[], shift: number) {
	const painted = log.filter((s) => s.tool !== "Pop" && s.tool !== "Eraser");
	const source = tones(painted.flatMap((s) => (s.tool === "Fill" && s.end ? [s.color, s.end] : [s.color])));
	const target = swatches(palette, shift);
	const mapping = new Map(
		source.map((color, index) => {
			const slot = source.length === 1 ? Math.floor(target.length / 2) : Math.round((index * (target.length - 1)) / (source.length - 1));
			return [color, target[slot]!];
		}),
	);
	return log.map((s) => {
		if (s.tool === "Eraser" || s.tool === "Pop") return s;
		const copy = { ...s, color: mapping.get(s.color)! };
		if (s.tool === "Fill" && s.end) copy.end = mapping.get(s.end)!;
		return copy;
	});
}
