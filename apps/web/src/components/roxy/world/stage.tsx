import { useThree } from "@react-three/fiber";
import { type Ref, useEffect } from "react";
import { CanvasTexture, type Mesh, RepeatWrapping, SRGBColorSpace } from "three";

/** What the toy worlds share: areas measured in grid squares from the back-left corner, and a few things to draw with. */

export type Area = { w: number; d: number };
export type Spot = { x: number; z: number };

/**
 * Keeps a slow device moving: if drawing a frame takes more than 40ms (timed round the render itself, so a scene
 * that's idling slowly on purpose doesn't count) for a run of frames, the scene drops to one pixel per point, a big
 * saving on a high-density screen. It never goes back up during a visit.
 */
export function Thrift() {
	const gl = useThree((s) => s.gl);
	const setDpr = useThree((s) => s.setDpr);
	useEffect(() => {
		const render = gl.render.bind(gl);
		let slow = 0;
		let done = false;
		gl.render = (scene, camera) => {
			const t = performance.now();
			render(scene, camera);
			if (done) return;
			slow = performance.now() - t > 40 ? slow + 1 : Math.max(0, slow - 1);
			if (slow > 20 && gl.getPixelRatio() > 1) {
				done = true;
				setDpr(1);
			}
		};
		return () => {
			gl.render = render;
		};
	}, [gl, setDpr]);
	return null;
}

/** A canvas texture drawn in code, repeated across a surface. */
export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat: [number, number]) {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d");
	if (ctx) draw(ctx);
	const t = new CanvasTexture(canvas);
	t.colorSpace = SRGBColorSpace;
	t.wrapS = RepeatWrapping;
	t.wrapT = RepeatWrapping;
	t.repeat.set(...repeat);
	return t;
}

/** A hex colour mixed toward white, as a CSS colour. */
export const tint = (hexColour: string, amount: number) => {
	const n = Number.parseInt(hexColour.slice(1), 16);
	const mix = (c: number) => Math.round(c + (255 - c) * amount);
	return `rgb(${mix((n >> 16) & 255)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
};

/** A soft round shadow on the ground under something, squashed with `s` for long things. */
export function Shadow({ r, s, ref }: { r: number; s?: [number, number, number]; ref?: Ref<Mesh> }) {
	return (
		<mesh ref={ref} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={s} userData={{ noShadow: true }}>
			<circleGeometry args={[r, 24]} />
			<meshBasicMaterial color="#2b1d14" transparent opacity={0.18} />
		</mesh>
	);
}
