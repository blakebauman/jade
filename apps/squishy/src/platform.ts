import { FINISH, glossy } from "@jade/gloss";
import * as T from "three";

const platformTilt = 0.075;
export const platformSlope = -Math.tan(platformTilt);
export const platformLevel = (feet: boolean) => (feet ? -190 : -154);

// The top and its rings share one surface. The soft shadow moves across it as
// the pet hops, and its colour bleeds into the milky acrylic under the belly.
export function makePlatform(scene: T.Scene, signal: AbortSignal) {
	const base = new T.Group();
	scene.add(base);
	const deck = new T.ShaderMaterial({
		uniforms: { dye: { value: new T.Color() }, offset: { value: 0 }, height: { value: 0 }, beat: { value: 0 }, feet: { value: 0 } },
		vertexShader: `
 varying vec2 p;
 void main(){
 p=position.xy;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
		fragmentShader: `
 varying vec2 p;
 uniform vec3 dye;
 uniform float offset,height,beat,feet;
 float band(float r,float a,float w){return 1.-smoothstep(w,w+2.,abs(r-a));}
 void main(){
 float r=length(p);
 vec3 c=mix(vec3(.46,.32,.78),vec3(.80,.73,.97),.45+.47*cos(p.x*.027));
 vec2 q=(p-vec2(offset,-10.))/vec2(143.,74.);
 float shadow=exp(-dot(q,q)*1.4);
 c=mix(c,dye,.36*shadow);
 c*=1.-.72*shadow*(1.-.66*height);
 vec2 f=vec2(abs(p.x-offset)-78.,p.y+43.)/vec2(60.,50.);
 c*=1.-feet*.86*exp(-dot(f,f))*(1.-height);
 c+=band(r,178.,1.)*.32;
 c+=band(r,192.,3.)*mix(vec3(.23,.94,1.),vec3(1.,.27,.57),beat);
 c+=band(r,207.,5.)*.47;
 c+=band(r,214.,1.)*.48;
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
	});
	const surface = new T.Mesh(new T.CircleGeometry(216, 128), deck);
	surface.rotation.x = -Math.PI / 2;
	base.add(surface);
	const rim = new T.Mesh(
		new T.LatheGeometry(
			[
				[211, -21],
				[218, -19],
				[222, -15],
				[223, -8],
				[222, -5],
				[219, -2],
				[216, 0],
			].map(([x, y]) => new T.Vector2(x, y)),
			128,
		),
		glossy(new T.MeshPhongMaterial({ color: 0xb3a3ed, specular: 0xffffff, shininess: 32 }), FINISH.wet),
	);
	base.add(rim);
	const band = new T.Mesh(new T.TorusGeometry(222, 2.3, 8, 128), new T.MeshBasicMaterial({ color: 0xffbafd }));
	band.rotation.x = Math.PI / 2;
	band.position.y = -13;
	base.add(band);
	base.rotation.x = platformTilt;
	signal.addEventListener(
		"abort",
		() => {
			for (const part of [surface, rim, band]) {
				part.geometry.dispose();
				part.material.dispose();
			}
		},
		{ once: true },
	);
	return (visible: boolean, dye: T.Color, feet: boolean, x: number, hop: number, dance: number) => {
		base.visible = visible;
		if (!visible) return;
		base.position.y = platformLevel(feet);
		deck.uniforms.dye!.value.copy(dye);
		deck.uniforms.feet!.value = +feet;
		deck.uniforms.offset!.value = x;
		deck.uniforms.height!.value = T.MathUtils.clamp(hop / 72, 0, 1);
		deck.uniforms.beat!.value = dance;
	};
}
