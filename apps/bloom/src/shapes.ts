export type Part = { d: string; height: number; layer: number; ink?: string };
export const part = (d: string, layer = 1, height = layer * 24): Part => ({ d, layer, height });
export const mirror = (d: string) => d.replace(/(\d+) (\d+)/g, (_, x, y) => `${1000 - Number(x)} ${y}`);
export function round(x: number, y: number, r: number) {
	return `M${x - r} ${y} C${x - r} ${y - Math.round(1.33 * r)} ${x + r} ${y - Math.round(1.33 * r)} ${x + r} ${y} C${x + r} ${y + Math.round(1.33 * r)} ${x - r} ${y + Math.round(1.33 * r)} ${x - r} ${y}Z`;
}
