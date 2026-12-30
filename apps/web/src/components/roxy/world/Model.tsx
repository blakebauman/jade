import { FINISH, ToyMaterial } from "@jade/gloss";
import { useLoader } from "@react-three/fiber";
import { Component, type ReactNode, Suspense, useMemo } from "react";
import { Box3, Color, type Material, type Mesh, type MeshStandardMaterial, type Object3D } from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * Generated models (Tripo text-to-3D, in public/models): town scenery that's never recoloured, and pets, whose
 * white-and-grey coats are tinted from the palette (three/GeneratedPet.tsx). Each file has been cut down to one 512px
 * colour map and meshopt geometry; here its material becomes the one the shapes built in code use, with the
 * finish of what the thing is made of, so the two sit together. Until a file has loaded, or if it can't, the code-built version shows instead.
 */

export const MODELS = {
	"park-tree": "/models/town/park-tree.glb",
	"park-bench": "/models/town/park-bench.glb",
	"park-slide": "/models/town/park-slide.glb",
	"petshop-counter": "/models/town/petshop-counter.glb",
	"school-desk": "/models/town/school-desk.glb",
	"school-teacher-desk": "/models/town/school-teacher-desk.glb",
	"school-bookshelf": "/models/town/school-bookshelf.glb",
	"street-petshop": "/models/town/street-petshop.glb",
	"street-school": "/models/town/street-school.glb",
	"street-cottage": "/models/town/street-cottage.glb",
	"sky-booth": "/models/sky/booth.glb",
	"sky-podchair": "/models/sky/podchair.glb",
	"sky-mixer": "/models/sky/mixer.glb",
	"sky-robot": "/models/sky/robot.glb",
	"sky-cloudbed": "/models/sky/cloudbed.glb",
	"sky-dreammaker": "/models/sky/dreammaker.glb",
	"sky-petbuilder": "/models/sky/petbuilder.glb",
	"sky-groomchair": "/models/sky/groomchair.glb",
	"sky-orbitchair": "/models/sky/orbitchair.glb",
	"pet-cat": "/models/pets/pet-cat.glb",
	"pet-dog": "/models/pets/pet-dog.glb",
	"pet-bunny": "/models/pets/pet-bunny.glb",
	"pet-hamster": "/models/pets/pet-hamster.glb",
	"pet-goldfish": "/models/pets/pet-goldfish.glb",
	"pet-turtle": "/models/pets/pet-turtle.glb",
	"pet-frog": "/models/pets/pet-frog.glb",
} as const;
export type ModelId = keyof typeof MODELS;

type V3 = [number, number, number];

export const withMeshopt = (loader: GLTFLoader) => {
	loader.setMeshoptDecoder(MeshoptDecoder);
};

const toys = new Map<Material, ToyMaterial>();
/** What each one is mostly made of. The street's houses are far off with busy roofs, and would look like foil. */
const glossOf = (id: ModelId) =>
	id === "park-slide" || id.startsWith("sky-")
		? FINISH.vinyl
		: id === "park-tree" || id.startsWith("street-")
			? FINISH.matte
			: FINISH.satin;

function toToy(m: Material, gloss: number) {
	let t = toys.get(m);
	if (!t) {
		const src = m as MeshStandardMaterial;
		t = new ToyMaterial({ map: src.map, color: src.color, gloss });
		toys.set(m, t);
	}
	return t;
}

const tints = new Map<string, ToyMaterial>();
/** The same model in another colour: its own paint is kept as light and shade over `colour`. */
function tinted(m: ToyMaterial, colour: string) {
	const key = `${m.uuid}|${colour}`;
	let t = tints.get(key);
	if (!t) {
		t = m.clone() as ToyMaterial;
		t.patch("tint", (shader) => {
			shader.uniforms.tintTo = { value: new Color(colour) };
			shader.fragmentShader = `uniform vec3 tintTo;\n${shader.fragmentShader}`.replace(
				"#include <map_fragment>",
				"#include <map_fragment>\n\tdiffuseColor.rgb = tintTo * clamp( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) * 1.55, 0.0, 1.15 );",
			);
		});
		tints.set(key, t);
	}
	return t;
}

function Loaded({ id, height, at, rot, tint }: { id: ModelId; height: number; at: V3; rot: number; tint?: string | undefined }) {
	const gltf = useLoader(GLTFLoader, MODELS[id], withMeshopt);
	// A clone per use, so the park's four trees can share one file.
	const { object, scale, lift } = useMemo(() => {
		const object: Object3D = gltf.scene.clone(true);
		object.traverse((o) => {
			const mesh = o as Mesh;
			if (!mesh.isMesh) return;
			mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => toToy(m, glossOf(id))) : toToy(mesh.material, glossOf(id));
			if (tint) mesh.material = tinted(mesh.material as ToyMaterial, tint);
			// Receiving shadows is part of a material's compiled shader: set it before the first draw, not after (a town
			// place's ShadowFlags would otherwise flip it a moment later and the model would compile twice).
			mesh.receiveShadow = true;
		});
		const box = new Box3().setFromObject(object);
		const scale = height / (box.max.y - box.min.y);
		return { object, scale, lift: -box.min.y * scale };
	}, [gltf, height, id, tint]);
	return (
		<group position={at} rotation={[0, rot, 0]}>
			<primitive object={object} scale={scale} position={[0, lift, 0]} />
		</group>
	);
}

export class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
	override state = { failed: false };
	static getDerivedStateFromError() {
		return { failed: true };
	}
	override render() {
		return this.state.failed ? this.props.fallback : this.props.children;
	}
}

/** A generated model standing on the ground at `at`, `height` tall, turned `rot` about y. */
export function Model({ fallback, ...props }: { id: ModelId; height: number; at: V3; rot?: number; tint?: string; fallback: ReactNode }) {
	return (
		<Fallback fallback={fallback}>
			<Suspense fallback={fallback}>
				<Loaded {...props} rot={props.rot ?? 0} />
			</Suspense>
		</Fallback>
	);
}
