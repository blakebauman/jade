import { extend } from "@react-three/fiber";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { BufferAttribute, BufferGeometry, type Group, Matrix3, Matrix4, Mesh, type Object3D, type Texture, Vector3 } from "three";
import { roxyMaterial, Stuff, SURFACES, surfaceIndex } from "./surface.ts";

export const StuffMat = extend(Stuff);

/**
 * Something round close by that keeps light off a part: the head over the shoulders, the body beside an arm. Baked
 * into the part as soft shade, so pieces sit on each other rather than float.
 */
export type Shade = { p: [number, number, number]; r: number; k?: number };

/** Moves each point of what's `soft` in a part (a group with `userData.soft`), as a hat flattens the hair under it. */
export type Press = (p: Vector3) => void;
const soft = (o: Object3D | null): boolean => !!o && (!!o.userData.soft || soft(o.parent));

/**
 * One moving part of Roxy (the body, an arm, a leg, the head) or a pet, baked into a single mesh. She's dozens of
 * small shapes, and drawn one by one she'd cost as much as a whole town place. Each vertex keeps its colour, its
 * surface and where it is in that surface's weave, sized so a stitch is the same size on a sleeve as on a hem.
 * Printed fabric is a second mesh, one for each print.
 *
 * What's inside is fixed once it's baked: anything that moves by itself hangs outside, in a Part of its own.
 */
export function Part({ children, shade, press }: { children: ReactNode; shade?: Shade[]; press?: Press | undefined }) {
	const holder = useRef<Group>(null);
	const [baked, setBaked] = useState<Mesh[]>([]);
	useLayoutEffect(() => {
		const g = holder.current;
		if (!g) return;
		g.updateWorldMatrix(true, true);
		const meshes = bake(g, shade, press);
		setBaked(meshes);
		return () => {
			for (const m of meshes) m.geometry.dispose();
			setBaked([]);
		};
	}, [children]);
	return (
		<>
			<group ref={holder}>{children}</group>
			{baked.map((m) => (
				<primitive key={m.uuid} object={m} />
			))}
		</>
	);
}

/** Bakes every shape under `g` into one mesh for each print (`null` for plain ones). */
export function bake(g: Group, shade?: Shade[], press?: Press) {
	const inverse = new Matrix4().copy(g.matrixWorld).invert();
	const groups = new Map<Texture | null, { mesh: Mesh; mat: Stuff }[]>();
	g.traverse((o) => {
		const mesh = o as Mesh;
		const mat = mesh.material as Stuff | undefined;
		if (!mesh.isMesh || !mat || !(mat as { isStuff?: boolean }).isStuff) return;
		// What it was baked from is hidden; anything drawn its own way (a glass bowl) stays.
		mesh.visible = false;
		const list = groups.get(mat.map);
		if (list) list.push({ mesh, mat });
		else groups.set(mat.map, [{ mesh, mat }]);
	});
	const out: Mesh[] = [];
	for (const [map, list] of groups) {
		const mesh = new Mesh(merge(list, inverse, !!map, shade, press), roxyMaterial(map));
		// She receives shadows but casts none in town: she moves, and the sun's shadow is only drawn when the scene changes.
		mesh.receiveShadow = true;
		mesh.userData.noCast = true;
		out.push(mesh);
	}
	return out;
}

const m4 = new Matrix4();
const m3 = new Matrix3();
const v = new Vector3();

function merge(list: { mesh: Mesh; mat: Stuff }[], inverse: Matrix4, printed: boolean, shade?: Shade[], press?: Press) {
	let nv = 0;
	let ni = 0;
	for (const { mesh, mat } of list) {
		const k = mat.both ? 2 : 1;
		const p = mesh.geometry.attributes.position!;
		nv += p.count * k;
		ni += (mesh.geometry.index?.count ?? p.count) * k;
	}
	const pos = new Float32Array(nv * 3);
	const nor = new Float32Array(nv * 3);
	const col = new Float32Array(nv * 3);
	const surf = new Float32Array(nv * 2);
	const weave = new Float32Array(nv * 2);
	const uv = printed ? new Float32Array(nv * 2) : null;
	const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
	let at = 0;
	let it = 0;
	for (const { mesh, mat } of list) {
		const geo = mesh.geometry;
		const p = geo.attributes.position!;
		const n = geo.attributes.normal!;
		const u = geo.attributes.uv;
		const own = geo.attributes.weave;
		const n0 = p.count;
		m4.multiplyMatrices(inverse, mesh.matrixWorld);
		m3.getNormalMatrix(m4);
		const mirrored = m4.determinant() < 0;
		const pressed = press && soft(mesh);
		for (let i = 0; i < n0; i++) {
			v.fromBufferAttribute(p, i).applyMatrix4(m4);
			if (pressed) press!(v);
			v.toArray(pos, (at + i) * 3);
			v.fromBufferAttribute(n, i)
				.applyMatrix3(m3)
				.normalize()
				.toArray(nor, (at + i) * 3);
		}
		const count = geo.index?.count ?? n0;
		const id = (i: number) => (geo.index ? geo.index.getX(i) : i);
		const surface = surfaceIndex(mat.of);
		const [su, sv]: [number, number] = own || !u ? [1, 1] : sizeOf(pos, at, u, count, id);
		const per = SURFACES[mat.of].per;
		// A whole number of tiles across, so the weave meets where the piece closes up.
		const ku = own ? 1 : Math.max(1, Math.round(su * per));
		const kv = own ? 1 : sv * per;
		const { r, g, b } = mat.color;
		for (let i = 0; i < n0; i++) {
			const j = at + i;
			col[j * 3] = map(r, printed);
			col[j * 3 + 1] = map(g, printed);
			col[j * 3 + 2] = map(b, printed);
			surf[j * 2] = surface;
			surf[j * 2 + 1] = shaded(pos, nor, j * 3, shade) * (geo.attributes.shade?.getX(i) ?? 1);
			const w = own ?? u;
			weave[j * 2] = w ? w.getX(i) * ku : 0;
			weave[j * 2 + 1] = w ? w.getY(i) * kv : 0;
			if (uv && u) {
				uv[j * 2] = u.getX(i);
				uv[j * 2 + 1] = u.getY(i);
			}
		}
		for (let i = 0; i < count; i += 3) {
			index[it + i] = at + id(i);
			index[it + i + 1] = at + id(i + (mirrored ? 2 : 1));
			index[it + i + 2] = at + id(i + (mirrored ? 1 : 2));
		}
		it += count;
		if (mat.both) {
			// The inside of a thin shell: the same triangles facing the other way, in its own shade.
			for (const [a, size] of [[pos, 3], [nor, 3], [col, 3], [surf, 2], [weave, 2], ...(uv ? ([[uv, 2]] as const) : [])] as const)
				a.copyWithin((at + n0) * size, at * size, (at + n0) * size);
			for (let i = (at + n0) * 3; i < (at + n0 * 2) * 3; i++) nor[i] = -nor[i]!;
			for (let i = 0; i < n0; i++) surf[(at + n0 + i) * 2 + 1]! *= 0.62;
			for (let i = 0; i < count; i += 3) {
				index[it + i] = n0 + index[it - count + i]!;
				index[it + i + 1] = n0 + index[it - count + i + 2]!;
				index[it + i + 2] = n0 + index[it - count + i + 1]!;
			}
			it += count;
		}
		at += n0 * (mat.both ? 2 : 1);
	}
	const out = new BufferGeometry();
	out.setAttribute("position", new BufferAttribute(pos, 3));
	out.setAttribute("normal", new BufferAttribute(nor, 3));
	out.setAttribute("color", new BufferAttribute(col, 3));
	out.setAttribute("surf", new BufferAttribute(surf, 2));
	out.setAttribute("weave", new BufferAttribute(weave, 2));
	if (uv) out.setAttribute("uv", new BufferAttribute(uv, 2));
	out.setIndex(new BufferAttribute(index, 1));
	return out;
}
/** A print brings its own colours, so what it's on is white. */
const map = (c: number, printed: boolean) => (printed ? 1 : c);

/** How long one whole turn of a shape's texture is across it and along it, averaged over its area. */
function sizeOf(
	pos: Float32Array,
	at: number,
	uv: { getX(i: number): number; getY(i: number): number },
	count: number,
	id: (i: number) => number,
): [number, number] {
	let lu = 0;
	let lv = 0;
	let area = 0;
	for (let i = 0; i < count; i += 3) {
		const [a, b, c] = [id(i), id(i + 1), id(i + 2)];
		const e = [0, 1, 2].map((k) => pos[(at + b) * 3 + k]! - pos[(at + a) * 3 + k]!);
		const f = [0, 1, 2].map((k) => pos[(at + c) * 3 + k]! - pos[(at + a) * 3 + k]!);
		const [u1, v1, u2, v2] = [uv.getX(b) - uv.getX(a), uv.getY(b) - uv.getY(a), uv.getX(c) - uv.getX(a), uv.getY(c) - uv.getY(a)];
		const det = u1 * v2 - u2 * v1;
		if (Math.abs(det) < 1e-9) continue;
		const w = Math.abs(det);
		lu += w * Math.hypot(...[0, 1, 2].map((k) => (e[k]! * v2 - f[k]! * v1) / det));
		lv += w * Math.hypot(...[0, 1, 2].map((k) => (f[k]! * u1 - e[k]! * u2) / det));
		area += w;
	}
	return area ? [lu / area, lv / area] : [1, 1];
}

/** How much light gets to a point past the round things near it. */
export function shaded(pos: ArrayLike<number>, nor: ArrayLike<number>, i: number, shade?: Shade[]) {
	let open = 1;
	for (const s of shade ?? []) {
		const dx = s.p[0] - pos[i]!;
		const dy = s.p[1] - pos[i + 1]!;
		const dz = s.p[2] - pos[i + 2]!;
		const d = Math.hypot(dx, dy, dz) || 1e-4;
		const facing = (dx * nor[i]! + dy * nor[i + 1]! + dz * nor[i + 2]!) / d;
		const cover = Math.min(1, (s.r / d) ** 2);
		open *= 1 - (s.k ?? 0.8) * cover * Math.max(0, Math.min(1, facing * 0.75 + 0.3));
	}
	return Math.max(0.15, open);
}
