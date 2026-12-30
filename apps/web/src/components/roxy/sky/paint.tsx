import { FINISH } from "@jade/gloss";
import { useEffect, useMemo } from "react";
import { MeshBasicMaterial, MeshStandardMaterial } from "three";
import { bakedMaterial } from "../world/batch.tsx";
import { type Baked, bake, type Piece } from "./sculpt.ts";

/** What each layer of a sculpted toy is drawn with. Three materials for the whole sky city. */
let glass: MeshStandardMaterial | undefined;
let glow: MeshBasicMaterial | undefined;
/** Glass that's clear face-on and bright at its edges, which is what makes a bubble read as a bubble. */
function clear() {
	const m = new MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.05, metalness: 0, depthWrite: false });
	m.onBeforeCompile = (shader) => {
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <opaque_fragment>",
			`float edge = pow( 1.0 - clamp( abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), 1.8 );
			outgoingLight = mix( outgoingLight, vec3( 1.0 ), edge * 0.6 );
			diffuseColor.a = clamp( 0.13 + edge * 0.9 + max( 0.0, outgoingLight.r - 1.0 ) * 0.6, 0.0, 0.94 );
			#include <opaque_fragment>`,
		);
	};
	return m;
}
export const materials = () => {
	glass ??= clear();
	glow ??= new MeshBasicMaterial({ vertexColors: true });
	return { solid: bakedMaterial(), glass, glow };
};
export const GLASS = FINISH.wet;

/** Draws a baked toy: at most one mesh a layer. */
export function Toy({ baked, cast = false }: { baked: Baked; cast?: boolean }) {
	const m = materials();
	return (
		<>
			{baked.solid && <mesh geometry={baked.solid} material={m.solid} userData={cast ? {} : { noCast: true }} />}
			{baked.glow && <mesh geometry={baked.glow} material={m.glow} userData={{ noShadow: true }} />}
			{baked.glass && <mesh geometry={baked.glass} material={m.glass} userData={{ noShadow: true }} renderOrder={2} />}
		</>
	);
}

/** Pieces built once for as long as this is on screen. `make` must not change between renders. */
export function Built({ make, cast = true }: { make: () => Piece[]; cast?: boolean }) {
	const baked = useMemo(() => bake(make()), [make]);
	useEffect(
		() => () => {
			for (const g of Object.values(baked)) g.dispose();
		},
		[baked],
	);
	return <Toy baked={baked} cast={cast} />;
}
