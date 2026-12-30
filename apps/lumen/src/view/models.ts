import {
	BufferAttribute,
	type BufferGeometry,
	BufferGeometry as Geometry,
	type Mesh,
	type MeshStandardMaterial,
	type Texture,
} from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import bio from "../assets/models/bio.glb?url";
import bioFar from "../assets/models/bio-far.glb?url";
import clinic from "../assets/models/clinic.glb?url";
import clinicFar from "../assets/models/clinic-far.glb?url";
import fusion from "../assets/models/fusion.glb?url";
import fusionFar from "../assets/models/fusion-far.glb?url";
import hub from "../assets/models/hub.glb?url";
import hubFar from "../assets/models/hub-far.glb?url";
import school from "../assets/models/school.glb?url";
import schoolFar from "../assets/models/school-far.glb?url";
import spire from "../assets/models/spire.glb?url";
import spireFar from "../assets/models/spire-far.glb?url";
import station from "../assets/models/station.glb?url";
import stationFar from "../assets/models/station-far.glb?url";

/** The generated models. `scripts/models.mjs` makes them; docs/games/lumen.md has their sources. */
const FILES = {
	spire: [spire, spireFar],
	bio: [bio, bioFar],
	hub: [hub, hubFar],
	school: [school, schoolFar],
	clinic: [clinic, clinicFar],
	station: [station, stationFar],
	fusion: [fusion, fusionFar],
} as const;
export type ModelId = keyof typeof FILES;
export const MODEL_IDS = Object.keys(FILES) as ModelId[];
export const isModel = (id: string): id is ModelId => id in FILES;
export type Model = { geometry: BufferGeometry; map: Texture | null };

/** Unpacks a model's compact numbers and puts its own placement into them, so it can be drawn many times over. */
function flat(mesh: Mesh): BufferGeometry {
	const g = new Geometry();
	g.setIndex(mesh.geometry.index);
	const count = mesh.geometry.getAttribute("position").count;
	for (const [name, size] of [
		["position", 3],
		["normal", 3],
		["uv", 2],
	] as const) {
		const from = mesh.geometry.getAttribute(name);
		const to = new Float32Array(count * size);
		for (let i = 0; i < count; i++) {
			to[i * size] = from.getX(i);
			to[i * size + 1] = from.getY(i);
			if (size === 3) to[i * size + 2] = from.getZ(i);
		}
		g.setAttribute(name, new BufferAttribute(to, size));
	}
	mesh.updateWorldMatrix(true, false);
	g.applyMatrix4(mesh.matrixWorld);
	// What the city's own shader asks of everything, for the see-through preview.
	g.setAttribute("color", new BufferAttribute(new Float32Array(count * 3).fill(0.9), 3));
	g.setAttribute("part", new BufferAttribute(new Float32Array(count), 1));
	g.setAttribute("wall", new BufferAttribute(new Float32Array(count * 2), 2));
	return g;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export async function loadModel(id: ModelId, far: boolean): Promise<Model> {
	const gltf = await loader.loadAsync(FILES[id][far ? 1 : 0]);
	let found: Mesh | null = null;
	gltf.scene.traverse((o) => {
		if ((o as Mesh).isMesh) found ??= o as Mesh;
	});
	const mesh = found as Mesh | null;
	if (!mesh) throw new Error(`Nothing in ${id}`);
	const map = (mesh.material as MeshStandardMaterial).map;
	if (map) map.anisotropy = 4;
	return { geometry: flat(mesh), map };
}
