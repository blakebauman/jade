import {
	AdditiveBlending,
	BufferAttribute,
	BufferGeometry,
	Group,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	LineSegments,
	Mesh,
	NormalBlending,
	PlaneGeometry,
	ShaderMaterial,
	Vector3,
} from "three";
import { world } from "./paint.ts";

const MANY = 1400;
const FIRES = 48;
export const PUFF = { dust: 0, spark: 1, smoke: 2, ring: 3, mist: 4, pillar: 5 } as const;

/** Puffs, sparks and rings: born once from the city's events, then moved by the graphics chip alone. */
class Puffs {
	readonly mesh: Mesh;
	private at: InstancedBufferAttribute;
	private go: InstancedBufferAttribute;
	private born: InstancedBufferAttribute;
	private tint: InstancedBufferAttribute;
	private next = 0;
	private lo = MANY;
	private hi = -1;
	constructor() {
		const g = new InstancedBufferGeometry();
		const quad = new PlaneGeometry(1, 1);
		g.index = quad.index;
		g.setAttribute("position", quad.getAttribute("position"));
		g.setAttribute("uv", quad.getAttribute("uv"));
		const make = (n: number) => new InstancedBufferAttribute(new Float32Array(MANY * n), n);
		this.at = make(4);
		this.go = make(4);
		this.born = make(3);
		this.tint = make(3);
		this.born.array.fill(-99);
		g.setAttribute("at", this.at);
		g.setAttribute("go", this.go);
		g.setAttribute("born", this.born);
		g.setAttribute("tint", this.tint);
		g.instanceCount = MANY;
		const m = new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			blending: NormalBlending,
			uniforms: { time: world.time, night: world.night },
			vertexShader: `
attribute vec4 at,go; attribute vec3 born,tint; varying vec2 vUv; varying float vT,vKind,vNear; varying vec3 vTint; uniform float time;
void main(){
 vUv=uv; vKind=born.z; vTint=tint; float age=time-born.x; vT=age/born.y;
 if(vT<0.||vT>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
 float ease=1.-pow(1.-vT,2.); vec3 p=at.xyz+go.xyz*(vKind<1.5||vKind>3.5?ease:vT)*born.y; if(vKind>.5&&vKind<1.5) p.y-=2.2*age*age;
 // How far a pillar grows is its height, never its width.
 float size=vKind>4.5?at.w:at.w*mix(1.,go.w,vKind>2.5&&vKind<3.5?ease:vT);
 vec4 v;
 if(vKind>2.5&&vKind<3.5){ v=viewMatrix*vec4(p+vec3(position.x,0.,-position.y)*size,1.); }
 else if(vKind>4.5){ vec3 r=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])); v=viewMatrix*vec4(p+r*position.x*size*(1.-vT*.7)+vec3(0.,(position.y+.5)*go.w,0.),1.); }
 else { v=viewMatrix*vec4(p,1.); v.xy+=position.xy*size; }
 // Anything right in front of the lens would fill the screen, so it thins out as it gets there.
 vNear=smoothstep(1.5,6.,-v.z);
 gl_Position=projectionMatrix*v; }`,
			fragmentShader: `
varying vec2 vUv; varying float vT,vKind,vNear; varying vec3 vTint; uniform float night,time;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
 vec2 p=vUv-.5; float d=length(p)*2.; float a=0.; vec3 c=vTint;
 if(vKind<.5||(vKind>1.5&&vKind<2.5)||(vKind>3.5&&vKind<4.5)){ float body=n(p*5.+vTint.xy*9.+vT*2.)*.7+n(p*11.-vT*3.)*.3; a=smoothstep(1.,.25,d+body*.55)*(1.-vT)*smoothstep(0.,.12,vT)*(vKind>3.5?.4:.62); c*=(.72+.5*(p.y+.5))*mix(1.,.42,vKind>3.5?0.:night); }
 else if(vKind<1.5){ a=(exp(-d*d*9.)+exp(-abs(p.x)*40.-abs(p.y)*7.)+exp(-abs(p.y)*40.-abs(p.x)*7.))*(1.-vT); c*=2.; }
 else if(vKind<3.5){ float w=.05+.12*(1.-vT); a=smoothstep(w,0.,abs(d-.86+w*.4))*(1.-vT)*.9; c*=1.7; }
 else { float rise=smoothstep(vUv.y-.12,vUv.y+.02,vT*5.); float streak=.7+.3*n(vec2(p.x*16.,vUv.y*26.-time*3.)); a=(exp(-p.x*p.x*90.)*.55+exp(-p.x*p.x*900.)*.6)*streak*smoothstep(0.,.05,vUv.y)*pow(1.-vUv.y,1.4)*rise*pow(1.-vT,1.3); c=mix(c,vec3(1.),exp(-p.x*p.x*900.)*.6)*1.7; }
 a=min(a,1.)*vNear; if(a<.004) discard; gl_FragColor=vec4(c,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
		});
		this.mesh = new Mesh(g, m);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 6;
	}
	add(
		kind: number,
		x: number,
		y: number,
		z: number,
		o: { vx?: number; vy?: number; vz?: number; size: number; grow?: number; life: number; tint: [number, number, number]; wait?: number },
	) {
		const i = this.next++ % MANY;
		this.at.setXYZW(i, x, y, z, o.size);
		this.go.setXYZW(i, o.vx ?? 0, o.vy ?? 0, o.vz ?? 0, o.grow ?? 1);
		this.born.setXYZ(i, world.time.value + (o.wait ?? 0), o.life, kind);
		this.tint.setXYZ(i, ...o.tint);
		this.lo = Math.min(this.lo, i);
		this.hi = Math.max(this.hi, i);
	}
	flush() {
		if (this.hi < 0) return;
		for (const a of [this.at, this.go, this.born, this.tint]) {
			a.clearUpdateRanges();
			a.addUpdateRange(this.lo * a.itemSize, (this.hi - this.lo + 1) * a.itemSize);
			a.needsUpdate = true;
		}
		this.lo = MANY;
		this.hi = -1;
	}
}

/** Flames on burning buildings: two crossed sheets each, licking upward. */
class Flames {
	readonly mesh: Mesh;
	private spots: InstancedBufferAttribute;
	private g: InstancedBufferGeometry;
	constructor() {
		const g = new InstancedBufferGeometry();
		const pos: number[] = [];
		const uv: number[] = [];
		for (const a of [0, Math.PI / 3, (Math.PI * 2) / 3])
			for (const [u, v] of [
				[0, 0],
				[1, 0],
				[1, 1],
				[0, 0],
				[1, 1],
				[0, 1],
			] as const) {
				pos.push(Math.cos(a) * (u - 0.5), v, Math.sin(a) * (u - 0.5));
				uv.push(u, v);
			}
		g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
		g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
		this.spots = new InstancedBufferAttribute(new Float32Array(FIRES * 4), 4);
		g.setAttribute("spot", this.spots);
		g.instanceCount = 0;
		this.g = g;
		this.mesh = new Mesh(
			g,
			new ShaderMaterial({
				transparent: true,
				depthWrite: false,
				side: 2,
				blending: AdditiveBlending,
				uniforms: { time: world.time },
				vertexShader: `attribute vec4 spot; varying vec2 vUv; varying float vId; uniform float time; void main(){ vUv=uv; vId=spot.x*3.1+spot.z*7.7; float s=spot.w; vec3 p=position*vec3(.95+.35*s,.5+1.1*s,.95+.35*s); p.x+=sin(time*7.+vId+position.y*4.)*.06*position.y; gl_Position=projectionMatrix*viewMatrix*vec4(p+spot.xyz,1.); }`,
				fragmentShader: `varying vec2 vUv; varying float vId; uniform float time;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p=vec2(vUv.x-.5,vUv.y); float t=time*1.9+vId; float f=n(vec2(p.x*5.+vId,p.y*3.2-t))*.6+n(vec2(p.x*11.,p.y*7.-t*1.8))*.4;
 float body=1.-smoothstep(.0,.46,abs(p.x)*(1.+p.y*1.5)+p.y*.36-(f-.42)*.55); float tip=smoothstep(1.,.55,p.y); float a=body*tip*smoothstep(0.,.06,p.y);
 vec3 c=mix(vec3(.85,.05,.05),vec3(1.,.3,.02),smoothstep(.15,.6,a)); c=mix(c,vec3(1.,.68,.16),smoothstep(.7,1.,a)); gl_FragColor=vec4(c*1.35,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
			}),
		);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 5;
	}
	set(list: { x: number; y: number; z: number; s: number }[]) {
		const n = Math.min(FIRES, list.length);
		for (let i = 0; i < n; i++) this.spots.setXYZW(i, list[i]!.x, list[i]!.y, list[i]!.z, list[i]!.s);
		this.spots.needsUpdate = n > 0;
		this.g.instanceCount = n;
		this.mesh.visible = n > 0;
	}
}

/** Rain that falls round wherever the camera looks. */
function rain() {
	const n = 1400;
	const p = new Float32Array(n * 6);
	const k = new Float32Array(n * 2);
	for (let i = 0; i < n; i++) {
		const [x, y, z] = [Math.random() * 60 - 30, Math.random() * 26, Math.random() * 60 - 30];
		p.set([x, y, z, x, y, z], i * 6);
		k[i * 2 + 1] = 1;
	}
	const g = new BufferGeometry();
	g.setAttribute("position", new BufferAttribute(p, 3));
	g.setAttribute("tail", new BufferAttribute(k, 1));
	const m = new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: { time: world.time, storm: world.storm, eye: { value: new Vector3() } },
		vertexShader: `attribute float tail; uniform float time; uniform vec3 eye; varying float vA; void main(){ vec3 p=position; p.y=mod(p.y-time*30.-p.x*3.,26.); p.xz+=eye.xz+vec2(p.y*.12); p+=vec3(.12,1.,0.)*tail*.7; vA=1.-tail; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
		fragmentShader: `varying float vA; uniform float storm; void main(){ gl_FragColor=vec4(.66,.82,.95,(.1+vA*.24)*storm); }`,
	});
	const mesh = new LineSegments(g, m);
	mesh.frustumCulled = false;
	mesh.renderOrder = 7;
	return { mesh, eye: m.uniforms.eye!.value as Vector3 };
}

/** One bolt, drawn fresh each time: a jagged ribbon with a few forks. */
class Bolt {
	readonly mesh: Mesh;
	private until = 0;
	private pos = new BufferAttribute(new Float32Array(60 * 18), 3);
	private m = new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		side: 2,
		blending: AdditiveBlending,
		uniforms: { a: { value: 0 } },
		vertexShader: "void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }",
		fragmentShader: "uniform float a; void main(){ gl_FragColor=vec4(vec3(1.7,1.5,2.6)*a,a); }",
	});
	constructor() {
		const g = new BufferGeometry();
		g.setAttribute("position", this.pos);
		this.mesh = new Mesh(g, this.m);
		this.mesh.frustumCulled = false;
		this.mesh.visible = false;
		this.mesh.renderOrder = 8;
	}
	strike(x: number, y: number, z: number, side: Vector3) {
		let n = 0;
		const add = (a: Vector3, b: Vector3, w: number) => {
			const [sx, sz] = [side.x * w, side.z * w];
			for (const p of [
				[a.x - sx, a.y, a.z - sz],
				[a.x + sx, a.y, a.z + sz],
				[b.x + sx, b.y, b.z + sz],
				[a.x - sx, a.y, a.z - sz],
				[b.x + sx, b.y, b.z + sz],
				[b.x - sx, b.y, b.z - sz],
			] as const)
				this.pos.setXYZ(n++, ...p);
		};
		const run = (from: Vector3, to: Vector3, steps: number, w: number) => {
			let a = from.clone();
			for (let i = 1; i <= steps; i++) {
				const b = from.clone().lerp(to, i / steps);
				if (i < steps) b.x += (Math.random() - 0.5) * 1.5;
				if (i < steps) b.z += (Math.random() - 0.5) * 1.5;
				add(a, b, w * (1 - (i / steps) * 0.5));
				if (w > 0.06 && Math.random() < 0.3)
					run(b, b.clone().add(new Vector3((Math.random() - 0.5) * 5, -3 - Math.random() * 2, (Math.random() - 0.5) * 5)), 4, 0.035);
				a = b;
				if (n > 940) return;
			}
		};
		run(new Vector3(x + 3, y + 24, z - 4), new Vector3(x, y, z), 14, 0.09);
		this.mesh.geometry.setDrawRange(0, n);
		this.pos.needsUpdate = true;
		this.until = world.time.value + 0.5;
		this.mesh.visible = true;
	}
	/** How bright its flash is now. */
	update() {
		const left = this.until - world.time.value;
		if (left <= 0) {
			this.mesh.visible = false;
			return 0;
		}
		const a = left > 0.42 ? 1 : left > 0.34 ? 0.25 : (left / 0.34) ** 2;
		this.m.uniforms.a!.value = a;
		return a;
	}
}

export class Effects {
	readonly root = new Group();
	readonly puffs = new Puffs();
	readonly flames = new Flames();
	private rain = rain();
	private bolt = new Bolt();
	calm = false;
	constructor() {
		this.root.add(this.puffs.mesh, this.flames.mesh, this.rain.mesh, this.bolt.mesh);
	}

	dust(x: number, z: number, size = 1) {
		for (let i = 0; i < 7; i++) {
			const a = (i / 7) * Math.PI * 2;
			this.puffs.add(PUFF.dust, x + Math.cos(a) * 0.3 * size, 0.1, z + Math.sin(a) * 0.3 * size, {
				vx: Math.cos(a) * 0.8,
				vy: 0.25,
				vz: Math.sin(a) * 0.8,
				size: 0.35 * size,
				grow: 2,
				life: 0.75,
				tint: [0.86, 0.83, 0.76],
			});
		}
	}
	/** A ring runs out from the foot of something new. */
	land(x: number, z: number, size: number) {
		this.dust(x, z, size);
		this.puffs.add(PUFF.ring, x, 0.08, z, { size: size * 0.9, grow: 2.3, life: 0.6, tint: [0.4, 1, 0.8] });
	}
	/** Sparks and a lift of light over something that grew. */
	grew(x: number, y: number, z: number) {
		this.puffs.add(PUFF.ring, x, 0.08, z, { size: 0.9, grow: 1.7, life: 0.8, tint: [0.4, 1, 0.8] });
		if (this.calm) return;
		for (let i = 0; i < 8; i++) {
			const a = Math.random() * Math.PI * 2;
			this.puffs.add(PUFF.spark, x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3, {
				vx: Math.cos(a) * 0.7,
				vy: 1.6 + Math.random(),
				vz: Math.sin(a) * 0.7,
				size: 0.2,
				life: 0.7 + Math.random() * 0.4,
				tint: i % 2 ? [0.5, 1, 0.82] : [1, 0.95, 0.75],
			});
		}
	}
	fall(x: number, z: number, big: number) {
		for (let i = 0; i < 12; i++) {
			const a = Math.random() * Math.PI * 2;
			this.puffs.add(PUFF.dust, x + Math.cos(a) * 0.3, 0.15 + Math.random() * big, z + Math.sin(a) * 0.3, {
				vx: Math.cos(a) * 0.6,
				vy: 0.5,
				vz: Math.sin(a) * 0.6,
				size: 0.5,
				grow: 2.2,
				life: 1 + Math.random() * 0.5,
				tint: [0.6, 0.58, 0.56],
			});
		}
	}
	smoke(x: number, y: number, z: number, dark: number, size = 0.35) {
		const c = 0.75 - dark * 0.55;
		this.puffs.add(PUFF.smoke, x + (Math.random() - 0.5) * 0.12, y, z + (Math.random() - 0.5) * 0.12, {
			vx: 0.22,
			vy: 0.42 + Math.random() * 0.15,
			vz: -0.12,
			size,
			grow: 3.6,
			life: 3.2,
			tint: [c, c * 0.98, c * 1.02],
		});
	}
	mist(x: number, y: number, z: number) {
		this.puffs.add(PUFF.mist, x, y, z, {
			vx: (Math.random() - 0.5) * 0.5,
			vy: -1.1,
			vz: (Math.random() - 0.5) * 0.5,
			size: 0.2,
			grow: 3,
			life: 0.6,
			tint: [0.75, 0.95, 1],
		});
	}
	/** The spire's moment: rings running up it and light pouring off the top. */
	crown(x: number, z: number, tall: number) {
		for (let i = 0; i < 6; i++)
			this.puffs.add(PUFF.ring, x, 0.2 + i * (tall / 6), z, { size: 4, grow: 6, life: 2.2, wait: i * 0.12, tint: [0.4, 1, 0.82] });
		this.puffs.add(PUFF.pillar, x, 1, z, { size: 4.2, grow: 46, life: 3.4, tint: [0.45, 1, 0.85] });
		if (this.calm) return;
		for (let i = 0; i < 90; i++) {
			const a = Math.random() * Math.PI * 2;
			const s = 1.4 + Math.random() * 3.4;
			this.puffs.add(PUFF.spark, x, tall, z, {
				vx: Math.cos(a) * s,
				vy: 2 + Math.random() * 3,
				vz: Math.sin(a) * s,
				size: 0.5,
				life: 1.3 + Math.random() * 1.2,
				wait: Math.random() * 0.5,
				tint: i % 3 ? [0.45, 1, 0.8] : [0.75, 0.6, 1],
			});
		}
	}
	/** One firework: a ball of sparks that hangs, then falls. */
	burst(x: number, y: number, z: number, wait: number, k: number) {
		const paint = (
			[
				[0.4, 1, 0.8],
				[0.78, 0.6, 1],
				[1, 0.55, 0.8],
				[1, 0.88, 0.5],
			] as const
		)[k % 4]!;
		const n = 38;
		for (let i = 0; i < n; i++) {
			// Spread evenly over a ball.
			const up = 1 - ((i + 0.5) / n) * 2;
			const r = Math.sqrt(1 - up * up);
			const a = i * 2.39996;
			const s = 2.3 + (i % 3) * 0.25;
			this.puffs.add(PUFF.spark, x, y, z, {
				vx: Math.cos(a) * r * s,
				vy: up * s + 1.1,
				vz: Math.sin(a) * r * s,
				size: 0.42,
				life: 1.25 + (i % 5) * 0.1,
				wait,
				tint: i % 6 ? [...paint] : [1, 1, 0.92],
			});
		}
	}
	strike(x: number, y: number, z: number, side: Vector3) {
		this.bolt.strike(x, y, z, side);
		this.puffs.add(PUFF.ring, x, 0.1, z, { size: 1.4, grow: 3, life: 0.6, tint: [0.8, 0.7, 1] });
	}
	/** Returns how much lightning is lighting the city. */
	update(x: number, z: number) {
		this.rain.mesh.visible = world.storm.value > 0.02;
		this.rain.eye.set(x, 0, z);
		this.puffs.flush();
		const f = this.bolt.update();
		return this.calm ? f * 0.2 : f;
	}
	dispose() {
		this.root.traverse((o) => {
			if (o instanceof Mesh || o instanceof LineSegments) {
				o.geometry.dispose();
				(o.material as ShaderMaterial).dispose();
			}
		});
	}
}
