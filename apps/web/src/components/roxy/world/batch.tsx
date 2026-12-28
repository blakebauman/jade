import { FINISH, ToyMaterial } from "@jade/gloss";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { type BufferGeometry, DoubleSide, Float32BufferAttribute, FrontSide, type Group, Matrix4, Mesh } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Scenery that never moves, drawn in one go. A town place is built from hundreds of small toy shapes, each its own
 * draw call; inside `Static` every plain toon shape (no picture, not see-through, not glowing) is baked into one
 * mesh coloured per vertex, so a whole place costs a handful of draw calls and an iPad can afford the detail.
 * Anything else inside (glass, glowing lamps, pictures) is left as it is.
 *
 * Only for things that stay put and aren't tapped: no handlers, no animation, no Suspense (a generated model that
 * swaps in later would leave its stand-in baked behind). What's baked is fixed: a later change to a baked child's
 * colour, glow or visibility won't show. Keep the children's identity stable (module-level JSX or memoised); new
 * children rebake the whole group.
 */
export function Static({
	children,
	cast = true,
	twoSided = false,
}: {
	children: ReactNode;
	/** False for low ground detail whose shadow no one would see. */
	cast?: boolean;
	/** Bake two-sided shapes too, as their front and a turned-round copy (thin shells: hair, clothes). */
	twoSided?: boolean;
}) {
	const holder = useRef<Group>(null);
	const [baked, setBaked] = useState<Mesh | null>(null);
	useLayoutEffect(() => {
		const g = holder.current;
		if (!g) return;
		g.updateWorldMatrix(true, true);
		const toLocal = new Matrix4().copy(g.matrixWorld).invert();
		const parts: BufferGeometry[] = [];
		const taken: Mesh[] = [];
		const m = new Matrix4();
		g.traverse((o) => {
			const mesh = o as Mesh;
			if (!mesh.isMesh || (mesh as { isInstancedMesh?: boolean }).isInstancedMesh || !mesh.visible) return;
			const mat = mesh.material as ToyMaterial;
			// Left as they are: pictures, glass, glowing parts, two-sided cut-outs (a kite's sail, a feather) and anything
			// mirrored (its faces would turn inside out), since the bake is one-sided toon.
			if (
				Array.isArray(mat) ||
				!mat.isMeshToonMaterial ||
				mat.map ||
				mat.transparent ||
				(mat.side !== FrontSide && !(twoSided && mat.side === DoubleSide)) ||
				mat.emissiveIntensity * mat.emissive.getHex() > 0 ||
				mesh.matrixWorld.determinant() < 0
			)
				return;
			let geo = mesh.geometry.clone();
			geo = geo.index ? geo.toNonIndexed() : geo;
			for (const name of Object.keys(geo.attributes)) if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
			geo.applyMatrix4(m.multiplyMatrices(toLocal, mesh.matrixWorld));
			// The material's colour is already linear (three's colour management), which is what vertex colours want.
			const n = geo.attributes.position!.count;
			const colour = new Float32Array(n * 3);
			const { r, g: gr, b } = mat.color;
			for (let i = 0; i < n * 3; i += 3) {
				colour[i] = r;
				colour[i + 1] = gr;
				colour[i + 2] = b;
			}
			geo.setAttribute("color", new Float32BufferAttribute(colour, 3));
			geo.setAttribute("finish", new Float32BufferAttribute(finishes(mat, n), 2));
			parts.push(geo);
			if (mat.side === DoubleSide) parts.push(inside(geo));
			taken.push(mesh);
		});
		if (!parts.length) return;
		const merged = mergeGeometries(parts);
		for (const p of parts) p.dispose();
		if (!merged) return;
		const mesh = new Mesh(merged, bakedMaterial());
		mesh.castShadow = cast;
		mesh.receiveShadow = true;
		mesh.userData.noCast = !cast;
		for (const t of taken) t.visible = false;
		setBaked(mesh);
		return () => {
			for (const t of taken) t.visible = true;
			merged.dispose();
			setBaked(null);
		};
	}, [children, cast, twoSided]);
	return (
		<>
			<group ref={holder}>{children}</group>
			{baked && <primitive object={baked} />}
		</>
	);
}

/** The same triangles facing the other way (each triangle's winding and every normal turned round). */
function inside(geo: BufferGeometry) {
	const back = geo.clone();
	const flip = (name: string) => {
		const a = back.attributes[name]!;
		const n = a.itemSize;
		const v = a.array as Float32Array;
		for (let i = 0; i < a.count; i += 3)
			for (let k = 0; k < n; k++) {
				const t = v[(i + 1) * n + k]!;
				v[(i + 1) * n + k] = v[(i + 2) * n + k]!;
				v[(i + 2) * n + k] = t;
			}
	};
	for (const name of Object.keys(back.attributes)) flip(name);
	const normal = back.attributes.normal!.array as Float32Array;
	for (let i = 0; i < normal.length; i++) normal[i] = -normal[i]!;
	return back;
}

/** A material's finish, written once per vertex, so each part keeps its own shine when they're baked together. */
export function finishes(mat: { gloss?: number; band?: number }, n: number) {
	const out = new Float32Array(n * 2);
	const gloss = mat.gloss ?? FINISH.vinyl;
	const band = mat.band ?? 0;
	for (let i = 0; i < n * 2; i += 2) {
		out[i] = gloss;
		out[i + 1] = band;
	}
	return out;
}

let shared: ToyMaterial | undefined;
/** The one material every baked shape shares: glossy vinyl, its colour and finish read from its vertices. */
export function bakedMaterial() {
	shared ??= new ToyMaterial({ vertexColors: true }, true);
	return shared;
}
