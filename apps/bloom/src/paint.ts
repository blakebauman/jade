import * as T from "three";
import { maps, N, type Part } from "./pages.ts";
import { patterns, type Symmetry } from "./symmetry.ts";

export const tools = ["Fill", "Pencil", "Marker", "Watercolor", "Airbrush", "Glitter", "Eraser"];
export type Stroke = {
	id: number;
	symmetry?: Symmetry;
	// Pixel tool gestures have one ID per point. Old single-cell fills remain valid.
	cells?: number[];
	blockHeight?: number;
	color: string;
	end?: string;
	tool: string;
	size: number;
	lock: boolean;
	points: number[][];
	up?: number[];
	down?: number[];
};
export const vertexShader = "varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const pigment = `
 varying vec2 v;
 uniform sampler2D ids;
 uniform vec3 color,second,a,b;
 uniform float id,kind,radius; uniform vec4 basis;
 uniform bool locked; uniform vec2 bounds;
 float noiseAt(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 void main(){
 vec2 u=vec2(v.x,1.-v.y);
 if(locked&&abs(texture2D(ids,u).r*255.-id)>.4)discard;
 if(kind==0.){gl_FragColor=vec4(mix(color,second,smoothstep(bounds.x,bounds.y,u.y*.7+u.x*.3)),1.);return;}
 vec2 p=u*1000.-a.xy,d=b.xy-a.xy;
 float t=clamp(dot(p,d)/max(.001,dot(d,d)),0.,1.);
 vec2 delta=(p-d*t)/(radius*mix(a.z,b.z,t));
 float r=length(delta);
 vec2 cell=floor(gl_FragCoord.xy);float n=noiseAt(cell);
 if(kind==2.){
 delta=vec2(dot(delta,basis.xz),dot(delta,basis.yw));
 r=length(vec2(delta.x+.45*delta.y,delta.y*1.7));
 }
 if(r>1.)discard;
 float alpha=1.;vec3 c=color;
 if(kind==1.){alpha=smoothstep(.08,.95,n)*(1.-.38*r);c*=.85+.2*n;}
 if(kind==2.){alpha=.86;c*=.95+.08*noiseAt(vec2(cell.x,0.));}
 if(kind==3.){float cloud=noiseAt(floor(cell/9.));alpha=.23+.22*cloud+.26*smoothstep(.75,1.,r);c+=.14*(1.-r)-.12*r+.06*n;}
 if(kind==4.)alpha=pow(1.-r,2.)*(.4+.6*n);
 if(kind==5.){float flake=noiseAt(floor(cell/4.));c=flake>.84?vec3(1.,.97,.85):c*(.6+.65*flake)+.22*n;}
 gl_FragColor=vec4(c,alpha);
 }`;
export class Paint {
	r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
	target = new T.WebGLRenderTarget(N, N, { depthBuffer: false });
	camera = new T.OrthographicCamera(0, 1000, 1000, 0, 1, 3000);
	data: ReturnType<typeof maps>;
	ids: T.DataTexture;
	uniforms = {
		ids: { value: null as T.DataTexture | null },
		color: { value: new T.Vector3() },
		second: { value: new T.Vector3() },
		id: { value: 0 },
		a: { value: new T.Vector3() },
		b: { value: new T.Vector3() },
		kind: { value: 0 },
		basis: { value: new T.Vector4(1, 0, 0, 1) },
		radius: { value: 1 },
		locked: { value: true },
		bounds: { value: new T.Vector2() },
	};
	brush = new T.Mesh(
		new T.PlaneGeometry(1000, 1000),
		new T.ShaderMaterial({
			uniforms: this.uniforms,
			vertexShader,
			fragmentShader: pigment,
			transparent: true,
			depthTest: false,
			blending: T.CustomBlending,
			blendSrc: T.SrcAlphaFactor,
			blendDst: T.OneMinusSrcAlphaFactor,
			blendSrcAlpha: T.OneFactor,
		}),
	);
	log: Stroke[] = [];
	redo: Stroke[] = [];
	snapshots = new Map<number, T.WebGLRenderTarget>();
	raised = new Set<number>();
	protected fills = new Map<number, Stroke>();
	private sparse = new Set<number>();
	private pixels = new Uint8Array(0);
	constructor(public parts: Part[]) {
		this.data = maps(parts);
		this.ids = new T.DataTexture(this.data.pixels, N, N, T.RedFormat);
		this.ids.needsUpdate = true;
		this.uniforms.ids.value = this.ids;
		this.r.setSize(N, N, false);
		this.camera.position.z = 1600;
		this.brush.position.set(500, 500, 0);
		this.r.setClearColor(0, 0);
		this.reset();
	}
	id(x: number, y: number) {
		return x < 0 || y < 0 || x >= 1000 || y >= 1000 ? 0 : this.data.pixels[Math.floor((y * N) / 1000) * N + Math.floor((x * N) / 1000)]!;
	}
	reset() {
		const step = Math.max(0, ...[...this.snapshots.keys()].filter((n) => n <= this.log.length));
		this.r.setRenderTarget(this.target);
		this.r.clear();
		this.r.setRenderTarget(null);
		if (step) this.r.copyTextureToTexture(this.snapshots.get(step)!.texture, this.target.texture);
		this.raised.clear();
		this.sparse.clear();
		this.fills.clear();
		this.log.forEach((s, i) => {
			if (i >= step) this.paint(s);
			this.apply(s);
		});
	}
	apply(s: Stroke) {
		if (s.tool === "Fill") for (const id of s.cells ?? [s.id]) this.fills.set(id, s);
		if (s.cells && s.tool === "Eraser") for (const id of s.cells) this.fills.delete(id);

		for (const id of s.up ?? []) {
			this.raised.add(id);
			if (s.tool === "Pop") this.sparse.add(id);
			else this.sparse.delete(id);
		}
		for (const id of s.down ?? []) {
			this.raised.delete(id);
			this.sparse.delete(id);
		}
	}
	commit(s: Stroke) {
		if (s.cells) {
			if (s.tool === "Eraser") s.down = s.cells;
			else s.up = s.cells;
		} else if (s.tool === "Fill" || s.tool === "Pop") {
			if (s.id) s.up = [s.id];
		} else if (this.parts[0]!.layer) {
			// Locked strokes need only their own cutout. Coordinates in the ID texture
			// start at the top while render target readback starts on the bottom.
			const { left, top, right, bottom } = s.lock ? this.data.ranges[s.id]! : { left: 0, top: 0, right: N, bottom: N };
			const width = right - left,
				height = bottom - top;
			const count = new Uint32Array(this.parts.length + 1);
			const hasPaint = new Uint8Array(count.length);
			const bytes = this.read(left, N - bottom, width, height);
			for (let row = 0; row < height; row++) {
				const offset = (bottom - 1 - row) * N + left;
				for (let col = 0; col < width; col++) {
					const alpha = bytes[(row * width + col) * 4 + 3]!;
					if (alpha === 0) continue;
					const id = this.data.pixels[offset + col]!;
					hasPaint[id] = 1;
					if (alpha > 30) count[id]!++;
				}
			}
			s.up = [];
			s.down = [];
			for (let i = 1; i < count.length; i++) {
				if (s.lock && s.id !== i) continue;
				const covered = count[i]! >= 0.85 * this.data.totals[i]!;
				if (s.tool !== "Eraser" && covered && !this.raised.has(i)) s.up.push(i);
				// A manual pop deliberately allows sparse coverage. Keep it raised until
				// the last mark is erased, even when the eraser crosses several regions.
				if (s.tool === "Eraser" && this.raised.has(i) && !covered && (!this.sparse.has(i) || !hasPaint[i])) s.down.push(i);
			}
		}
		this.apply(s);
		this.log.push(s);
		this.redo = [];
		for (const [n, t] of this.snapshots)
			if (n >= this.log.length) {
				t.dispose();
				this.snapshots.delete(n);
			}
		if (this.log.length % 12 === 0) {
			const snap = this.target.clone();
			this.r.initRenderTarget(snap);
			this.r.copyTextureToTexture(this.target.texture, snap.texture);
			this.snapshots.set(this.log.length, snap);
			if (this.snapshots.size > 3) {
				const n = this.snapshots.keys().next().value!;
				this.snapshots.get(n)!.dispose();
				this.snapshots.delete(n);
			}
		}
	}
	read(x = 0, y = 0, width = N, height = N) {
		const length = width * height * 4;
		if (this.pixels.length < length) this.pixels = new Uint8Array(length);
		const bytes = this.pixels.subarray(0, length);
		this.r.readRenderTargetPixels(this.target, x, y, width, height, bytes);
		return bytes;
	}

	paint(s: Stroke, start = 0, end = s.points.length) {
		if (!s.points.length) return;
		const u = this.uniforms;
		u.id.value = s.id;
		const range = this.data.ranges[s.id]!;
		u.bounds.value.set(range.min, range.max);
		u.locked.value = !!s.cells || s.lock || s.tool === "Fill";
		u.color.value.fromArray(new T.Color(s.color).convertLinearToSRGB().toArray());
		u.second.value.fromArray(new T.Color(s.end || s.color).convertLinearToSRGB().toArray());
		u.kind.value = s.cells ? 0 : tools.indexOf(s.tool);
		u.radius.value = s.size;
		this.brush.material.blendSrc = s.tool === "Eraser" ? T.ZeroFactor : T.SrcAlphaFactor;
		this.brush.material.blendSrcAlpha = s.tool === "Eraser" ? T.ZeroFactor : T.OneFactor;
		this.r.autoClear = false;
		this.r.setRenderTarget(this.target);
		const copies = patterns[s.symmetry ?? "off"].bases;
		// Keep all copies of a sample together. Coalescing and timelapse chunk sizes
		// must never change blend order when two copies overlap.
		for (let i = start; i < end; i++) {
			if (s.cells) {
				const id = s.cells[i]!,
					bounds = this.data.ranges[id]!;
				u.id.value = id;
				u.bounds.value.set(bounds.min, bounds.max);
				this.r.setScissor(bounds.left, N - bounds.bottom, bounds.right - bounds.left, bounds.bottom - bounds.top);
				this.r.setScissorTest(true);
				this.r.render(this.brush, this.camera);
				continue;
			}
			const previous = s.points[i - 1] ?? s.points[i]!,
				current = s.points[i]!;
			for (const [xx, xy, yx, yy] of copies) {
				u.basis.value.set(xx, xy, yx, yy);
				const a = u.a.value.fromArray(previous),
					b = u.b.value.fromArray(current);
				if (xx !== 1 || yy !== 1) {
					const x = a.x - 500,
						y = a.y - 500,
						dx = b.x - 500,
						dy = b.y - 500;
					a.set(500 + x * xx + y * xy, 500 + x * yx + y * yy, a.z);
					b.set(500 + dx * xx + dy * xy, 500 + dx * yx + dy * yy, b.z);
					// A tap at the pivot or a line down the mirror axis needs only one coat.
					if (a.x === previous[0] && a.y === previous[1] && b.x === current[0] && b.y === current[1]) continue;
				}
				if (s.tool !== "Fill") {
					const pad = s.size * 2 + 3;
					if (Math.max(a.x, b.x) < -pad || Math.max(a.y, b.y) < -pad || Math.min(a.x, b.x) > 1000 + pad || Math.min(a.y, b.y) > 1000 + pad)
						continue;
					this.r.setScissor(
						Math.floor(((Math.min(a.x, b.x) - pad) * N) / 1000),
						Math.floor(((1000 - Math.max(a.y, b.y) - pad) * N) / 1000),
						Math.ceil(((Math.abs(a.x - b.x) + pad * 2) * N) / 1000),
						Math.ceil(((Math.abs(a.y - b.y) + pad * 2) * N) / 1000),
					);
					this.r.setScissorTest(true);
				}
				this.r.render(this.brush, this.camera);
			}
		}
		this.r.setScissorTest(false);
		this.r.setRenderTarget(null);
		this.r.autoClear = true;
	}
	dispose() {
		this.brush.geometry.dispose();
		this.brush.material.dispose();
		this.ids.dispose();
		this.target.dispose();
		for (const s of this.snapshots.values()) s.dispose();
		this.r.dispose();
		this.r.domElement.remove();
	}
}
