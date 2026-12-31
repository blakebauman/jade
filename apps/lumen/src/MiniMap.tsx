import { type PointerEvent, useEffect, useRef } from "react";
import type { Game } from "./game.ts";
import { type City, sectorOf } from "./sim/city.ts";
import { KIND, N, SIZE } from "./sim/data.ts";

/** How much of the round window the square bay fills: its corners are only hills and open water. */
const FILL = 0.84;
type Rgb = readonly [number, number, number];
const PAINT: Record<number, Rgb> = {
	[KIND.road]: [150, 168, 190],
	[KIND.homes]: [87, 239, 191],
	[KIND.shops]: [179, 155, 255],
	[KIND.works]: [205, 242, 78],
	[KIND.civic]: [236, 240, 246],
	[KIND.spire]: [255, 255, 255],
};

/** One dot for each square: what's built, brighter as it grows, with fires in pink. */
export function chart(c: City, out: Uint8ClampedArray) {
	for (let i = 0; i < SIZE; i++) {
		const own = c.land.includes(sectorOf(i));
		let [r, g, b]: Rgb = c.ground[i] ? (own ? [52, 92, 78] : [34, 58, 56]) : [24, 78, 118];
		const k = c.kind[i]!;
		const p = PAINT[k];
		if (p) {
			const grown = k >= KIND.homes && k <= KIND.works;
			const m = grown ? 0.4 + c.level[i]! * 0.12 : 1;
			[r, g, b] = [r + (p[0] - r) * m, g + (p[1] - g) * m, b + (p[2] - b) * m];
		}
		if (c.fire[i]) [r, g, b] = [255, 90, 176];
		out.set([r, g, b, 255], i * 4);
	}
}

/** The whole bay in a round window, turned to match the view. A tap or a drag goes there. */
export function MiniMap({ game, big }: { game: Game; big?: boolean }) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const disc = useRef<HTMLDivElement>(null);
	const seen = useRef<SVGPolygonElement>(null);
	useEffect(() => {
		const ctx = canvas.current!.getContext("2d")!;
		const image = ctx.createImageData(N, N);
		let raf = 0;
		let moved = -1;
		let drawn = 0;
		const loop = (now: number) => {
			raf = requestAnimationFrame(loop);
			const v = game.view;
			// The picture can be gone a frame before this stops.
			if (!v || !disc.current || !seen.current) return;
			if (now - drawn > 700) {
				drawn = now;
				chart(game.city, image.data);
				ctx.putImageData(image, 0, 0);
			}
			if (moved === v.rig.moved) return;
			moved = v.rig.moved;
			const el = v.renderer.domElement;
			const [w, h] = [el.clientWidth, el.clientHeight];
			// The far corners can look over the horizon, so they come down the screen until they meet the ground.
			const meet = (x: number) => {
				for (let y = 0.06; y < 0.9; y += 0.08) {
					const p = v.ground(x * w, y * h);
					if (p && Math.hypot(p.x - v.rig.now.x, p.z - v.rig.now.z) < N * 1.4) return p;
				}
				return null;
			};
			const at = [meet(0), meet(1), v.ground(w, h), v.ground(0, h)];
			disc.current.style.rotate = `${v.rig.now.turn}rad`;
			seen.current.setAttribute(
				"points",
				at.flatMap((p) => (p ? [`${(p.x + N / 2).toFixed(1)},${(p.z + N / 2).toFixed(1)}`] : [])).join(" "),
			);
		};
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	}, [game]);
	const go = (e: PointerEvent<HTMLElement>) => {
		const v = game.view;
		if (!v || (e.type === "pointermove" && !e.buttons)) return;
		if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
		const r = e.currentTarget.getBoundingClientRect();
		const k = N / (r.width * FILL);
		const [x, y] = [(e.clientX - r.left - r.width / 2) * k, (e.clientY - r.top - r.height / 2) * k];
		const t = -v.rig.now.turn;
		v.rig.fly({ x: x * Math.cos(t) - y * Math.sin(t), z: x * Math.sin(t) + y * Math.cos(t) });
	};
	return (
		<button
			type="button"
			className="lb-map"
			data-big={big || undefined}
			aria-label="Map of the bay. Tap a place to go there"
			title="Click a place to go there (M hides this)"
			// It never takes the focus from a click, or Space and the arrows would stop working the city.
			onMouseDown={(e) => e.preventDefault()}
			onPointerDown={go}
			onPointerMove={go}
			// From the keyboard there's no place to point at, so it goes home.
			onClick={(e) => e.detail === 0 && game.home()}
		>
			<div ref={disc} style={{ inset: `${(1 - FILL) * 50}%` }}>
				<canvas ref={canvas} width={N} height={N} />
				<svg viewBox={`0 0 ${N} ${N}`} aria-hidden>
					<polygon ref={seen} />
				</svg>
			</div>
		</button>
	);
}
