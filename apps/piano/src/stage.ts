import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import dusk from "./dusk.webp";
import { AdaptiveScale, type Quality, renderRatio } from "./quality.ts";

export const slots = [0.5, 1, 1.5, 2, 2.5, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7.5];
export function mountStage(canvas: HTMLCanvasElement, board: HTMLElement, mode: Quality) {
	const ctx = canvas.getContext("webgl2", { alpha: true, antialias: mode !== "Performance" });
	if (!ctx) return;
	const renderer = new T.WebGLRenderer({ canvas, context: ctx, alpha: true });
	const scene = new T.Scene();
	const debug = location.search.includes("pianoDebug") ? (window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }) : undefined;

	const camera = new T.OrthographicCamera(0, 1, 1, 0, 1, 2000);
	camera.position.z = 1000;
	const scale = new AdaptiveScale();
	const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const texture = new T.TextureLoader().load(dusk, () => {
		dirty = true;
	});
	texture.colorSpace = T.SRGBColorSpace;
	const uniforms = {
		photo: { value: texture },
		clock: { value: 0 },
		crop: { value: new T.Vector2() },
		detail: { value: mode === "Ultra" ? 1 : 0 },
	};
	const sky = new T.Mesh(
		new T.PlaneGeometry(1, 1),
		new T.ShaderMaterial({
			uniforms,
			vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy*2.,.99,1.);}`,
			fragmentShader: `varying vec2 v;
 uniform sampler2D photo;
 uniform vec2 crop;
 uniform float clock,detail;
 void main(){
 vec2 p=(v-vec2(.5,.61))*crop+vec2(.5,.5);
 float water=1.-smoothstep(.27,.36,p.y);
 float wave=sin(p.y*480.+clock*1.4+sin(p.x*35.))+sin(p.y*327.+p.x*33.-clock);
 p.y+=water*.00135*wave;
 vec3 col=texture2D(photo,p).rgb;
 col+=water*detail*.018*pow(max(0.,wave*.5),5.);
 col*=.27+.68*smoothstep(.25,.55,v.y);
 col*=1.-.48*smoothstep(.62,.96,v.y);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
		}),
	);
	sky.frustumCulled = false;
	scene.add(sky);
	const light = new T.DirectionalLight(0xfff5ee, 2);
	light.position.set(-2, 4, 6);
	const rim = new T.DirectionalLight(0xc9bcff, mode === "Ultra" ? 2 : 1);
	rim.position.set(2, -5, 1);
	scene.add(light, rim, new T.HemisphereLight(0xfffaff, 0xb5b8d9, 1.75));
	const keys = slots.map((slot) => {
		const black = Number.isInteger(slot);
		const mat = new T.MeshStandardMaterial({ roughness: black ? 0.28 : 0.43, metalness: black ? 0.28 : 0.04 });
		const mesh = new T.Mesh(new RoundedBoxGeometry(1, 2, 0.3, mode === "Performance" ? 1 : 3, 0.077), mat);
		scene.add(mesh);
		return { mesh, mat, black, slot, base: 0 };
	});
	const count = 96;
	const positions = new T.BufferAttribute(new Float32Array(count * 3), 3);
	const particles = new T.BufferGeometry();
	particles.setAttribute("position", positions);
	const dust = new T.Points(
		particles,
		new T.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			uniforms: { size: { value: 1 } },
			vertexShader: `uniform float size;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size*position.z;}`,
			fragmentShader: `void main(){vec2 d=abs(gl_PointCoord-.5);float a=clamp(1.-length(d)*2.,0.,1.);
 gl_FragColor=vec4(1.,.91,.78,a*a+max(0.,1.-d.x*d.y*135.)*a);}`,
		}),
	);
	dust.frustumCulled = false;
	scene.add(dust);
	const burst = Array.from({ length: 4 }, () => ({ time: -Infinity, x: 0 }));
	let cursor = 0,
		w = 1,
		h = 1,
		top = 0,
		rail = 0,
		raf = 0,
		dirty = true,
		resizePending = true,
		paused = false;
	const limits = ctx.getParameter(ctx.MAX_VIEWPORT_DIMS);
	const max = ctx.getParameter(ctx.MAX_RENDERBUFFER_SIZE);
	function buffer(r: number) {
		renderer.setDrawingBufferSize(w, h, r);
		dust.material.uniforms.size!.value = r * Math.min(2.5, Math.max(0.75, h / 760));
		canvas.dataset.resolution = `${canvas.width}×${canvas.height}`;
	}
	function resize() {
		const box = canvas.getBoundingClientRect(),
			b = board.getBoundingClientRect();
		w = Math.max(1, box.width);
		h = Math.max(1, box.height);
		camera.right = w;
		camera.top = h;
		camera.updateProjectionMatrix();
		const ratio = renderRatio(mode, w, h, devicePixelRatio, Math.min(max, limits[0]), Math.min(max, limits[1]));
		scale.reset(w, h, ratio);
		buffer(mode === "Auto" ? scale.ratio : ratio);
		const aspect = w / h / (4096 / 1756);
		uniforms.crop.value.set(Math.min(1, aspect * 0.86), Math.min(1.18, 1 / aspect));
		top = h - b.top + box.top;
		rail = h - (board.parentElement?.getBoundingClientRect().top ?? b.top) + box.top;
		for (const k of keys) {
			const height = b.height * (k.black ? 0.595 : 1);
			k.mesh.scale.set((b.width / 8) * (k.black ? 0.6 : 1) - 2, height / 2, k.black ? 65 : 36);
			k.base = top - height / 2;
			k.mesh.position.set(b.left - box.left + (b.width * k.slot) / 8, k.base, k.black ? 17 : 0);
		}
	}
	// ResizeObserver runs after animation callbacks. Changing the drawing buffer
	// there would clear the finished frame just before Chrome composites it.
	const observer = new ResizeObserver(() => {
		resizePending = true;
	});
	observer.observe(canvas);
	observer.observe(board);
	let active: number[] = [],
		lit: number[] = [];
	function draw(now: number) {
		raf = 0;
		if (paused) return;
		if (!reduced || dirty || resizePending) {
			dirty = false;
			if (resizePending) {
				resizePending = false;
				resize();
			} else if (mode === "Auto" && scale.observe(now)) buffer(scale.ratio);
			uniforms.clock.value = reduced ? 0 : now / 1000;
			keys.forEach(({ mesh, mat, black, base }, i) => {
				const down = active.includes(i);
				mesh.position.y = base - (down ? 4 : 0);
				mat.color.setHex(down ? 0x7ae2dd : lit.includes(i) ? 0xb7a0ff : black ? 0x222136 : 0xfaf7ff);
				mat.emissive.setHex(lit.includes(i) ? 0x301657 : 0);
			});
			for (let j = 0; j < count; j++) {
				const b = burst[Math.floor(j / 24)]!;
				const t = (now - b.time) / 850;
				const angle = j * 2.4;
				if (t < 0 || t >= 1 || reduced) positions.setXYZ(j, -10, -10, 0);
				else
					positions.setXYZ(
						j,
						b.x + Math.cos(angle) * t * Math.min(w * 0.12, h * 0.125),
						rail + h * ((0.09 + (j % 9) * 0.022) * t - 0.055 * t * t),
						(1 - t) * (11 + (j % 6)),
					);
			}
			positions.needsUpdate = true;
			renderer.render(scene, camera);
			if (debug) debug.__THREE_GAME_DIAGNOSTICS__ = { renderer: { ...renderer.info.memory, ...renderer.info.render }, mode };
			if (!canvas.dataset.calls) {
				canvas.dataset.calls = String(renderer.info.render.calls);
				canvas.dataset.triangles = String(renderer.info.render.triangles);
			}
		}
		raf = requestAnimationFrame(draw);
	}
	raf = requestAnimationFrame(draw);
	return {
		hit(i: number) {
			burst[cursor++ % 4] = { time: performance.now(), x: keys[i]!.mesh.position.x };
		},
		update(held: number[], target: number[], stop: boolean) {
			active = held;
			lit = target;
			paused = stop;
			dirty = true;
			if (!paused && !raf) raf = requestAnimationFrame(draw);
		},
		dispose() {
			if (debug) delete debug.__THREE_GAME_DIAGNOSTICS__;
			observer.disconnect();
			cancelAnimationFrame(raf);
			for (const m of [sky, dust, ...keys.map((k) => k.mesh)]) {
				m.geometry.dispose();
				m.material.dispose();
			}
			texture.dispose();
			renderer.dispose();
		},
	};
}
