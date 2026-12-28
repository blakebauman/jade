import type { snapshot } from "./build";
import { dimensions } from "./game";

// Diagram of the saved chamber in world coordinates, independent of the live camera.
export function drawPlan(canvas: HTMLCanvasElement, { poses, links, kinds }: ReturnType<typeof snapshot>) {
	const ctx = canvas.getContext("2d")!;
	ctx.clearRect(0, 0, canvas.width, canvas.height);
	const w = Math.max(9, ...poses.map((p) => Math.abs(p[0]) + 1.6));
	const h = Math.max(5, ...poses.map((p) => p[1] + 1.6));
	const scale = Math.min(canvas.width / (2 * w), (canvas.height - 10) / h);
	ctx.save();
	ctx.translate(canvas.width / 2, canvas.height - 8);
	ctx.scale(scale, -scale);
	ctx.strokeStyle = "#c0ff38";
	ctx.lineWidth = 3 / scale;
	for (const [a, b] of links) {
		ctx.beginPath();
		ctx.moveTo(poses[a]![0], poses[a]![1]);
		ctx.lineTo(poses[b]![0], poses[b]![1]);
		ctx.stroke();
	}
	let i = 0;
	for (const kind of kinds) {
		for (let j = 0; j < (kind === "bot" ? 6 : 1); j++) {
			const [x, y, r] = poses[i++]!;
			ctx.save();
			ctx.translate(x, y);
			ctx.rotate(r);
			ctx.fillStyle = kind === "bot" ? "#c0ff38" : "#f4f8ff";
			if (kind === "bomb" || kind === "wheel" || kind === "ball") {
				ctx.beginPath();
				ctx.arc(0, 0, kind === "bomb" ? 0.4 : kind === "ball" ? 0.5 : 0.6, 0, 2 * Math.PI);
				ctx.stroke();
			} else {
				const [width, height] = dimensions(kind === "bot" ? (j === 0 ? "torso" : j === 1 ? "head" : j < 4 ? "leg" : "arm") : kind);
				ctx.fillRect(-width / 2, -height / 2, width, height);
			}
			ctx.restore();
		}
	}
	ctx.restore();
}
