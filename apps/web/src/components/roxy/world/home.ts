import { type Home, ROOM } from "@jade/core/roxy";
import { canvasTexture, tint } from "./stage.tsx";

/** The kid's own wallpapers and floors, drawn in code: for the decorating room and the cloud loft. */

export const WALL_H = 3;

export function wallpaper(pattern: Home["wall"]["pattern"], c1: string, tile: [number, number] = [ROOM.w / 1.5, WALL_H / 1.5]) {
	const base = tint(c1, 0.55);
	const ink = tint(c1, 0.15);
	return canvasTexture(
		128,
		128,
		(ctx) => {
			ctx.fillStyle = base;
			ctx.fillRect(0, 0, 128, 128);
			ctx.fillStyle = ink;
			if (pattern === "stripes") for (let x = 0; x < 128; x += 32) ctx.fillRect(x, 0, 14, 128);
			if (pattern === "dots")
				for (const [x, y] of [
					[32, 32],
					[96, 96],
				] as const) {
					ctx.beginPath();
					ctx.arc(x, y, 9, 0, Math.PI * 2);
					ctx.fill();
				}
			if (pattern === "stars" || pattern === "hearts") {
				ctx.font = "44px sans-serif";
				ctx.textAlign = "center";
				ctx.textBaseline = "middle";
				// Plain shapes, drawn as paths so no emoji or font is needed.
				const shape = (x: number, y: number, r: number) => {
					ctx.beginPath();
					if (pattern === "stars") {
						for (let i = 0; i < 10; i++) {
							const a = (Math.PI / 5) * i - Math.PI / 2;
							const rr = i % 2 === 0 ? r : r * 0.45;
							ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
						}
					} else {
						ctx.moveTo(x, y + r * 0.9);
						ctx.bezierCurveTo(x - r * 1.4, y, x - r * 0.9, y - r * 1.1, x, y - r * 0.35);
						ctx.bezierCurveTo(x + r * 0.9, y - r * 1.1, x + r * 1.4, y, x, y + r * 0.9);
					}
					ctx.closePath();
					ctx.fill();
				};
				shape(32, 32, 14);
				shape(96, 96, 14);
			}
		},
		tile,
	);
}

export function flooring(style: Home["floor"]["style"], c1?: string) {
	return canvasTexture(
		256,
		256,
		(ctx) => {
			if (style === "checker") {
				for (let y = 0; y < 2; y++)
					for (let x = 0; x < 2; x++) {
						ctx.fillStyle = (x + y) % 2 ? "#f6f1e7" : "#9ccfc0";
						ctx.fillRect(x * 128, y * 128, 128, 128);
					}
				return;
			}
			if (style === "carpet") {
				ctx.fillStyle = tint(c1 ?? "#8a5bd1", 0.35);
				ctx.fillRect(0, 0, 256, 256);
				ctx.fillStyle = "rgba(255,255,255,0.12)";
				for (let i = 0; i < 300; i++) ctx.fillRect((i * 73) % 256, (i * 151) % 256, 2, 2);
				return;
			}
			const [a, b] = style === "darkwood" ? ["#9c6b3f", "#8a5c33"] : ["#e2b27a", "#d6a46c"];
			for (let row = 0; row < 4; row++) {
				ctx.fillStyle = row % 2 ? a : b;
				ctx.fillRect(0, row * 64, 256, 64);
				ctx.fillStyle = "rgba(60,30,10,0.25)";
				ctx.fillRect(0, row * 64, 256, 2);
				ctx.fillRect(((row * 97) % 200) + 30, row * 64, 2, 64);
			}
		},
		[ROOM.w / 2, ROOM.d / 2],
	);
}
