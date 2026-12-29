import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import lookout from "./assets/lookout.glb?url";
import alpine from "./assets/sky0.webp?url";
import snow from "./assets/sky1.webp?url";
import autumn from "./assets/sky2.webp?url";
import mesa from "./assets/sky3.webp?url";
import { drawingSize } from "./display.ts";
import { ghost } from "./ghost.ts";
import { makeHero } from "./hero.ts";
import { type RaceBook, type Run, sample } from "./pace.ts";
import { biomeFor, type Control, Ride, step } from "./ride.ts";
import { RideSound } from "./sound.ts";
import { across, groundAt, groundPitch } from "./surface.ts";
import { tirePrint } from "./tracks.ts";
import { buildWorld } from "./world.ts";

const climates = {
	Alpine: { sky: alpine, fog: 0xc4dddf, sun: 0xffedcf, ground: 0xffd1a1, dust: [0xa76132, 0xe2b76c, 0x764627] },
	Snowline: { sky: snow, fog: 0xe2e4fb, sun: 0xffeee9, ground: 0xaebce9, dust: [0xffffff, 0xaadfff, 0xe3efff] },
	Autumn: { sky: autumn, fog: 0xffcc91, sun: 0xffc27b, ground: 0xf2a36f, dust: [0xfa951d, 0xb63615, 0xdcb41e] },
	Sedona: { sky: mesa, fog: 0xfad1b2, sun: 0xffdfae, ground: 0xf79463, dust: [0xd85c2f, 0xf49a4a, 0xb13b21] },
};

const bindings: Record<string, Control> = {
	ArrowLeft: "left",
	KeyA: "left",
	ArrowRight: "right",
	KeyD: "right",
	ArrowUp: "pedal",
	KeyW: "pedal",
	ArrowDown: "brake",
	KeyS: "brake",
	Space: "jump",
	KeyX: "trick",
};
function dispose(root: T.Object3D) {
	root.traverse((o) => {
		if (o instanceof T.Mesh || o instanceof T.Points) {
			o.geometry.dispose();
			for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
				for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose();
				m.dispose();
			}
			if (o instanceof T.InstancedMesh) o.dispose();
		}
	});
}
export function mount(
	host: HTMLElement,
	signal: AbortSignal,
	seed: number,
	book: RaceBook,
	notify: (ride: Ride, target?: Run) => void,
	paid: (ride: Ride) => void,
	initialMute = false,
	showGhost = true,
) {
	const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
	const canvas = renderer.domElement;
	host.appendChild(canvas);
	const gl = renderer.getContext();
	// CPU WebGL backends can stall input for seconds on high resolution shadow passes.
	const debug = gl.getExtension("WEBGL_debug_renderer_info");
	const software = !!debug && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
	renderer.shadowMap.enabled = !software;
	renderer.shadowMap.type = T.PCFShadowMap;
	const scene = new T.Scene(),
		camera = new T.PerspectiveCamera(52, 1, 0.06, 220);
	const biome = biomeFor(seed);
	const climate = climates[biome];
	const sky = new T.TextureLoader().load(climate.sky);
	sky.colorSpace = T.SRGBColorSpace;
	scene.background = sky;
	scene.fog = new T.FogExp2(climate.fog, biome === "Sedona" ? 0.009 : 0.012);
	const sun = new T.DirectionalLight(climate.sun, 2.55);
	sun.castShadow = !software;
	const coarse = matchMedia("(pointer: coarse)");
	const shadowSize = coarse.matches ? 1024 : 2048;
	sun.shadow.mapSize.set(shadowSize, shadowSize);
	Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 70 });
	sun.shadow.normalBias = 0.024;
	sun.shadow.bias = -0.00025;
	scene.add(new T.HemisphereLight(0xe0f3ff, climate.ground, 1.66), sun, sun.target);
	const motion = matchMedia("(prefers-reduced-motion: reduce)");
	let chase = 0,
		rise = 0,
		velocity = 0,
		heading = 0;
	const trace = tirePrint(scene, biome === "Snowline");
	const hero = makeHero(),
		sound = new RideSound();
	scene.add(hero.root);
	const dust = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), new T.MeshLambertMaterial(), 56);
	dust.frustumCulled = false;
	scene.add(dust);
	const bits = Array.from({ length: dust.count }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0 }));
	const dummy = new T.Object3D();
	let index = 0,
		spray = 0;
	const leaf = biome === "Autumn";
	for (let i = 0; i < dust.count; i++) dust.setColorAt(i, new T.Color(climate.dust[i % 3]!));
	function scatter(n: number) {
		if (motion.matches) return;
		const { trail: t, d, offset, slip } = ride;
		const burst = n > 10;
		const scale = burst ? 2 : 1 + slip;
		for (let i = 0; i < n; i++) {
			const b = bits[index++ % bits.length]!;
			b.p.set(t.x(d) + across(offset) - 0.56 * t.slope(d), groundAt(t, d, across(offset)) + 0.18, -d + 0.58);
			b.v.set((Math.random() - 0.5) * scale * 4 - across(ride.lateral) * 0.37, Math.random() * scale * 2.3, Math.random() * 3);
			b.life = leaf ? 0.58 : 0.38;
		}
	}
	let muted = initialMute,
		freeze = false;
	let target: Run | undefined, recording: Run;
	let rival: ReturnType<typeof ghost> | undefined;
	function create(s: number) {
		target = book.find(s);
		recording = { seed: s, poses: [] };
		const rider = new Ride(s, (name) => {
			sound.event(name);
			if (name === "finish") {
				sample(recording, ride);
				book.save(recording);
				paid(ride);
			}
			if (name === "land" || name === "crash") scatter(name === "crash" ? 44 : Math.round(12 + ride.impact * 20));
		});
		sample(recording, rider);
		return rider;
	}
	function advance() {
		ride.tick();
		if (ride.phase === "riding") sample(recording, ride);
	}
	let ride = create(seed),
		visible = buildWorld(scene, ride.trail, software);
	new GLTFLoader().load(lookout, ({ scene: tower }) => {
		if (signal.aborted) return dispose(tower);
		const t = ride.trail,
			d = 607;
		const bounds = new T.Box3().setFromObject(tower);
		const scale = 12 / bounds.getSize(new T.Vector3()).y;
		tower.scale.multiplyScalar(scale);
		tower.position.set(t.x(d) - 7.6, groundAt(t, d, -7.6) - 1.25 - bounds.min.y * scale, -d);
		scene.add(tower);
	});

	const dimensionLimit = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), renderer.capabilities.maxTextureSize);
	let density = 0;
	function resizeCanvas() {
		const w = host.clientWidth,
			h = host.clientHeight;
		if (!w || !h) return;
		density = window.devicePixelRatio;
		camera.aspect = w / h;
		const size = drawingSize(w, h, density, coarse.matches, dimensionLimit, software);
		if (canvas.width !== size.width || canvas.height !== size.height) renderer.setSize(size.width, size.height, false);
	}
	const resize = new ResizeObserver(resizeCanvas);
	coarse.addEventListener("change", resizeCanvas, { signal });
	resizeCanvas();
	resize.observe(host);
	function sync() {
		sound.update(ride.speed, ride.air > 0, ride.keys.has("brake"), ride.phase === "riding" && !muted, ride);
		notify(ride, target);
	}
	function pause() {
		if (ride.phase !== "riding") return;
		ride.clearInput();
		ride.phase = "paused";
		sync();
	}
	function start(retry = false) {
		if (retry || ride.phase === "finished") {
			ride = create(seed);
			trace(ride);
			for (const b of bits) b.life = 0;
		}
		if (!muted) sound.unlock();
		ride.phase = "riding";
		sync();
	}
	window.addEventListener("blur", pause, { signal });
	document.addEventListener(
		"visibilitychange",
		() => {
			if (document.hidden) pause();
		},
		{ signal },
	);
	window.addEventListener(
		"keydown",
		(e) => {
			if (e.altKey || e.metaKey || e.ctrlKey || e.target instanceof HTMLSelectElement) return;
			if ((e.code === "Escape" || e.code === "KeyP") && !e.repeat) {
				if (ride.phase === "paused") start();
				else pause();
			}
			if (e.code === "KeyR" && !e.repeat) start(true);
			const k = bindings[e.code];
			if (k && ride.phase === "riding") {
				e.preventDefault();
				if (!e.repeat) ride.press(k);
			}
		},
		{ signal },
	);
	window.addEventListener(
		"keyup",
		(e) => {
			const k = bindings[e.code];
			if (k) ride.keys.delete(k);
		},
		{ signal },
	);
	let bikePitch = 0;
	let lastDraw = -Infinity;
	let last = performance.now(),
		carry = 0,
		lastUi = 0,
		blend = 1,
		frame = 0;
	const diagnostics = {
		get renderer() {
			const { calls, triangles } = renderer.info.render;
			return { calls, triangles, ...renderer.info.memory };
		},
		get state() {
			return {
				reduced: motion.matches,
				raceTarget: target?.seed,
				fov: camera.fov,
				section: ride.sectionName,
				load: ride.load,
				slip: ride.slip,
				phase: ride.phase,
				d: ride.d,
				air: ride.air,
				frame,
				score: ride.score,
				seed,
				falls: ride.falls,
				offset: ride.offset,
			};
		},
	};
	if (import.meta.env.DEV) {
		Object.assign(window, {
			__THREE_GAME_DIAGNOSTICS__: diagnostics,
			__THREE_GAME_TEST_HOOKS__: {
				setState(name: string) {
					if (!["active-play", "late-game", "crash"].includes(name)) throw Error(name);
					ride = create(seed);
					ride.phase = "riding";
					blend = 0;
					const target = name === "late-game" ? 726 : 25;
					for (let i = 0; ride.d < target && i < 18000; i++) advance();
					if (name === "crash") {
						ride.press("right");
						for (let i = 0; ride.recovery <= 0 && ride.phase === "riding" && i < 1200; i++) advance();
						for (let i = 0; i < 37; i++) advance();
					}
					sync();
					return { state: name };
				},
				setPausedForScreenshot(value: boolean) {
					freeze = value;
				},
			},
		});
	}
	function render(now: number) {
		// Moving a window between displays can change density without a CSS resize.
		if (density !== window.devicePixelRatio) resizeCanvas();
		const dt = Math.min(0.1, (now - last) / 1000);
		last = now;
		const r = ride,
			t = r.trail;
		const live = !freeze && r.phase === "riding";
		// Keep late texture loads and resizes visible without running a full-rate menu.
		if (!live && !freeze && now - lastDraw < 100 && frame > 4) return;
		lastDraw = now;
		if (live) {
			carry += dt;
			while (carry >= step) {
				advance();
				carry -= step;
			}
			if (now - lastUi > 50 || ride.phase === "finished") {
				sync();
				lastUi = now;
			}
		}
		if (r.phase === "ready") blend = 1;
		else if (motion.matches) blend = 0;
		else if (live) blend = Math.max(0, blend - dt * 1.85);
		const b = blend * blend * (3 - 2 * blend);
		const d = r.d,
			x = t.x(d) + across(r.offset),
			slope = t.slope(d),
			y = groundAt(t, d, across(r.offset));
		visible(d);
		trace(r);
		const ramp = r.ramp;
		const lean = T.MathUtils.clamp(r.lean, -0.64, 0.64);
		hero.root.position.set(x, y + r.air + ramp, -d);
		const grade = Math.atan(
			(groundPitch(t, d, across(r.offset)) + r.rampPitch) * T.MathUtils.lerp(1 / Math.hypot(1, slope), Math.cos(1.18), b),
		);
		// Keep the bike on its flight path over rollers. Blend back to the ground as the tires touch.
		const pitch = r.air ? T.MathUtils.lerp(grade, r.flightPitch, Math.min(1, r.air * 3)) : grade;
		bikePitch = r.air ? T.MathUtils.damp(bikePitch, pitch, 14, live ? dt : 0) : pitch;
		hero.root.rotation.set(
			bikePitch,
			r.heading + Math.PI * 2 * r.spin + b * (1.18 + Math.atan(t.slope(0))),
			-r.crashSide * Math.sin(Math.PI * Math.max(0, r.recovery)) * (motion.matches ? 0.36 : 1.15),
			"YXZ",
		);
		hero.update(r.wheelTravel, lean, r.air, r.load, r.speed, r.keys.has("pedal"), r.keys.has("brake"), r);
		sun.target.position.set(x, y - 1, -d - 6);
		sun.position.set(x - 19, y + 25, -d - 13);
		const vert = camera.aspect < 0.92;
		const calm = motion.matches;
		const opponent = showGhost && !calm ? target : undefined;
		if (opponent && !rival) rival = ghost(scene);
		rival?.(r, opponent);
		const damp = (prev: number, target: number, rate: number) =>
			d === 0 || Math.abs(d + camera.position.z) > 16 ? target : T.MathUtils.damp(prev, target, rate, live ? dt : 0);
		chase = damp(chase, across(r.offset), 12);
		rise = damp(rise, r.air + ramp + (y - t.base(d)) * 0.6, 7);
		velocity = damp(velocity, r.speed, 3);
		heading = damp(heading, Math.atan((t.x(d + 11) - t.x(d)) / 11), 9);
		const dir = heading;
		const follow = (vert ? 5.95 : 4.5) + (calm ? 0.35 : velocity * 0.025);
		const base = t.base(d);
		const kick = calm ? 0 : r.squash * r.impact * 0.055;
		camera.position.set(
			T.MathUtils.lerp(t.x(d) + chase - follow * Math.sin(dir), x - (vert ? 0.14 : 1.07), b),
			base + T.MathUtils.lerp((vert ? 4.9 : 4.18) + rise * (calm ? 0.43 : 0.67) - kick, vert ? 1.95 : 1.38, b),
			-d + T.MathUtils.lerp(follow * Math.cos(dir), vert ? 4.67 : 3.04, b),
		);
		camera.lookAt(
			T.MathUtils.lerp(t.x(d + 6) + chase * 0.76, x - (vert ? 0 : 0.57 * Math.min(camera.aspect, 2.25)), b),
			base + T.MathUtils.lerp(r.phase === "finished" && vert ? -4.6 : -0.68 + rise * (calm ? 0.22 : 0.42), vert ? -0.075 : 0.91, b),
			-d - 6 * (1 - b),
		);
		if (!calm) camera.rotateZ(lean * 0.032);
		// Tighten the chase lens a little on ultrawide displays to limit edge distortion.
		const wide = T.MathUtils.smoothstep(camera.aspect, 1.85, 2.6);
		camera.fov = T.MathUtils.lerp((vert ? 65 : 54 - 7 * wide) + (calm ? 5 : velocity * 0.31), vert ? 52 : 44, b);
		camera.updateProjectionMatrix();
		const skyAspect = sky.image ? sky.image.width / sky.image.height : 2.34;
		sky.repeat.set(Math.min(1, camera.aspect / skyAspect), Math.min(1, skyAspect / camera.aspect));
		sky.offset.set((1 - sky.repeat.x) * (0.5 + (calm ? 0 : dir * 0.37)), (1 - sky.repeat.y) * 0.5);
		dust.visible = !calm;
		if (live && !calm && !r.air && !r.ramp && r.speed > 8) {
			spray += dt * r.speed * (1.8 + 5 * r.slip + (r.keys.has("brake") ? 4 : 0));
			scatter(Math.floor(spray));
			spray %= 1;
		}
		for (let i = 0; i < bits.length; i++) {
			const bit = bits[i]!;
			if (live && bit.life > 0) {
				bit.life -= dt;
				bit.v.y -= dt * (leaf ? 8 : 16);
				bit.p.addScaledVector(bit.v, dt);
			}
			dummy.position.copy(bit.p);
			const size = Math.max(0, bit.life) * (biome === "Snowline" ? 0.17 : 0.13);
			dummy.rotation.set(i + bit.life * 11, bit.life * 17, i);
			dummy.scale.set(size, leaf ? size * 0.14 : size * 0.74, size * 1.45);
			dummy.updateMatrix();
			dust.setMatrixAt(i, dummy.matrix);
		}
		dust.instanceMatrix.needsUpdate = true;
		renderer.render(scene, camera);
		frame++;
	}
	renderer.setAnimationLoop(render);
	signal.addEventListener("abort", () => {
		renderer.setAnimationLoop(null);
		resize.disconnect();
		sound.dispose();
		hero.dispose();
		dispose(scene);
		sky.dispose();
		sun.shadow.dispose();
		renderer.dispose();
		renderer.forceContextLoss();
		canvas.remove();
		if (import.meta.env.DEV) {
			Reflect.deleteProperty(window, "__THREE_GAME_DIAGNOSTICS__");
			Reflect.deleteProperty(window, "__THREE_GAME_TEST_HOOKS__");
		}
	});
	sync();
	return {
		pause,
		start,
		press: (key: Control) => ride.press(key),
		release: (key: Control) => ride.keys.delete(key),
		setGhost(enabled: boolean) {
			showGhost = enabled;
		},
		mute() {
			muted = !muted;
			if (!muted) sound.unlock();
			sync();
			return muted;
		},
	};
}
