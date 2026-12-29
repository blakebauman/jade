import type { Engine } from "./engine.ts";
import { N } from "./pages.ts";
import type { Stroke } from "./paint.ts";
import { palettes } from "./palettes.ts";

function interiorPoints(g: Engine) {
	// Choose an interior texel even for small or thin cutouts. Use a two-pass
	// distance transform so touch rounding cannot send the bot to a neighbor.
	const pixels = g.data.pixels;
	const distance = new Uint16Array(N * N);
	const centers = new Uint32Array(g.parts.length + 1);
	for (let i = 0; i < pixels.length; i++) {
		const id = pixels[i];
		if (!id) continue;
		distance[i] = 1 + Math.min(i % N && pixels[i - 1] === id ? distance[i - 1]! : 0, pixels[i - N] === id ? distance[i - N]! : 0);
	}
	for (let i = pixels.length - 1; i >= 0; i--) {
		const id = pixels[i]!;
		if (!id) continue;
		distance[i] = Math.min(
			distance[i]!,
			1 + Math.min((i + 1) % N && pixels[i + 1] === id ? distance[i + 1]! : 0, pixels[i + N] === id ? distance[i + N]! : 0),
		);
		if (distance[i]! > distance[centers[id]!]!) centers[id] = i;
	}
	return g.parts.map((_, i) => {
		const index = centers[i + 1]!;
		return [Math.round((((index % N) + 0.5) * 1000) / N), Math.round(((Math.floor(index / N) + 0.5) * 1000) / N), 1];
	});
}
export function hooks(g: Engine, show: (v: boolean) => void) {
	let centers: number[][] | undefined;
	const points = () => (centers ??= interiorPoints(g));
	window.__THREE_GAME_TEST_HOOKS__ = {
		seed(n) {
			g.seed = n;
		},
		hideDebugUi() {},
		setPausedForScreenshot(v) {
			g.paused = v;
		},
		setReducedMotion(v) {
			g.reduced = v;
		},
		setState(state) {
			if (!["active-play", "mid-pop", "complete"].includes(state)) throw Error("Unknown state");
			const colors = [6, 0, 1, 4, 2, 2, 4, 6, 0, 1, 4, 2, 2, 4, 8];
			const log: Stroke[] = points().map((p, i) => ({
				id: i + 1,
				tool: "Fill",
				size: 25,
				lock: true,
				points: [p],
				up: [i + 1],
				color: palettes["Flower market"]![colors[i] ?? 0]!,
			}));
			g.play(log.slice(0, state === "complete" ? log.length : state === "mid-pop" ? 10 : 9));
			g.view(state === "complete");
			show(state === "complete");
			if (state === "mid-pop") {
				g.reduced = false;
				g.pop(10, 0.31);
			}
			return { state };
		},
		get points() {
			return points();
		},
		inspect(id) {
			const bytes = g.read();
			let out = 0,
				total = 0,
				hash = 0;
			for (let j = 0; j < bytes.length; j++) hash = (Math.imul(hash, 31) + bytes[j]!) | 0;
			for (let i = 0; i < N * N; i++)
				if (bytes[4 * i + 3]) {
					total++;
					if (g.data.pixels[(N - 1 - Math.floor(i / N)) * N + (i % N)] !== id) out++;
				}
			return { out, total, hash };
		},
	};
}
