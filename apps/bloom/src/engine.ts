import * as T from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { butterfly, grid, N, type Part } from "./pages.ts";
import { Paint, type Stroke, vertexShader } from "./paint.ts";
import { type Backdrop, cutScene } from "./scenery.ts";
import { createSeededRandom } from "./utils/random.ts";

const surface = `
 #ifdef USE_COLOR
 varying vec3 stock;
 #endif
 varying vec2 v;varying float edge;
 uniform sampler2D ids,paint,ink,shadows;
 uniform float id,light,showcase;
 uniform vec3 backing;
 uniform bool pixel;
 varying vec3 face;
 float grain(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){
 vec2 u=vec2(v.x,1.-v.y);
 vec4 c=texture2D(paint,v);
 vec3 paper=vec3(1.,.988,.961);
 #ifdef USE_COLOR
 paper=stock*(.93+.08*v.y+.12*(light-.5)*(v.x-.5));
 #endif
 float line=texture2D(ink,v).a;
 // Keep the high-contrast guide grid on the editing sheet only.
 if(pixel&&showcase>.5)line*=id==0.?0.:.36;
 float region=texture2D(ids,u).r*255.;
 if(id>0.&&abs(region-id)>.4){
   if(showcase<.5&&edge<.5)discard;
   c=vec4(backing,1.);
   line=0.;
 }
 vec3 col=mix(paper*(1.-c.a)+c.rgb,vec3(.17,.13,.22),min(1.,line*1.23));
 if(edge>.5)col=mix(backing,paper,pixel?.08:.48)*(.74+face.x*.17);
 if(id>0.&&showcase>.5){
   float key=dot(face,normalize(vec3(light*2.-1.,.48,.8)));
   col*=vec3(1.04,1.,.966)*(.81+.28*abs(key));
   col+=.04*pow(max(0.,1.-abs(face.z)),2.);
 }
 if(id==0.){if(showcase>.5&&!pixel&&(region>0.||line>.01))col=paper;col*=1.-texture2D(shadows,v).a*(.18+.45*showcase);}
 else col*=1.+showcase*(.12*(.5-u.y)+(light-.5)*.23);
 vec2 p=u*1024.;
 col+=(grain(floor(p))-.5)*.047+(grain(floor(p*vec2(.14,1.)))-.5)*.026;
 gl_FragColor=vec4(col,1.);
 }`;
const paperVertex = `varying float edge;varying vec3 face;${vertexShader.replace("v=uv;", "v=uv;edge=0.;face=normalMatrix*normal;")}`;
const shapeVertex = paperVertex.replace("v=uv;edge=0.;", "v=vec2(uv.x,1000.-uv.y)/1000.;edge=step(abs(normal.z),.1);");
export type Pose = { x: number; y: number; z: number; light: number; backdrop?: Backdrop };
export class Engine extends Paint {
	scene = new T.Scene();
	antennae =
		this.parts !== butterfly
			? []
			: [-1, 1].map((sign) => {
					const path = new T.CatmullRomCurve3(
						[
							[12, 136, 121],
							[32, 214, 137],
							[84, 267, 163],
							[111, 281, 177],
							[116, 303, 179],
							[98, 306, 179],
							[101, 279, 177],
						].map(([x = 0, y = 0, z = 0]) => new T.Vector3(x * sign, y, z)),
					);
					return new T.Mesh(new T.TubeGeometry(path, 48, 3.7, 7, false), new T.MeshBasicMaterial({ color: 0x493257 }));
				});
	board = new T.Group();
	ink = new T.CanvasTexture(this.data.lines);
	shadow = document.createElement("canvas");
	shadows = new T.CanvasTexture(this.shadow);
	light = { value: 0.72 };
	showcase = { value: 0 };
	makeMaterial(id: number, scenic = false) {
		return new T.ShaderMaterial({
			side: T.DoubleSide,
			uniforms: {
				ids: { value: this.ids },
				backing: { value: new T.Color() },
				pixel: { value: this.parts === grid },
				id: { value: id },
				paint: { value: this.target.texture },
				ink: { value: this.ink },
				light: this.light,
				showcase: this.showcase,
				shadows: { value: this.shadows },
			},
			vertexColors: scenic,
			vertexShader: scenic
				? "varying vec3 stock;" + paperVertex.replace("v=uv;", "stock=color;v=position.xy*.001+.5;")
				: id
					? shapeVertex
					: paperVertex,
			fragmentShader: surface,
		});
	}
	base = new T.Mesh(new T.PlaneGeometry(1000, 1000), this.makeMaterial(0));
	pieces = this.parts.map(({ d }, i) => {
		const paths = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths;
		const geo = new T.ExtrudeGeometry(paths[0]!.toShapes(), { depth: 7, bevelEnabled: false, curveSegments: 24 });
		const center = geo.boundingBox ?? new T.Box3().setFromBufferAttribute(geo.getAttribute("position") as T.BufferAttribute);
		const c = center.getCenter(new T.Vector3());
		geo.translate(-c.x, -c.y, 0);
		geo.scale(1, -1, 1);
		const uv = geo.getAttribute("uv"),
			pos = geo.getAttribute("position");
		for (let j = 0; j < uv.count; j++) uv.setXY(j, pos.getX(j) + c.x, c.y - pos.getY(j));
		const m = new T.Mesh(geo, this.makeMaterial(i + 1));
		m.position.set(c.x - 500, 500 - c.y, 0);
		m.userData.home = m.position.y;
		m.userData.x = m.position.x;
		m.visible = false;
		this.board.add(m);
		return m;
	});
	flecks = Array.from({ length: 18 }, (_, i) => {
		const m = new T.Mesh(
			new T.PlaneGeometry(10 + (i % 3) * 3, 7),
			new T.MeshBasicMaterial({ side: T.DoubleSide, color: ["#f77495", "#ffd775", "#67cabb", "#ad82e8", "#ffffff"][i % 5]! }),
		);
		m.visible = false;
		this.board.add(m);
		return m;
	});
	reduced = false;
	paused = false;
	seed = 12;
	raf = 0;
	frame = 0;
	start = performance.now();
	private stage?: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
	private clearStage() {
		const m = this.stage;
		if (!m) return;
		this.board.remove(m);
		m.geometry.dispose();
		m.material.dispose();
		this.stage = undefined;
		this.base.visible = true;
	}
	changeBackdrop(next: Backdrop) {
		this.clearStage();
		this.backdrop = next;
		if (this.showcase.value && next !== "paper") {
			this.stage = new T.Mesh(cutScene(next), this.makeMaterial(0, true));
			this.board.add(this.stage);
			this.base.visible = false;
		}
	}
	constructor(
		parent: HTMLElement,
		parts: Part[],
		public backdrop: Backdrop = "paper",
	) {
		super(parts);
		this.shadow.width = this.shadow.height = 512;
		this.board.add(this.base, ...this.antennae);
		this.scene.add(this.board);
		this.board.position.set(500, 500, 0);
		this.r.domElement.id = "game-canvas";
		parent.appendChild(this.r.domElement);
		this.sync();
	}
	// Regions on the same wing share a hinge angle, even when their paper layers rise at different times.
	private place(i: number, rise: number, wing: number) {
		const m = this.pieces[i]!,
			p = this.parts[i]!;
		const height = this.fills.get(i + 1)?.blockHeight || p.height;
		const h = T.MathUtils.lerp(6 * p.layer, height, rise) + i * 0.015;
		const x = m.userData.x;
		m.position.set(x, m.userData.home, h);
		m.rotation.set(0, 0, 0);
		if (this.parts === grid) {
			m.scale.z = 1 + h / 7;
			m.position.z = 0;
		} else if (this.parts === butterfly && i !== 14) {
			const tilt = 0.35 * wing;
			m.position.z += Math.abs(x) * Math.sin(tilt);
			m.position.x = x * Math.cos(tilt);
			m.rotation.y = -Math.sign(x) * tilt;
		} else m.rotation.y = -x * 0.00045 * rise;
		return h;
	}
	sync(animate = false) {
		this.resetUnfold();
		cancelAnimationFrame(this.raf);
		for (const m of this.flecks) m.visible = false;
		for (const m of this.antennae) m.visible = !!this.showcase.value;
		const ctx = this.shadow.getContext("2d")!;
		ctx.setTransform(0.512, 0, 0, 0.512, 0, 0);
		ctx.clearRect(0, 0, 1000, 1000);
		ctx.shadowColor = "#332336aa";
		ctx.fillStyle = "#39274810";
		this.pieces.forEach((m, i) => {
			m.visible = this.raised.has(i + 1) && !!this.parts[i]!.layer;
			if (!m.visible) return;
			const p = this.parts[i]!,
				fill = this.fills.get(i + 1);
			const h = this.place(i, this.showcase.value, this.showcase.value);
			const under = m.material.uniforms.backing!.value as T.Color;

			under
				.set(fill?.color ?? "#fffaf0")
				.convertLinearToSRGB()
				.multiplyScalar(0.86);
			ctx.shadowOffsetX = (this.light.value - 0.5) * h * 0.6;
			ctx.shadowOffsetY = h * 0.24 + 2;
			ctx.shadowBlur = 4 + h * 0.19;
			ctx.fill(new Path2D(p.d));
		});
		this.shadows.needsUpdate = true;
		if (animate && !this.reduced && !this.paused && this.parts !== grid) this.unfold();
		else this.draw();
	}
	draw = () => {
		this.r.render(this.scene, this.camera);
		const { render, memory } = this.r.info,
			c = this.r.domElement;
		window.__THREE_GAME_DIAGNOSTICS__ = {
			frame: ++this.frame,
			elapsed: (performance.now() - this.start) / 1000,
			score: this.raised.size,
			targetScore: this.parts.length,
			complete: this.parts.length === this.raised.size,
			player: { position: this.board.position, speed: 0 },
			renderer: { calls: render.calls, triangles: render.triangles, geometries: memory.geometries, textures: memory.textures },
			canvas: { clientWidth: c.clientWidth, clientHeight: c.clientHeight, width: N, height: N, dpr: devicePixelRatio },
		};
	};
	pose(): Pose {
		const { x, y, z } = this.board.rotation;
		return { x, y, z, light: this.light.value, backdrop: this.backdrop };
	}
	// A null pose is a legacy gallery entry. Omitted poses keep the current scenery.
	view(show: boolean, pose?: Pose | null, animate = false) {
		this.resetUnfold();
		this.showcase.value = Number(show);
		this.board.rotation.set(show ? -0.65 : 0, show ? -0.32 : 0, show ? 0.12 : 0);
		if (show && pose) {
			this.board.rotation.set(pose.x, pose.y, pose.z);
			this.light.value = pose.light;
		}
		this.changeBackdrop(show && pose !== undefined ? (pose?.backdrop ?? "paper") : this.backdrop);
		this.board.scale.setScalar(show ? 0.84 : 1);
		this.sync(show && animate);
	}
	private restoreUnfold?: () => void;
	private resetUnfold() {
		if (!this.restoreUnfold) return;
		cancelAnimationFrame(this.raf);
		this.restoreUnfold();
		this.restoreUnfold = undefined;
	}
	finishUnfold() {
		if (!this.restoreUnfold) return;
		this.resetUnfold();
		this.draw();
	}
	private unfold() {
		// Cache the settled transforms once. Orbit and export can take over on any frame.
		const rotation = this.board.rotation.clone();
		const scale = this.board.scale.x;
		this.restoreUnfold = () => {
			this.board.rotation.copy(rotation);
			this.board.scale.setScalar(scale);
			for (let i = 0; i < this.pieces.length; i++) this.place(i, 1, 1);
			for (const m of this.antennae) m.scale.z = 1;
		};
		const start = performance.now();
		const tick = () => {
			const t = (performance.now() - start) / 900;
			if (t >= 1 || this.reduced) {
				this.finishUnfold();
				return;
			}
			const turn = t * t * (3 - 2 * t);
			this.board.rotation.set(rotation.x * turn, rotation.y * turn, rotation.z * turn);
			// Ease back early so the page corners stay inside the square viewport.
			this.board.scale.setScalar(scale + (1 - scale) * (1 - t) ** 3);
			const lift = (delay: number) => {
				const u = T.MathUtils.clamp((t - delay) / (1 - delay), 0, 1);
				return u * u * (3 - 2 * u) + 0.36 * Math.sin(Math.PI * u) ** 2;
			};
			const wing = lift(0.08);
			for (let i = 0; i < this.pieces.length; i++) this.place(i, lift(Math.min(0.24, 0.035 * this.parts[i]!.layer)), wing);
			for (const m of this.antennae) m.scale.z = 0.25 + 0.75 * lift(0.18);
			this.draw();
			this.raf = requestAnimationFrame(tick);
		};
		tick();
	}
	pop(id: number, at?: number) {
		const m = this.pieces[id - 1];
		if (!m?.visible || this.reduced) return;
		const start = performance.now(),
			z = m.position.z,
			home = m.position.y,
			rand = createSeededRandom(this.seed + id);
		const angles = this.flecks.map((_, i) => i * 2.4 + rand() * 0.28);
		const tick = () => {
			const t = at ?? Math.min(1, (performance.now() - start) / 800);
			const wave = Math.sin(t * Math.PI) * Math.exp(-t * 2);
			m.position.z = z + 235 * wave;
			m.position.y = home + wave * 115;
			m.rotation.x = Math.sin(t * 10) * Math.exp(-t * 4) * 0.85;
			m.rotation.y = wave * 1.18;
			this.flecks.forEach((f, i) => {
				const a = angles[i]!,
					r = (0.3 + (i % 4) * 0.12) * 420 * Math.sqrt(t);
				f.visible = t > 0.05 && t < 0.95;
				f.position.set(m.position.x + Math.cos(a) * r, m.position.y + Math.sin(a) * r + 240 * t - 360 * t * t, 220);
				f.scale.setScalar(2.6 * Math.sin(t * Math.PI));
				f.rotation.set(t * 8, a + t * 4, a + t * 5);
			});
			this.draw();
			if (at !== undefined || this.paused) return;
			if (t < 1) this.raf = requestAnimationFrame(tick);
			else this.sync();
		};
		tick();
	}
	history(back: boolean) {
		const from = back ? this.log : this.redo,
			to = back ? this.redo : this.log;
		const s = from.pop();
		if (s) to.push(s);
		this.reset();
		this.sync();
	}
	play(log: Stroke[]) {
		for (const t of this.snapshots.values()) t.dispose();
		this.snapshots.clear();
		this.log = log;
		this.reset();
		this.sync();
	}
	override dispose() {
		this.clearStage();
		cancelAnimationFrame(this.raf);
		for (const m of [...this.antennae, ...this.flecks, ...this.pieces, this.base]) {
			m.geometry.dispose();
			m.material.dispose();
		}
		this.shadows.dispose();
		this.ink.dispose();
		super.dispose();
	}
}
