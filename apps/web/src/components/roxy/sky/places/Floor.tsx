import { FINISH } from "@jade/gloss";
import { useEffect, useMemo } from "react";
import { ToyMat } from "#/components/three/toy.tsx";
import { canvasTexture } from "../../world/stage.tsx";

/** What's underfoot, drawn in code and tiled. */
export type FloorKind = "terrazzo" | "grass" | "hex" | "boards" | "carpet" | "stripes";

function draw(kind: FloorKind, base: string, second: string, ctx: CanvasRenderingContext2D) {
	const S = 512;
	ctx.fillStyle = base;
	ctx.fillRect(0, 0, S, S);
	// The same scatter every time, wrapping at the edges so the tiles meet.
	let n = 7;
	const rand = () => {
		n = (n * 16807) % 2147483647;
		return n / 2147483647;
	};
	const wrap = (x: number, y: number, f: () => void) => {
		for (const dx of [-S, 0, S])
			for (const dy of [-S, 0, S]) {
				ctx.save();
				ctx.translate(x + dx, y + dy);
				f();
				ctx.restore();
			}
	};
	if (kind === "terrazzo") {
		const chips = ["#f3a893", "#9fdcc9", "#ffd98a", "#c3b2ea", "#e9c9a4", "#ffffff"];
		for (let i = 0; i < 150; i++) {
			const r = 3 + rand() * 9;
			const turn = rand() * 7;
			const c = chips[i % chips.length]!;
			wrap(rand() * S, rand() * S, () => {
				ctx.rotate(turn);
				ctx.fillStyle = c;
				ctx.globalAlpha = 0.75;
				ctx.beginPath();
				ctx.moveTo(-r, -r * 0.4);
				ctx.lineTo(r * 0.3, -r * 0.8);
				ctx.lineTo(r, r * 0.2);
				ctx.lineTo(-r * 0.2, r * 0.7);
				ctx.closePath();
				ctx.fill();
			});
		}
	}
	if (kind === "grass") {
		for (let i = 0; i < 420; i++) {
			const h = 6 + rand() * 9;
			const light = rand() > 0.5;
			const lean = (rand() - 0.5) * 6;
			wrap(rand() * S, rand() * S, () => {
				ctx.strokeStyle = light ? second : "rgba(40,120,80,0.28)";
				ctx.lineWidth = 2.5;
				ctx.lineCap = "round";
				ctx.beginPath();
				ctx.moveTo(0, 0);
				ctx.lineTo(lean, -h);
				ctx.stroke();
			});
		}
	}
	if (kind === "hex") {
		const r = S / 6;
		ctx.lineWidth = 7;
		ctx.strokeStyle = second;
		const w = S / 4;
		for (let row = -1; row < 5; row++)
			for (let col = -1; col < 5; col++) {
				const x = col * w + (row % 2 ? w / 2 : 0);
				const y = row * (S / 4);
				ctx.beginPath();
				for (let i = 0; i < 6; i++)
					ctx.lineTo(x + Math.cos((i * Math.PI) / 3 + Math.PI / 6) * r * 0.86, y + Math.sin((i * Math.PI) / 3 + Math.PI / 6) * r * 0.99);
				ctx.closePath();
				ctx.stroke();
			}
	}
	if (kind === "boards") {
		for (let i = 0; i < 6; i++) {
			const x = (i * S) / 6;
			ctx.fillStyle = i % 2 ? base : second;
			ctx.fillRect(x, 0, S / 6, S);
			ctx.fillStyle = "rgba(90,50,30,0.18)";
			ctx.fillRect(x, 0, 3, S);
			ctx.fillRect(x, (i * 173) % S, S / 6, 3);
		}
	}
	if (kind === "stripes") {
		ctx.fillStyle = second;
		for (let i = 0; i < 4; i++) ctx.fillRect(0, (i * S) / 4, S, S / 8);
	}
	if (kind === "carpet") {
		ctx.fillStyle = second;
		for (let i = 0; i < 1400; i++) ctx.fillRect(rand() * S, rand() * S, 3, 3);
	}
}

export function Floor({ kind, base, second = "#ffffff" }: { kind: FloorKind; base: string; second?: string }) {
	const map = useMemo(() => canvasTexture(512, 512, (ctx) => draw(kind, base, second, ctx), [3.3, 2.7]), [kind, base, second]);
	useEffect(() => () => map.dispose(), [map]);
	return (
		<mesh position={[4.9, 0.001, 3.92]} rotation={[-Math.PI / 2, 0, 0]}>
			<planeGeometry args={[10.1, 8.1]} />
			<ToyMat map={map} gloss={kind === "terrazzo" || kind === "hex" ? FINISH.satin : FINISH.matte} />
		</mesh>
	);
}
