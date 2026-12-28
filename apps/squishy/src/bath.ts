import { FINISH, glossy } from "@jade/gloss";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function makeBath(scene: T.Scene, signal: AbortSignal) {
	const soap = new T.Mesh(
		new RoundedBoxGeometry(88, 51, 34, 4, 16),
		glossy(new T.MeshPhongMaterial({ color: 0x60e7e3, specular: 0xffffff, shininess: 55 }), FINISH.wet),
	);
	const inset = new T.Mesh(new RoundedBoxGeometry(59, 26, 5, 3, 2), glossy(new T.MeshPhongMaterial({ color: 0xb3f7ff }), FINISH.wet));
	inset.position.z = 16;
	soap.add(inset);
	// One batch of thin iridescent shells. The centres stay clear so the
	// squishy's face remains visible as the bubbles float past it.
	const suds = new T.InstancedMesh(
		new T.SphereGeometry(1, 20, 14),
		new T.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			vertexShader: `
 varying vec3 n;
 void main(){
 n=normalMatrix*normal;
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`,
			fragmentShader: `
 varying vec3 n;
 void main(){
 vec3 N=normalize(n);
 float edge=pow(1.-abs(N.z),1.35);
 vec3 film=.63+.34*cos(vec3(0.,2.,4.)+N.y*5.+N.x*2.);
 float highlight=1.-smoothstep(.12,.23,distance(N,normalize(vec3(-.55,.7,.5))));
 gl_FragColor=vec4(mix(film,vec3(1.),edge+highlight),min(1.,.13+1.5*edge+highlight));
 #include <colorspace_fragment>
 }`,
		}),
		36,
	);
	suds.frustumCulled = false;
	scene.add(soap, suds);
	signal.addEventListener(
		"abort",
		() => {
			for (const part of [soap, inset, suds]) {
				part.geometry.dispose();
				part.material.dispose();
			}
			suds.dispose();
		},
		{ once: true },
	);
	const bubble = new T.Object3D();
	return (age: number | null) => {
		soap.visible = suds.visible = age !== null;
		if (age === null) return;
		const stroke = age * 6;
		const fade = T.MathUtils.smoothstep(age, 0, 0.2) * (1 - T.MathUtils.smoothstep(age, 2.54, 3));
		soap.position.set(126 * Math.cos(stroke), 24 * Math.sin(stroke * 2) - 24, 218);
		soap.rotation.set(-0.35, 0.48 * Math.cos(stroke), 0.37 * Math.sin(stroke));
		soap.scale.setScalar(fade);
		for (let i = 0; i < suds.count; i++) {
			const start = i * 0.062;
			const t = T.MathUtils.clamp((age - start) / 1.32, 0, 1);
			bubble.position.set(
				126 * Math.cos(start * 6) + 29 * Math.sin(i * 14 + t * 5),
				24 * Math.sin(start * 12) - 45 + 225 * t,
				231 + 37 * Math.cos(i * 17),
			);
			bubble.scale.setScalar((11 + 13 * Math.sin(i * 11) ** 2) * Math.sin(t * Math.PI) ** 0.5 * fade);
			bubble.updateMatrix();
			suds.setMatrixAt(i, bubble.matrix);
		}
		suds.instanceMatrix.needsUpdate = true;
	};
}
