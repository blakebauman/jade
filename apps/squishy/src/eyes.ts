import * as T from "three";

// Domed resin eyes. The catchlights stay in the studio as the head turns.
export function makeEyes(parent: T.Group, signal: AbortSignal) {
	const sphere = new T.SphereGeometry(1, 32, 20);
	const resin = new T.ShaderMaterial({
		vertexShader: `
 varying vec3 viewNormal;
 varying vec3 lens;
 void main(){
   lens=position;
   viewNormal=normalMatrix*normal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
		fragmentShader: `
 varying vec3 viewNormal;
 varying vec3 lens;
 float reflection(vec3 n,vec3 source,float size){
   return 1.-smoothstep(size-.05,size+.05,distance(n,normalize(source)));
 }
 void main(){
   vec3 n=normalize(viewNormal);
   float r=length(lens.xy);
   vec3 c=vec3(.016,.004,.032);
   float iris=smoothstep(.38,.75,r)*(1.-smoothstep(.75,.99,r));
   c+=iris*vec3(.27,.092,.52)*max(0.,.17-lens.y);
   c+=vec3(.11,.065,.14)*smoothstep(.16,.84,n.y);
   c+=vec3(.14,.2,.38)*pow(1.-max(0.,n.z),4.);
   c+=reflection(n,vec3(-.27,.31,1.),.20);
   c+=reflection(n,vec3(.25,-.13,1.),.088)*.95;
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
 }`,
	});
	const eyes = [-1, 1].map((side) => {
		const mesh = new T.Mesh(sphere, resin);
		parent.add(mesh);
		return { side, mesh };
	});
	signal.addEventListener(
		"abort",
		() => {
			sphere.dispose();
			resin.dispose();
		},
		{ once: true },
	);
	return (visible: boolean, blink: number, scale: number, tilt: number, anchor: (x: number, y: number, out: T.Vector3) => void) => {
		for (const { side, mesh } of eyes) {
			mesh.visible = visible;
			if (!visible) continue;
			anchor(side * 0.301, 0.035, mesh.position);
			mesh.position.z += 1;
			mesh.rotation.set(-0.04, side * 0.24, tilt);
			mesh.scale.set(16 * scale, 19 * scale * blink, 10 * scale * Math.sqrt(blink));
		}
	};
}
