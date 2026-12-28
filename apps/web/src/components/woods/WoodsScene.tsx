import {
	B,
	blockInfo,
	CYCLE_S,
	canMine,
	cellOf,
	D,
	DAY_S,
	deerAt,
	FUEL_LOW,
	FUEL_MAX,
	fireRadius,
	groundAt,
	holdsPlant,
	inBounds,
	indexOf,
	isPlant,
	MOVE_HZ,
	phaseAt,
	rainAt,
	spawnPoint,
	W,
} from "@jade/core/woods";
import { FINISH, glossy } from "@jade/gloss";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { memo, useEffect, useMemo, useRef } from "react";
import {
	AmbientLight,
	BoxGeometry,
	BufferAttribute,
	BufferGeometry,
	Color,
	DirectionalLight,
	DoubleSide,
	EdgesGeometry,
	Euler,
	Fog,
	Group,
	HemisphereLight,
	InstancedMesh,
	LineBasicMaterial,
	LineSegments,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	MeshLambertMaterial,
	PCFShadowMap,
	type PerspectiveCamera,
	PlaneGeometry,
	PointLight,
	Points,
	PointsMaterial,
	Quaternion,
	Raycaster,
	Vector2,
	Vector3,
} from "three";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { useContextLoss } from "../roxy/world/pace.tsx";
import { atlasTexture } from "./atlasTexture.ts";
import { camp, flicker } from "./camp.ts";
import type { Controls } from "./controls.ts";
import { Held } from "./held.ts";
import { type Buffers, type ColumnMesh, tileUv } from "./mesher.ts";
import type { FromMesher, ToMesher } from "./mesher.worker.ts";
import { animal, deer, deerWalk, emoteTexture, type FigureModel, figure, swing } from "./models.ts";
import { EYE, HALF, lost, newBody, step, TALL } from "./physics.ts";
import { Rain } from "./rain.ts";
import { raycast } from "./raycast.ts";
import { Sky as SkyDome } from "./sky.ts";
import * as sound from "./sound.ts";
import { Effects } from "./vfx.ts";
import type { IslandState } from "./world.ts";

/**
 * Campfire Woods in 3D: the island's columns (meshed in a worker), the sky and its light through the day and night,
 * the campfire, everyone else's figures, the lost animals and the ones brought home, the Night Deer, and the kid's
 * own eyes: walking, looking, aiming, mining and building.
 */

type Props = {
	world: IslandState;
	controls: Controls;
	running: boolean;
	/** In play (running, or held still for a moment): the block in hand shows. */
	playing: boolean;
	label: string;
};

export const WoodsScene = memo(function WoodsScene({ world, controls, running, playing, label }: Props) {
	const onCreated = useContextLoss();
	const software = useMemo(() => /swiftshader|llvmpipe/i.test(gpuName()), []);
	const quality = useMemo<Quality>(() => {
		if (software) return "low";
		const phone =
			typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 900;
		return phone ? "medium" : "high";
	}, [software]);
	return (
		<Canvas
			flat
			frameloop={running && !software ? "always" : "demand"}
			dpr={software ? 0.5 : [1, 1.5]}
			gl={{ antialias: false, powerPreference: "high-performance" }}
			camera={{ fov: 72, near: 0.05, far: 220 }}
			onCreated={onCreated}
			aria-label={label}
			role="img"
		>
			<Island world={world} controls={controls} running={running} playing={playing} quality={quality} />
			{software && running && <Steady fps={20} />}
		</Canvas>
	);
});

/**
 * Without a real GPU (a software renderer), every frame costs the whole computer: draw at a steady few frames a
 * second instead of as many as possible, so the page (and anything else running) stays responsive.
 */
function Steady({ fps }: { fps: number }) {
	const { invalidate } = useThree();
	useEffect(() => {
		const timer = setInterval(() => invalidate(), 1000 / fps);
		return () => clearInterval(timer);
	}, [invalidate, fps]);
	return null;
}

function gpuName() {
	try {
		const gl = document.createElement("canvas").getContext("webgl");
		const ext = gl?.getExtension("WEBGL_debug_renderer_info");
		return ext ? String(gl!.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
	} catch {
		return "";
	}
}

function Island({ world, controls, running, playing, quality }: Omit<Props, "label"> & { quality: Quality }) {
	const { scene, gl, invalidate } = useThree();
	// Sparks, chips, embers, smoke, stars and fireflies: one pooled set for the whole island.
	const fx = useMemo(() => new Effects({ reducedMotion: prefersReducedMotion(), mobile: quality !== "high" }), [quality]);
	useEffect(() => {
		scene.add(fx.group);
		return () => {
			scene.remove(fx.group);
			fx.dispose();
		};
	}, [scene, fx]);
	useEffect(
		() =>
			world.listen((e) => {
				if (e.t === "fed") fx.sparks(world.fire, Math.min(1, e.added / 45));
				else if (e.t === "pat") fx.stars([Math.floor(e.at[0]), Math.floor(e.at[1]), Math.floor(e.at[2])]);
				else if (e.t === "snuffed") fx.smokePuff(e.at);
				else if (e.t === "home") {
					const p = e.mine && controls.body ? controls.body.p : e.at;
					fx.stars([Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2])]);
				}
			}),
		[world, fx, controls],
	);
	const rain = useMemo(() => new Rain({ mobile: quality !== "high", reducedMotion: prefersReducedMotion() }), [quality]);
	const roofAt = useMemo(
		() => (x: number, z: number) => (x < 0 || z < 0 || x >= W || z >= D ? -1 : (world.tops[x + W * z] ?? -1)),
		[world],
	);
	useEffect(() => {
		scene.add(rain.mesh);
		return () => {
			scene.remove(rain.mesh);
			rain.dispose();
		};
	}, [scene, rain]);
	useFrame(({ camera, clock }, dt) => {
		fx.update(dt, camera, clock.elapsedTime);
		rain.update(dt, camera, rainAt(world.seed, world.elapsed()), roofAt);
		waterTime.value = clock.elapsedTime;
		torchGlow.value = 0.12 + 0.6 * (1 - phaseAt(world.elapsed()).sun);
		const { sun } = phaseAt(world.elapsed());
		const p = controls.body?.p;
		fx.setFireflies(p ? Math.max(0, Math.min(1, (0.45 - sun) * 2.5)) : 0, p ?? ORIGIN);
	});
	useEffect(() => {
		const report = () => {
			if (!import.meta.env.DEV) return;
			(window as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__ = {
				renderer: { calls: gl.info.render.calls, triangles: gl.info.render.triangles },
				columns: scene.getObjectByName("terrain")?.children.length ?? 0,
			};
			(window as { __woodsScene?: unknown }).__woodsScene = scene;
		};
		const timer = setInterval(report, 500);
		return () => clearInterval(timer);
	}, [gl, scene]);
	useEffect(() => {
		const off = world.listen(() => invalidate());
		return () => {
			off();
		};
	}, [world, invalidate]);
	return (
		<>
			<Sky world={world} quality={quality} />
			<Terrain world={world} />
			<Camp world={world} fx={fx} />
			<Others world={world} />
			<Animals world={world} controls={controls} />
			<NightDeer world={world} />
			<WatchingEyes world={world} controls={controls} />
			<Player world={world} controls={controls} running={running} playing={playing} fx={fx} />
		</>
	);
}

// ── The island ──

function Terrain({ world }: { world: IslandState }) {
	const { invalidate } = useThree();
	/** Whether the fire's light is in the meshes, and how to tell the worker it changed. */
	const lit = useRef(true);
	const sendFire = useRef<(on: boolean) => void>(() => {});
	useFrame(() => {
		const on = world.clock.fuel > 0;
		if (on === lit.current || !world.volume) return;
		lit.current = on;
		sendFire.current(on);
	});
	const group = useMemo(() => {
		const g = new Group();
		g.name = "terrain";
		return g;
	}, []);
	const materials = useMemo(() => {
		const map = atlasTexture();
		return {
			solid: blockLight(brick(new MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.5 }))),
			clear: blockLight(waterShimmer(new MeshLambertMaterial({ map, vertexColors: true, transparent: true, depthWrite: false }))),
		};
	}, []);

	useEffect(() => {
		const worker = new Worker(new URL("./mesher.worker.ts", import.meta.url), { type: "module" });
		const meshes = new Map<number, { solid: Mesh; clear: Mesh }>();
		const geometry = (b: Buffers) => {
			const g = new BufferGeometry();
			g.setAttribute("position", new BufferAttribute(b.position, 3));
			g.setAttribute("normal", new BufferAttribute(b.normal, 3));
			g.setAttribute("uv", new BufferAttribute(b.uv, 2));
			g.setAttribute("color", new BufferAttribute(b.color, 3));
			g.setAttribute("blockLight", new BufferAttribute(b.light, 1));
			g.setIndex(new BufferAttribute(b.index, 1));
			g.computeBoundingSphere();
			return g;
		};
		const put = (m: ColumnMesh) => {
			let pair = meshes.get(m.key);
			if (!pair) {
				pair = { solid: new Mesh(undefined, materials.solid), clear: new Mesh(undefined, materials.clear) };
				pair.clear.renderOrder = 1;
				pair.solid.castShadow = pair.solid.receiveShadow = true;
				pair.clear.receiveShadow = true;
				meshes.set(m.key, pair);
				group.add(pair.solid, pair.clear);
			}
			pair.solid.geometry.dispose();
			pair.clear.geometry.dispose();
			pair.solid.geometry = geometry(m.solid);
			pair.clear.geometry = geometry(m.clear);
			pair.solid.visible = m.solid.index.length > 0;
			pair.clear.visible = m.clear.index.length > 0;
		};
		worker.onmessage = (e: MessageEvent<FromMesher>) => {
			for (const m of e.data.meshes) put(m);
			invalidate();
		};
		const send = (m: ToMesher, transfer: Transferable[] = []) => worker.postMessage(m, transfer);
		world.onIsland = (data) => {
			lit.current = world.clock.fuel > 0;
			send({ t: "load", data: data.slice(), fire: [...world.fire], lit: lit.current });
		};
		sendFire.current = (on: boolean) => send({ t: "fire", lit: on });
		world.onEdits = (edits) => send({ t: "edits", edits: edits.slice() });
		if (world.volume) world.onIsland(world.volume.data);
		return () => {
			world.onIsland = null;
			world.onEdits = null;
			worker.terminate();
			for (const { solid, clear } of meshes.values()) {
				solid.geometry.dispose();
				clear.geometry.dispose();
			}
			group.clear();
		};
	}, [world, group, materials, invalidate]);

	return <primitive object={group} />;
}

/** How strongly firelight shows: a little by day, fully at night. The terrain's shader reads it. */
const torchGlow = { value: 0.3 };

/**
 * Adds the firelight the mesher worked out (`blockLight`, 0–1 per corner) as a warm glow, falling off with the square
 * so it pools round each torch, and stronger as the night deepens.
 */
function blockLight(m: MeshLambertMaterial) {
	const before = m.onBeforeCompile.bind(m);
	m.onBeforeCompile = (shader, renderer) => {
		before(shader, renderer);
		shader.uniforms.torchGlow = torchGlow;
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nattribute float blockLight;\nvarying float vBlockLight;")
			.replace("#include <begin_vertex>", "#include <begin_vertex>\nvBlockLight = blockLight;");
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", "#include <common>\nvarying float vBlockLight;\nuniform float torchGlow;")
			.replace(
				"#include <opaque_fragment>",
				"outgoingLight += diffuseColor.rgb * vec3(1.0, 0.56, 0.26) * vBlockLight * vBlockLight * torchGlow;\n#include <opaque_fragment>",
			);
	};
	m.customProgramCacheKey = () => `woods-${m.transparent ? "clear" : "solid"}`;
	return glossy(m, m.transparent ? FINISH.wet : BRICK_GLOSS);
}

/** Blocks shine like moulded toy bricks: enough to catch the light, not so much that a hill of them glares. */
const BRICK_GLOSS = 0.38;

/**
 * Rounds off every block's edges in the shader: near an edge the normal tips over it, so each block has a soft
 * bevel (gentler on the ground, which would read as tiles) that's bright on the sunny side and dark on the other, and the studio's shine runs along it. No extra
 * geometry. It fades with distance, where it would only be noise. Plants (crossed sheets) are left flat.
 */
function brick(m: MeshLambertMaterial) {
	m.onBeforeCompile = (shader) => {
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vCell;\nvarying vec3 vFace;")
			.replace("#include <begin_vertex>", "#include <begin_vertex>\nvCell = position;\nvFace = normal;");
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vCell;\nvarying vec3 vFace;")
			.replace(
				"#include <normal_fragment_maps>",
				`#include <normal_fragment_maps>
				float bevelLight = 0.0;
				{
					vec3 f = abs(vFace);
					// Only on a block's own flat faces: a plant's sheets run through the middle of their cell.
					vec3 onFace = abs(fract(vCell + 0.5) - 0.5);
					float flatFace = step(0.99, max(f.x, max(f.y, f.z))) * step(dot(onFace, f), 0.01);
					vec3 c = fract(vCell) - 0.5;
					vec3 d = smoothstep(0.42, 0.5, abs(c)) * sign(c) * (1.0 - f);
					float near = flatFace * (1.0 - smoothstep(7.0, 24.0, vViewPosition.z)) * (1.0 - 0.6 * f.y);
					vec3 tip = d * near;
					normal = normalize(normal + (viewMatrix * vec4(tip, 0.0)).xyz * 0.9);
					bevelLight = dot(tip, vec3(-0.25, 0.55, 0.3)) * 0.5;
				}`,
			)
			.replace("#include <opaque_fragment>", "outgoingLight *= 1.0 + bevelLight;\n#include <opaque_fragment>");
	};
	return m;
}

/** Water's time: the shimmer below reads it. */
const waterTime = { value: 0 };

/**
 * Still water that isn't flat: on water's own tile, the colour ripples in slow crossing waves by where it is in the
 * world, with the odd bright glint. Glass, which shares the material, is untouched.
 */
function waterShimmer(m: MeshLambertMaterial) {
	const [u0, v0, u1, v1] = tileUv("water");
	m.onBeforeCompile = (shader) => {
		shader.uniforms.waterTime = waterTime;
		shader.uniforms.waterRect = { value: [u0, v0, u1, v1] };
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vWorld;")
			.replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vWorld;\nuniform float waterTime;\nuniform vec4 waterRect;")
			.replace(
				"#include <map_fragment>",
				`#include <map_fragment>
				if (vMapUv.x > waterRect.x && vMapUv.x < waterRect.z && vMapUv.y > waterRect.y && vMapUv.y < waterRect.w) {
					float w = sin(vWorld.x * 1.3 + waterTime * 1.1) * sin(vWorld.z * 1.1 - waterTime * 0.9);
					float g = step(0.985, sin(vWorld.x * 3.7 + waterTime * 2.0) * sin(vWorld.z * 3.1 + waterTime * 1.7));
					diffuseColor.rgb *= 0.92 + 0.12 * w;
					diffuseColor.rgb += vec3(0.35, 0.4, 0.45) * g;
				}`,
			);
	};
	return m;
}

// ── Sky and light ──

function Sky({ world, quality }: { world: IslandState; quality: Quality }) {
	const { scene, gl } = useThree();
	const rig = useMemo(() => {
		const ambient = new AmbientLight("#ffffff", 0.6);
		const hemi = new HemisphereLight("#d6ecff", "#6b5536", 0.5);
		// One light is the sun by day and the moon by night, and it casts the island's shadows.
		const sun = new DirectionalLight("#fff1d6", 1);
		const shadows = quality !== "low";
		sun.castShadow = shadows;
		if (shadows) {
			const size = quality === "high" ? 2048 : 1024;
			sun.shadow.mapSize.set(size, size);
			const cam = sun.shadow.camera;
			cam.left = cam.bottom = -SHADOW_SPAN;
			cam.right = cam.top = SHADOW_SPAN;
			cam.near = 1;
			cam.far = 140;
			sun.shadow.bias = -0.0006;
			sun.shadow.normalBias = 0.04;
		}
		const sky = new SkyDome();
		const stars = starField();
		return { ambient, hemi, sun, sky, stars, shadows };
	}, [quality]);
	const { camera } = useThree();
	useEffect(() => {
		// A software renderer also sees less far: the fog hides the edge, and there's less to draw.
		const cam = camera as PerspectiveCamera;
		cam.far = quality === "low" ? 80 : 220;
		cam.updateProjectionMatrix();
	}, [camera, quality]);
	useEffect(() => {
		gl.shadowMap.enabled = rig.shadows;
		gl.shadowMap.type = PCFShadowMap;
		scene.fog = new Fog(new Color(), 24, 70);
		scene.background = null;
		scene.add(rig.ambient, rig.hemi, rig.sun, rig.sun.target, rig.sky.group, rig.stars);
		return () => {
			scene.remove(rig.ambient, rig.hemi, rig.sun, rig.sun.target, rig.sky.group, rig.stars);
			scene.fog = null;
		};
	}, [scene, gl, rig]);
	const { dir, right, up, focus } = useMemo(
		() => ({ dir: new Vector3(), right: new Vector3(), up: new Vector3(), focus: new Vector3() }),
		[],
	);
	useFrame(({ camera, clock }) => {
		const p = phaseAt(world.elapsed());
		const wet = rainAt(world.seed, world.elapsed());
		// A shower greys the day a little.
		const sun = p.sun * (1 - 0.42 * wet);
		const night = p.phase === "night";
		rig.sky.update(camera, sun, p.progress, night, clock.elapsedTime, wet);
		const fog = scene.fog as Fog;
		fog.color.copy(rig.sky.colours.horizon);
		const reach = (quality === "low" ? 0.6 : 1) * (1 - 0.35 * wet);
		fog.near = (14 + 12 * sun) * reach;
		fog.far = (38 + 36 * sun) * reach;
		rig.ambient.intensity = 0.13 + 0.49 * sun;
		rig.hemi.intensity = 0.1 + 0.54 * sun;
		// The key light: warm sun by day (low and golden near dusk), a cool soft moon by night. Its angle moves in
		// small steps, so the shadows don't creep every frame.
		const a = Math.PI * (0.12 + (0.76 * Math.round(p.progress * 90)) / 90);
		dir.set(Math.cos(a) * 0.8, Math.max(0.35, Math.sin(a)), 0.45).normalize();
		if (night) {
			rig.sun.color.set("#9fb6ff");
			rig.sun.intensity = 0.28;
		} else {
			rig.sun.color.setRGB(1, 0.86 + 0.12 * sun, 0.7 + 0.25 * sun);
			rig.sun.intensity = 1.25 * Math.max(0, sun - 0.2);
		}
		// Shadows follow the kid, snapped to whole shadow-map texels across the light's own view (not the world's), so
		// they hold still while walking.
		const texel = (SHADOW_SPAN * 2) / rig.sun.shadow.mapSize.x;
		right.crossVectors(UP, dir).normalize();
		up.crossVectors(dir, right);
		focus.set(camera.position.x, camera.position.y - 2, camera.position.z);
		const r = Math.round(focus.dot(right) / texel) * texel;
		const u = Math.round(focus.dot(up) / texel) * texel;
		const f = focus.dot(dir);
		focus.copy(right).multiplyScalar(r).addScaledVector(up, u).addScaledVector(dir, f);
		rig.sun.target.position.copy(focus);
		rig.sun.position.copy(focus).addScaledVector(dir, 60);
		(rig.stars.material as PointsMaterial).opacity = Math.max(0, 1 - sun * 2.5);
		rig.stars.position.copy(camera.position);
		// Under water: a close blue-green murk instead of the sky's haze.
		const eye = world.volume?.get(Math.floor(camera.position.x), Math.floor(camera.position.y), Math.floor(camera.position.z));
		if (eye === B.water) {
			fog.color.set(night ? "#0b2a3f" : "#1f6f8f");
			fog.near = 0.5;
			fog.far = 12;
		}
	});
	return null;
}

const UP = new Vector3(0, 1, 0);
const ORIGIN: [number, number, number] = [0, 0, 0];

/** Half the width of the area round the kid that gets real shadows, in blocks. */
const SHADOW_SPAN = 30;

/** How much the device can draw: shadows and resolution follow it. */
export type Quality = "high" | "medium" | "low";

function starField() {
	const pts: number[] = [];
	for (let k = 0; k < 400; k++) {
		const a = Math.random() * Math.PI * 2;
		const up = 0.15 + Math.random() * 0.85;
		const r = 110;
		pts.push(Math.cos(a) * r * Math.sqrt(1 - up * up), up * r, Math.sin(a) * r * Math.sqrt(1 - up * up));
	}
	const g = new BufferGeometry();
	g.setAttribute("position", new BufferAttribute(new Float32Array(pts), 3));
	const p = new Points(g, new PointsMaterial({ color: "#ffffff", size: 1.4, sizeAttenuation: false, transparent: true, fog: false }));
	p.renderOrder = -9;
	return p;
}

// ── The camp ──

function Camp({ world, fx }: { world: IslandState; fx: Effects }) {
	// Built in one go: three.js moves an object into whichever group adds it last, so pieces made in separate memos
	// (which React may run twice) could end up in a group that's thrown away.
	const { kit, light, torches, group } = useMemo(() => {
		const kit = camp();
		const light = new PointLight("#ffae55", 2, 18, 1.2);
		/** Torches nearest the player, each with a small light (the rest just glow on their own). */
		const torches = Array.from({ length: TORCH_LIGHTS }, () => new PointLight("#ffc273", 0, 9, 1.4));
		const group = new Group();
		group.add(kit.group, light, ...torches);
		return { kit, light, torches, group };
	}, []);
	const scan = useRef({ at: 0, list: [] as [number, number, number][] });

	useFrame(({ clock, camera }) => {
		const [fx0, fy, fz] = world.fire;
		kit.group.position.set(fx0 + 0.5, fy, fz + 0.5);
		const fuel = world.clock.fuel;
		const strength = fuel <= 0 ? 0 : 0.25 + 0.75 * Math.min(1, fuel / (FUEL_MAX * 0.6));
		const t = clock.elapsedTime;
		flicker(kit.fire, t, strength);
		fx.setFire(world.fire, fuel <= 0 ? 0 : strength);
		light.position.set(fx0 + 0.5, fy + 1.1, fz + 0.5);
		light.intensity = strength > 0 ? (2.2 + 0.45 * Math.sin(t * 11) + 0.3 * Math.sin(t * 17.3)) * (0.4 + strength) : 0;
		light.distance = fireRadius(fuel) * 2.2 + 2;

		// Torches: the nearest of those the island knows about.
		const now = performance.now();
		if (now - scan.current.at > 500) {
			scan.current.at = now;
			scan.current.list = nearest(world.torches, camera.position, 24);
		}
		const { sun } = phaseAt(world.elapsed());
		torches.forEach((l, k) => {
			const c = scan.current.list[k];
			l.intensity = c ? 1.6 * (1.2 - sun) : 0;
			if (c) l.position.set(c[0] + 0.5, c[1] + 0.7, c[2] + 0.5);
		});
		(kit.lantern.material as MeshBasicMaterial).color.setRGB(1, 0.78 + 0.1 * (1 - sun), 0.42);
	});
	return <primitive object={group} />;
}

function nearest(torches: Set<number>, at: Vector3, r: number): [number, number, number][] {
	const out: { c: [number, number, number]; d: number }[] = [];
	for (const i of torches) {
		const c = cellOf(i);
		const d = Math.hypot(c[0] - at.x, c[1] - at.y, c[2] - at.z);
		if (d <= r) out.push({ c, d });
	}
	return out.sort((a, b) => a.d - b.d).map((o) => o.c);
}

// ── Everyone else ──

function Others({ world }: { world: IslandState }) {
	const group = useMemo(() => new Group(), []);
	const models = useRef(new Map<number, { m: FigureModel; key: string }>());
	useFrame(({ clock }, dt) => {
		const seen = new Set<number>();
		for (const o of world.others.values()) {
			seen.add(o.seat);
			const key = `${o.label}|${o.colour}`;
			let entry = models.current.get(o.seat);
			if (!entry || entry.key !== key) {
				if (entry) group.remove(entry.m.group);
				entry = { m: figure(o.colour, o.label), key };
				models.current.set(o.seat, entry);
				group.add(entry.m.group);
			}
			// Ease toward the last move heard.
			const k = Math.min(1, dt * 12);
			const before = [...o.shown];
			for (const a of [0, 1, 2] as const) o.shown[a] += (o.p[a] - o.shown[a]) * k;
			const speed = Math.hypot(o.shown[0] - before[0]!, o.shown[2] - before[2]!) / Math.max(dt, 1e-3);
			entry.m.group.position.set(...o.shown);
			entry.m.group.rotation.y = o.yaw;
			swing(entry.m, clock.elapsedTime, Math.min(1, speed / 3));
			showEmote(entry.m, o.emote);
		}
		for (const [seat, entry] of models.current) {
			if (seen.has(seat)) continue;
			group.remove(entry.m.group);
			models.current.delete(seat);
		}
	});
	return <primitive object={group} />;
}

function showEmote(m: FigureModel, emote: { e: string; until: number } | null) {
	const on = !!emote && emote.until > performance.now();
	m.bubble.visible = on;
	if (on) {
		const mat = m.bubble.material;
		const tex = emoteTexture(emote!.e as Parameters<typeof emoteTexture>[0]);
		if (mat.map !== tex) {
			mat.map = tex;
			mat.needsUpdate = true;
		}
	}
}

// ── Animals: tonight's lost ones, and the ones living at camp ──

function Animals({ world, controls }: { world: IslandState; controls: Controls }) {
	const group = useMemo(() => new Group(), []);
	const lost = useRef(new Map<string, Group>());
	const home = useRef<Group[]>([]);
	/** How many animals were already at camp when this screen opened. */
	const settled = useRef(-1);
	useFrame(({ clock }) => {
		const t = clock.elapsedTime;
		const seen = new Set<string>();
		for (const a of world.lost) {
			seen.add(a.id);
			let g = lost.current.get(a.id);
			if (!g) {
				g = animal(a.animal);
				lost.current.set(a.id, g);
				group.add(g);
			}
			const leader =
				a.follows === null ? null : a.follows === world.seat ? (controls.body?.p ?? null) : (world.others.get(a.follows)?.shown ?? null);
			if (leader) {
				// Trot a step behind whoever found it.
				const dx = leader[0] - g.position.x;
				const dz = leader[2] - g.position.z;
				const d = Math.hypot(dx, dz);
				if (d > 1.4) {
					g.position.x += (dx / d) * (d - 1.4) * 0.15;
					g.position.z += (dz / d) * (d - 1.4) * 0.15;
					g.rotation.y = Math.atan2(-dx, -dz);
				}
				g.position.y += (leader[1] - g.position.y) * 0.2;
			} else g.position.set(...a.at);
			g.children[0]!.position.y = Math.abs(Math.sin(t * (leader ? 8 : 2))) * (leader ? 0.12 : 0.04);
			const halo = g.getObjectByName("halo");
			if (halo) halo.visible = a.follows === null;
		}
		for (const [id, g] of lost.current) {
			if (seen.has(id)) continue;
			group.remove(g);
			lost.current.delete(id);
		}
		// Those at home amble round the fire (the first sixteen; a big crowd would hide it).
		const living = world.home.slice(0, 16);
		while (home.current.length > living.length) group.remove(home.current.pop()!);
		world.homeSpots.length = living.length;
		living.forEach((kind, k) => {
			let g = home.current[k];
			if (!g || g.userData.kind !== kind) {
				if (g) group.remove(g);
				g = animal(kind, false);
				g.userData.kind = kind;
				home.current[k] = g;
				group.add(g);
			}
			const [fx, fy, fz] = world.fire;
			const r = 3 + (k % 3) * 0.5;
			const a = (k / living.length) * Math.PI * 2 + t * 0.05 * (k % 2 ? 1 : -1);
			g.position.set(fx + 0.5 + Math.cos(a) * r, fy, fz + 0.5 + Math.sin(a) * r);
			world.homeSpots[k] = { x: g.position.x, y: g.position.y, z: g.position.z };
			g.rotation.y = -a + (k % 2 ? 0 : Math.PI);
			// Just home, or just patted: a few happy hops (not those already living here when the kid arrived).
			if (settled.current < 0 && world.volume) settled.current = world.home.length;
			if (g.userData.arrived === undefined) g.userData.arrived = k < settled.current ? -10 : t;
			const patted = world.patted.get(k);
			if (patted !== undefined && patted !== g.userData.pattedAt) {
				g.userData.pattedAt = patted;
				g.userData.arrived = t;
			}
			const arrived = g.userData.arrived as number;
			const happy = t - arrived < 2.5 ? Math.abs(Math.sin((t - arrived) * 7)) * 0.45 * (1 - (t - arrived) / 2.5) : 0;
			g.children[0]!.position.y = Math.abs(Math.sin(t * 3 + k)) * 0.05 + happy;
		});
	});
	return <primitive object={group} />;
}

// ── The Night Deer ──

function NightDeer({ world }: { world: IslandState }) {
	const model = useMemo(() => deer(), []);
	const near = useRef(-1);
	const fade = useRef(0);
	useFrame(({ clock }, dt) => {
		const e = world.elapsed();
		const p = phaseAt(e);
		const night = p.phase === "night";
		const low = world.clock.fuel < FUEL_MAX * FUEL_LOW ? 1 : 0;
		// Arriving mid-night, she's already where she'd be; after that she drifts in and out slowly.
		near.current = near.current < 0 ? low : near.current + (low - near.current) * Math.min(1, dt * 0.4);
		fade.current += ((night ? 1 : 0) - fade.current) * Math.min(1, dt * 0.6);
		model.visible = fade.current > 0.02;
		if (!model.visible) return;
		const t = Math.max(0, (e % CYCLE_S) - DAY_S);
		const at = deerAt(world.seed, p.night, t, near.current);
		const ahead = deerAt(world.seed, p.night, t + 0.5, near.current);
		model.position.set(at.x, groundBelow(world, at.x, at.z), at.z);
		model.rotation.y = Math.atan2(-(ahead.x - at.x), -(ahead.z - at.z));
		deerWalk(model, clock.elapsedTime);
		model.traverse((o) => {
			const m = (o as Mesh).material as MeshBasicMaterial | undefined;
			if (m && "opacity" in m && m.transparent) m.opacity = fade.current;
		});
	});
	return <primitive object={model} />;
}

const EYES = 7;

/**
 * Shy eyes in the woods at night: pairs of soft glints between the trees round the clearing, blinking now and then,
 * that slip away when a kid comes close. Cozy-spooky, never more. One instanced draw call.
 */
function WatchingEyes({ world, controls }: { world: IslandState; controls: Controls }) {
	const { mesh, spots } = useMemo(() => {
		const mesh = new InstancedMesh(
			new PlaneGeometry(0.2, 0.14),
			new MeshBasicMaterial({ color: "#d9f7ff", transparent: true, depthWrite: false, fog: false, side: DoubleSide }),
			EYES * 2,
		);
		mesh.frustumCulled = false;
		mesh.userData.noCast = true;
		return { mesh, spots: [] as { x: number; y: number; z: number; face: number; phase: number }[] };
	}, []);
	const placed = useRef(-1);
	const m = useMemo(() => new Matrix4(), []);
	const q = useMemo(() => new Quaternion(), []);
	const e = useMemo(() => new Euler(), []);
	const pos = useMemo(() => new Vector3(), []);
	const one = useMemo(() => new Vector3(1, 1, 1), []);
	useFrame(({ clock, camera }) => {
		const p = phaseAt(world.elapsed());
		const deep = p.phase === "night" ? Math.min(1, p.progress * 6, (1 - p.progress) * 6) : 0;
		mesh.visible = deep > 0.05 && !!world.volume;
		if (!mesh.visible) return;
		// New places each night, from the seed, so every screen sees the same eyes.
		if (placed.current !== p.night) {
			placed.current = p.night;
			spots.length = 0;
			let s = (world.seed ^ (p.night * 2654435761)) >>> 0;
			const r = () => {
				s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
				return s / 4294967296;
			};
			for (let k = 0; k < EYES; k++) {
				const a = r() * Math.PI * 2;
				const d = 13 + r() * 9;
				const x = world.fire[0] + 0.5 + Math.cos(a) * d;
				const z = world.fire[2] + 0.5 + Math.sin(a) * d;
				spots.push({ x, y: groundBelow(world, x, z) + 0.9 + r() * 0.8, z, face: a + Math.PI, phase: r() * 10 });
			}
		}
		const t = clock.elapsedTime;
		const body = controls.body?.p;
		(mesh.material as MeshBasicMaterial).opacity = deep;
		spots.forEach((spot, k) => {
			// A slow blink every few seconds; gone when a kid gets near (they're shy).
			const blink = Math.sin(t * 0.9 + spot.phase) > 0.97 ? 0 : 1;
			const near = body ? Math.hypot(body[0] - spot.x, body[2] - spot.z) < 7 : false;
			const shown = blink && !near ? 1 : 0;
			const face = Math.atan2(camera.position.x - spot.x, camera.position.z - spot.z);
			e.set(0, face, 0);
			q.setFromEuler(e);
			for (const side of [-1, 1]) {
				pos.set(spot.x + Math.cos(face) * 0.17 * side, spot.y, spot.z - Math.sin(face) * 0.17 * side);
				m.compose(pos, q, shown ? one : ZERO);
				mesh.setMatrixAt(k * 2 + (side > 0 ? 1 : 0), m);
			}
		});
		mesh.instanceMatrix.needsUpdate = true;
	});
	return <primitive object={mesh} />;
}

const ZERO = new Vector3(0, 0, 0);

function groundBelow(world: IslandState, x: number, z: number) {
	const v = world.volume;
	if (!v) return 20;
	// The ground under trees and grass, never their tops; where a trunk stands, the sea level will do.
	const g = groundAt(v, Math.floor(x), Math.floor(z));
	return g < 0 ? world.fire[1] : g + 1;
}

// ── The kid's own eyes ──

const ray = new Raycaster();
const ndc = new Vector2();
const dir = new Vector3();

function Player({ world, controls, running, playing, fx }: Omit<Props, "label"> & { fx: Effects }) {
	const { camera, scene } = useThree();
	const held = useMemo(() => new Held(atlasTexture()), []);
	useEffect(() => {
		// The held block hangs off the camera, so the camera has to be in the scene for it to be drawn.
		scene.add(camera);
		camera.add(held.group);
		return () => {
			camera.remove(held.group);
			scene.remove(camera);
		};
	}, [scene, camera, held]);
	const still = useMemo(() => prefersReducedMotion(), []);
	const outline = useMemo(() => {
		const l = new LineSegments(new EdgesGeometry(new BoxGeometry(1.005, 1.005, 1.005)), new LineBasicMaterial({ color: "#1d1d1f" }));
		l.visible = false;
		return l;
	}, []);
	const crack = useMemo(() => {
		const m = new Mesh(
			new BoxGeometry(1.01, 1.01, 1.01),
			new MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0, depthWrite: false }),
		);
		m.visible = false;
		return m;
	}, []);
	const state = useRef({
		sent: 0,
		last: [0, 0, 0] as number[],
		mining: -1,
		spawned: false,
		walked: 0,
		wasGround: true,
		fallFrom: 0,
		stride: 0,
		wet: false,
	});

	useEffect(() => {
		(camera as PerspectiveCamera).rotation.order = "YXZ";
	}, [camera]);

	useFrame((_, rawDt) => {
		const v = world.volume;
		if (!v) return;
		const s = state.current;
		if (!controls.body || !s.spawned) {
			controls.body = newBody(spawnPoint({ volume: v, seed: world.seed, gen: world.gen, fire: world.fire }));
			s.spawned = true;
		}
		const body = controls.body;
		const dt = Math.min(rawDt, 0.05);
		const { yaw, pitch } = controls.look;
		if (running) {
			const d = controls.drive.current;
			const len = Math.min(1, Math.hypot(d.x, d.y));
			const ang = Math.atan2(d.x, d.y);
			const wx = len ? -Math.sin(yaw - ang) * len : 0;
			const wz = len ? -Math.cos(yaw - ang) * len : 0;
			const before = [body.p[0], body.p[2]];
			const grounded = body.ground;
			step(v, body, { x: wx, z: wz, jump: d.hop }, dt);
			// Footsteps on whatever's underfoot, about two a block; a jump whooshes and a landing thumps.
			if (body.ground) {
				s.walked += Math.hypot(body.p[0] - before[0]!, body.p[2] - before[1]!);
				if (s.walked > 0.55) {
					s.walked = 0;
					sound.step(v.get(Math.floor(body.p[0]), Math.floor(body.p[1] - 0.05), Math.floor(body.p[2])));
				}
			}
			if (grounded && !body.ground && body.v[1] > 0) {
				sound.jump();
				s.fallFrom = body.p[1];
			}
			if (!grounded && body.ground) sound.land(Math.min(1, Math.max(0, (s.fallFrom - body.p[1]) / 6)));
			// Into the water: a splash.
			if (body.water && !s.wet) {
				const cell: [number, number, number] = [Math.floor(body.p[0]), Math.floor(body.p[1] + 0.6), Math.floor(body.p[2])];
				fx.burst(cell, B.water);
				sound.splash();
			}
			s.wet = body.water;
			if (body.ground) s.fallFrom = body.p[1];
			else s.fallFrom = Math.max(s.fallFrom, body.p[1]);
			if (lost(body)) {
				body.p = spawnPoint({ volume: v, seed: world.seed, gen: world.gen, fire: world.fire });
				body.v = [0, 0, 0];
			}
		}
		camera.position.set(body.p[0], body.p[1] + EYE, body.p[2]);
		camera.rotation.set(pitch, yaw, 0);

		// What it's aiming at: under the finger, or the middle of the screen.
		const aimAt = (aim: [number, number] | null) => {
			if (!running) return null;
			if (aim) {
				ndc.set(aim[0], aim[1]);
				ray.setFromCamera(ndc, camera);
				dir.copy(ray.ray.direction);
			} else camera.getWorldDirection(dir);
			return raycast(v, [camera.position.x, camera.position.y, camera.position.z], [dir.x, dir.y, dir.z]);
		};
		const hit = aimAt(controls.aim);
		controls.target = hit;
		outline.visible = !!hit;
		if (hit) outline.position.set(hit.cell[0] + 0.5, hit.cell[1] + 0.5, hit.cell[2] + 0.5);

		// Holding to mine: the crack darkens until the block gives.
		if (running && controls.mining && hit && canMine(hit.block)) {
			if (s.mining !== hit.i) {
				s.mining = hit.i;
				controls.progress = 0;
			}
			// Real time, not the physics step: a slow frame still digs its share.
			const step = Math.min(rawDt, 0.25) / (blockInfo(hit.block).hardness * DIG_SPEED);
			controls.progress += step;
			if (Math.floor((controls.progress - step) * 4) !== Math.floor(controls.progress * 4)) {
				sound.tap(hit.block);
				fx.chips(hit.cell, hit.block, hit.normal);
			}
			if (controls.progress >= 1) {
				world.edit(hit.i, B.air);
				sound.dig(hit.block);
				fx.burst(hit.cell, hit.block);
				controls.progress = 0;
				s.mining = -1;
			}
		} else {
			s.mining = -1;
			controls.progress = 0;
		}
		crack.visible = controls.progress > 0 && !!hit;
		if (hit) crack.position.copy(outline.position);
		(crack.material as MeshBasicMaterial).opacity = 0.08 + Math.floor(controls.progress * 4) * 0.12;

		// A tap or right click builds on the face it's aiming at.
		if (controls.place) {
			const at = aimAt(controls.place.aim);
			controls.place = null;
			const placed = at ? build(world, controls, at) : null;
			if (placed) {
				fx.pop(placed);
				held.built();
			}
		}

		// What's in hand, moving with the kid.
		const speed = body.ground ? Math.min(1, Math.hypot(body.v[0], body.v[2]) / 4.3) : 0;
		s.stride += Math.hypot(body.v[0], body.v[2]) * dt;
		held.hold((world.inv[controls.selected] ?? 0) > 0 ? controls.selected : 0);
		held.group.visible = playing;
		held.update(dt, speed, s.stride, controls.progress > 0, still);

		// Tell the island where we are, ten times a second while moving.
		const now = performance.now();
		const moved =
			Math.hypot(body.p[0] - s.last[0]!, body.p[1] - s.last[1]!, body.p[2] - s.last[2]!) > 0.02 || Math.abs(yaw - s.last[3]!) > 0.02;
		if (moved && now - s.sent > 1000 / MOVE_HZ) {
			s.sent = now;
			s.last = [...body.p, yaw];
			world.send({ t: "move", p: [round(body.p[0]), round(body.p[1]), round(body.p[2])], yaw: round(yaw) });
		}
	});
	return (
		<>
			<primitive object={outline} />
			<primitive object={crack} />
		</>
	);
}

/** Torches lit with a real light at once (the nearest); each one costs every pixel a little, so only a couple. */
const TORCH_LIGHTS = 2;

/** Hardness is in seconds; digging takes this share of it, quick enough that a click feels like it does something. */
const DIG_SPEED = 0.45;

const round = (n: number) => Math.round(n * 100) / 100;

/** Builds on the face aimed at, if it can; returns the cell built in. */
function build(world: IslandState, controls: Controls, hit: NonNullable<Controls["target"]>): [number, number, number] | null {
	const b = controls.selected;
	if (!b || (world.inv[b] ?? 0) < 1) return null;
	// Aimed at grass or a flower: build where it grows, not on top of it.
	const into = isPlant(hit.block);
	const [x, y, z] = into ? hit.cell : [hit.cell[0] + hit.normal[0], hit.cell[1] + hit.normal[1], hit.cell[2] + hit.normal[2]];
	if (!inBounds(x, y, z) || !world.volume) return null;
	const there = world.volume.get(x, y, z);
	if (there !== B.air && there !== B.water && !isPlant(there)) return null;
	const [fx, fy, fz] = world.fire;
	if (x === fx && z === fz && (y === fy || y === fy + 1)) return null;
	if (isPlant(b) && !holdsPlant(world.volume.get(x, y - 1, z))) return null;
	// Never inside the kid themselves.
	const p = controls.body?.p;
	if (
		p &&
		blockInfo(b).solid &&
		Math.abs(p[0] - (x + 0.5)) < 0.5 + HALF &&
		Math.abs(p[2] - (z + 0.5)) < 0.5 + HALF &&
		p[1] < y + 1 &&
		p[1] + TALL > y
	)
		return null;
	world.edit(indexOf(x, y, z), b);
	sound.place();
	return [x, y, z];
}
