import { DirectionalLight, HemisphereLight, Mesh, OrthographicCamera, Scene, WebGLRenderer } from "three";
import { modelOf } from "./models.ts";
import { materials } from "./paint.tsx";

/**
 * Pictures of the things for the tray, drawn once from the same shapes the room uses, so what's in the tray is what
 * lands on the table. A scratch renderer makes them all and is given straight back.
 */

const SIZE = 144;
const made = new Map<string, string>();

export function thingIcons(kinds: readonly string[]): ReadonlyMap<string, string> {
	const need = kinds.filter((k) => !made.has(k));
	if (!need.length) return made;
	const gl = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
	try {
		gl.setSize(SIZE, SIZE, false);
		const scene = new Scene();
		scene.add(new HemisphereLight("#fff4ea", "#d9bfd6", 1.5));
		const sun = new DirectionalLight("#ffe6c4", 2);
		sun.position.set(3, 5, 4);
		scene.add(sun);
		const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
		const m = materials();
		for (const kind of need) {
			const baked = modelOf(kind);
			if (!baked) continue;
			const meshes = (["solid", "glow", "glass"] as const).flatMap((l) => {
				const g = baked[l];
				if (!g) return [];
				const mesh = new Mesh(g, m[l]);
				if (l === "glass") mesh.renderOrder = 2;
				return [mesh];
			});
			let r = 0;
			let lo = 9;
			let hi = -9;
			for (const mesh of meshes) {
				const b = mesh.geometry.boundingBox!;
				lo = Math.min(lo, b.min.y);
				hi = Math.max(hi, b.max.y);
				r = Math.max(r, (b.max.x - b.min.x) / 2, (b.max.z - b.min.z) / 2);
				mesh.rotation.y = 0.45;
				scene.add(mesh);
			}
			const mid = (lo + hi) / 2;
			const half = Math.max(r * 1.12, ((hi - lo) / 2) * 1.12 + r * 0.2);
			camera.left = camera.bottom = -half;
			camera.right = camera.top = half;
			camera.position.set(0, mid + 2, 5);
			camera.lookAt(0, mid, 0);
			camera.updateProjectionMatrix();
			gl.render(scene, camera);
			made.set(kind, gl.domElement.toDataURL("image/webp", 0.9));
			scene.remove(...meshes);
		}
	} finally {
		gl.dispose();
		gl.forceContextLoss();
	}
	return made;
}
