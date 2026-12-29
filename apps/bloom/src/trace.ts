import { type Part, part } from "./pages.ts";

// Work at a fixed scale so a camera roll image costs no more than a thumbnail.
// The graph joins immediate neighbors, keeping separate objects of the same color distinct.
type Edge = { a: number; b: number; cost: number };
function segment({ width, height, data }: ImageData, fine: boolean) {
	const n = width * height;
	const edges: Edge[] = [];
	const add = (a: number, b: number) => {
		const delta = (c: number) => data[a * 4 + c]! - data[b * 4 + c]!;
		edges.push({ a, b, cost: Math.hypot(delta(0), delta(1), delta(2)) });
	};
	for (let i = 0; i < n; i++) {
		if (i % width) add(i - 1, i);
		if (i >= width) add(i - width, i);
	}
	edges.sort((a, b) => a.cost - b.cost);
	const parent = Int32Array.from({ length: n }, (_, i) => i);
	const size = new Int32Array(n).fill(1);
	const roughness = new Float32Array(n);
	function root(i: number) {
		while (i !== parent[i]) {
			parent[i] = parent[parent[i]!]!;
			i = parent[i]!;
		}
		return i;
	}
	function join(a: number, b: number, cost: number) {
		if (size[a]! < size[b]!) [a, b] = [b, a];
		parent[b] = a;
		size[a]! += size[b]!;
		roughness[a] = cost;
	}
	// A region with high internal contrast can absorb a larger gradient.
	const limit = (i: number) => roughness[i]! + (fine ? 155 : 320) / size[i]!;
	for (const edge of edges) {
		const a = root(edge.a),
			b = root(edge.b);
		if (a !== b && edge.cost <= Math.min(limit(a), limit(b))) join(a, b, edge.cost);
	}
	// Merge specks along their least conspicuous boundary and bound the piece count.
	const minimum = Math.ceil(n / (fine ? 115 : 55));
	for (const edge of edges) {
		const a = root(edge.a),
			b = root(edge.b);
		if (a !== b && Math.min(size[a]!, size[b]!) < minimum) join(a, b, edge.cost);
	}
	const regions = new Set(parent.map(root));
	const max = fine ? 38 : 20;
	while (regions.size > max) {
		// Edges are sorted, so the first crossing is the gentlest merge for this piece.
		const smallest = [...regions].reduce((a, b) => (size[a]! <= size[b]! ? a : b));
		for (const edge of edges) {
			const a = root(edge.a),
				b = root(edge.b);
			if (a !== b && (a === smallest || b === smallest)) {
				join(a, b, edge.cost);
				regions.delete(root(a) === a ? b : a);
				break;
			}
		}
	}
	return parent.map(root);
}

type Point = { x: number; y: number };
function outline(loop: number[], stride: number, height: number, scale: number) {
	const w = stride - 1;
	const points = loop.map((i) => ({ x: i % stride, y: Math.floor(i / stride) }));
	// Smooth the pixel staircase before simplifying. Keep the outside border straight.
	const curve = points.map((p, i) => {
		if (p.x === 0 || p.y === 0 || p.x === w || p.y === height) return p;
		const before = points[(i + points.length - 2) % points.length]!,
			after = points[(i + 2) % points.length]!;
		return { x: (2 * p.x + before.x + after.x) / 4, y: (2 * p.y + before.y + after.y) / 4 };
	});
	curve.push(curve[0]!);
	const keep = new Set<number>([0]);
	const stack: [number, number][] = [[0, curve.length - 1]];
	while (stack.length) {
		const [start, end] = stack.pop()!;
		const a = curve[start]!,
			b = curve[end]!,
			dx = b.x - a.x,
			dy = b.y - a.y;
		let best = 0.68 * 0.68,
			split = -1;
		for (let i = start + 1; i < end; i++) {
			const point = curve[i]!,
				x = point.x - a.x,
				y = point.y - a.y;
			const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1)));
			const error = (x - t * dx) ** 2 + (y - t * dy) ** 2;
			if (error > best) {
				best = error;
				split = i;
			}
		}
		if (split !== -1) {
			keep.add(split);
			stack.push([start, split], [split, end]);
		}
	}
	const vertices = [...keep].sort((a, b) => a - b).map((i) => curve[i]!);
	const pair = ({ x, y }: Point) => `${Math.round(500 + (x - w / 2) * scale)} ${Math.round(500 + (y - height / 2) * scale)}`;
	return "M" + vertices.map(pair).join(" L") + "Z";
}

export function trace(image: ImageData, fine: boolean): Part[] {
	const { width, height } = image,
		stride = width + 1;
	const ids = segment(image, fine);
	// Clockwise cell edges cancel along shared interiors. Follow the remaining
	// edges around each cutout. Enclosed islands get their own higher cutout.
	const borders = new Map<number, Map<number, number[]>>();
	for (let i = 0; i < ids.length; i++) {
		const id = ids[i]!,
			x = i % width,
			corner = i + Math.floor(i / width);
		let edges = borders.get(id);
		if (!edges) {
			edges = new Map();
			borders.set(id, edges);
		}
		const edge = (a: number, b: number) => {
			const outgoing = edges.get(a) ?? [];
			outgoing.push(b);
			edges.set(a, outgoing);
		};
		if (ids[i - width] !== id) edge(corner, corner + 1);
		if (x === width - 1 || ids[i + 1] !== id) edge(corner + 1, corner + stride + 1);
		if (ids[i + width] !== id) edge(corner + stride + 1, corner + stride);
		if (x === 0 || ids[i - 1] !== id) edge(corner + stride, corner);
	}
	const contours = [];
	for (const edges of borders.values()) {
		let largest = 0,
			boundary: number[] = [];
		while (edges.size) {
			const first = edges.keys().next().value!;
			let v = first,
				area = 0;
			const loop = [];
			do {
				const choices = edges.get(v)!;
				const next = choices.pop()!;
				if (!choices.length) edges.delete(v);
				area += (v % stride) * (Math.floor(next / stride) - Math.floor(v / stride));
				loop.push(v);
				v = next;
			} while (v !== first);
			if (area > largest) {
				largest = area;
				boundary = loop;
			}
		}
		if (boundary.length) contours.push({ area: largest, d: outline(boundary, stride, height, 890 / Math.max(width, height)) });
	}
	if (contours.length < 2) throw Error("No boundaries");
	return contours.sort((a, b) => b.area - a.area).map(({ d }, i) => part(d, 1 + Math.floor((5 * i) / contours.length)));
}
