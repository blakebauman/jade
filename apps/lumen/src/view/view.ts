import {
	ACESFilmicToneMapping,
	BoxGeometry,
	BufferAttribute,
	type BufferGeometry,
	CircleGeometry,
	Color,
	DataTexture,
	DirectionalLight,
	FloatType,
	Fog,
	Frustum,
	HalfFloatType,
	HemisphereLight,
	InstancedBufferAttribute,
	InstancedMesh,
	LinearFilter,
	type Material,
	Matrix4,
	Mesh,
	MeshStandardMaterial,
	NoToneMapping,
	Object3D,
	PCFShadowMap,
	PlaneGeometry,
	PMREMGenerator,
	RedFormat,
	Scene,
	ShaderMaterial,
	Sphere,
	SphereGeometry,
	SRGBColorSpace,
	type Texture,
	TorusGeometry,
	Vector2,
	Vector3,
	WebGLRenderer,
	WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { at, type City, type CityEvent, inside, noise, SPIRE, sectorOf, shoreline, stormy } from "../sim/city.ts";
import { CIVIC, type CivicId, KIND, N, SIZE, ZONES } from "../sim/data.ts";
import type { Ask, Plan } from "../sim/plan.ts";
import { BLOCKS, block, joined, packing } from "./blocks.ts";
import { building, civic, ferry, LOOKS, tree } from "./buildings.ts";
import { Rig } from "./camera.ts";
import { Effects } from "./effects.ts";
import { Kit, ring, round } from "./kit.ts";
import { Life } from "./life.ts";
import { isModel, loadModel, MODEL_IDS, type ModelId } from "./models.ts";
import { cityMaterial, landMaterial, modelMaterial, roadMaterial, skyMaterial, softTiles, waterMaterial, world } from "./paint.ts";
import { type Budget, budgetFor, Pace, type Quality, renderRatio, softwareGl } from "./quality.ts";
import { DECK, Traffic } from "./traffic.ts";

export type Lens = "power" | "traffic" | "smoke" | "value" | "happy" | "safety" | "school" | "clinic" | "transit" | "park";
/** Colours for each map, from none to lots. */
const LENS_PAINT: Record<Lens, [number, number, number]> = {
	power: [0x3b2a55, 0x7d5bd6, 0xf6f3c4],
	traffic: [0x2d8f86, 0xd9e27a, 0xf0479b],
	smoke: [0x2c8d86, 0xc99bd0, 0xe03a8c],
	value: [0x243a63, 0x2fa39c, 0xf2f3b8],
	happy: [0xc23a86, 0x9c8fd0, 0x52f0b4],
	safety: [0x35304f, 0x8c4fa8, 0xff9fd6],
	school: [0x28344f, 0x3f86c9, 0xa9f0ff],
	clinic: [0x35304f, 0xa04f90, 0xffb3d9],
	transit: [0x28344f, 0x5f62c9, 0xc3b6ff],
	park: [0x2b3a40, 0x3e9468, 0xc9f58a],
};

const HALF = N / 2;
const SPIRE_AT = { x: SPIRE.x + 2 - HALF, z: SPIRE.y + 2 - HALF };
const SPIRE_TALL = 1.3;
/** Where the model's five rings are, and how wide. */
const RINGS = [
	[1.83, 1.36],
	[3.02, 1.22],
	[4.2, 1.1],
	[5.36, 1],
	[6.56, 0.9],
] as const;
const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
const middle = (i: number) => ({ x: (i % N) - HALF + 0.5, z: Math.floor(i / N) - HALF + 0.5 });

/** Many copies of one shape, filled afresh whenever what's in view changes. */
class Flock {
	mesh: InstancedMesh;
	live: InstancedBufferAttribute;
	n = 0;
	private room: number;
	constructor(
		private scene: Scene,
		readonly geometry: BufferGeometry,
		readonly material: Material,
		room = 48,
		private attr = "live",
		private casts = true,
	) {
		this.room = room;
		[this.mesh, this.live] = this.make();
	}
	private make(): [InstancedMesh, InstancedBufferAttribute] {
		const live = new InstancedBufferAttribute(new Float32Array(this.room * 4), 4);
		// The shape is shared; the copies' own numbers aren't.
		const g = this.geometry.clone();
		g.setAttribute(this.attr, live);
		const m = new InstancedMesh(g, this.material, this.room);
		m.frustumCulled = false;
		m.castShadow = this.casts;
		m.receiveShadow = true;
		m.count = 0;
		this.scene.add(m);
		return [m, live];
	}
	begin() {
		this.n = 0;
	}
	add(matrix: Matrix4, a: number, b: number, c: number, d: number) {
		if (this.n === this.room) {
			const [old, was] = [this.mesh, this.live];
			this.room *= 2;
			[this.mesh, this.live] = this.make();
			(this.mesh.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
			(this.live.array as Float32Array).set(was.array as Float32Array);
			this.scene.remove(old);
			old.geometry.dispose();
			old.dispose();
		}
		this.mesh.setMatrixAt(this.n, matrix);
		this.live.setXYZW(this.n++, a, b, c, d);
	}
	end() {
		this.mesh.count = this.n;
		this.mesh.visible = this.n > 0;
		for (const x of [this.mesh.instanceMatrix, this.live]) {
			x.clearUpdateRanges();
			x.addUpdateRange(0, this.n * x.itemSize);
			x.needsUpdate = this.n > 0;
		}
	}
	dispose() {
		this.scene.remove(this.mesh);
		this.mesh.geometry.dispose();
		this.mesh.dispose();
		this.geometry.dispose();
	}
}

type Anim = { start: number; long: number; kind: "build" | "grow" };

/** Draws a city. It reads the simulation and never writes to it. */
/** The same tone curve three.js puts on the picture (ACES), for one colour. */
function filmic(c: Color, exposure: number) {
	const k = exposure / 0.6;
	const fit = (v: number) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
	const [r, g, b] = [c.r * k, c.g * k, c.b * k];
	const x = fit(0.59719 * r + 0.35458 * g + 0.04823 * b);
	const y = fit(0.076 * r + 0.90834 * g + 0.01566 * b);
	const z = fit(0.0284 * r + 0.13383 * g + 0.83777 * b);
	const cut = (n: number) => Math.min(1, Math.max(0, n));
	return c.setRGB(
		cut(1.60475 * x - 0.53108 * y - 0.07367 * z),
		cut(-0.10208 * x + 1.10813 * y - 0.00605 * z),
		cut(-0.00327 * x - 0.07276 * y + 1.07602 * z),
	);
}

export class CityView {
	readonly renderer: WebGLRenderer;
	readonly scene = new Scene();
	readonly rig = new Rig();
	readonly effects = new Effects();
	/** 0 to 1 round a day and a night. */
	clock = 0.12;
	quality: Quality = "auto";
	budget: Budget;
	private pace = new Pace();
	private composer: EffectComposer | null = null;
	private bloom: UnrealBloomPass | null = null;
	private sun = new DirectionalLight(0xffffff, 3);
	private fill = new HemisphereLight(0xffffff, 0x777777, 1);
	private paint = cityMaterial();
	private ghostPaint = cityMaterial("ghost");
	private traffic: Traffic;
	private life: Life;
	/** Which squares belong together, and which of those stand as one great building now. */
	private pack: Int32Array;
	private joins = new Int32Array(SIZE).fill(-1);
	private fresh = true;
	/** Told when something is worth hearing that the city itself doesn't know about. */
	onSight: (what: "tower" | "train" | "firework", x: number, z: number) => void = () => {};
	private flocks = new Map<string, Flock>();
	private roads: Flock;
	private decks: [Flock, Flock];
	private trees: [Flock, Flock];
	private marks: Flock;
	private boats: Flock;
	private yonder: Flock;
	private rings = { value: 0 };
	private ringMesh: Mesh[] = [];
	private beacon: Mesh;
	private reach: Mesh;
	private ghost: Mesh | null = null;
	private ghostOf = "";
	private sky: Mesh;
	private pmrem: PMREMGenerator;
	private env: WebGLRenderTarget | null = null;
	private envAt = -1;
	private anims = new Map<number, Anim>();
	private heights = new Map<string, number>();
	private flash = 0;
	private seen = { version: -1, moved: -1, lens: "" as string, step: -1, rank: -1 };
	private frame = 0;
	private lens: Lens | null = null;
	private lensOn = 0;
	private size = { w: 1, h: 1 };
	private o = new Object3D();
	private m = new Matrix4();
	private frustum = new Frustum();
	private ball = new Sphere();
	private puffAt = 0;
	private lost = false;
	private city: City;
	private placing = false;
	private hints: number[] = [];
	private plan: Plan | null = null;
	private picked: number[] = [];
	private gone = false;
	/** Seconds since the last few frames, for the graphics readout and tests. */
	readonly times: number[] = [];
	readonly small = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 900;
	private readonly software = softwareGl();

	constructor(
		private host: HTMLElement,
		city: City,
		private onReady: () => void,
		calm: boolean,
	) {
		this.city = city;
		this.pack = packing(city.seed);
		this.budget = budgetFor("auto", this.small, this.software);
		const canvas = document.createElement("canvas");
		const gl = canvas.getContext("webgl2", {
			antialias: !this.software,
			alpha: false,
			powerPreference: "high-performance",
			stencil: false,
		});
		if (!gl) throw new Error("webgl");
		this.renderer = new WebGLRenderer({ canvas, context: gl });
		this.renderer.outputColorSpace = SRGBColorSpace;
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = PCFShadowMap;
		this.renderer.shadowMap.autoUpdate = false;
		this.renderer.info.autoReset = false;
		canvas.className = "lb-canvas";
		canvas.setAttribute("aria-hidden", "true");
		canvas.addEventListener("webglcontextlost", (e) => {
			e.preventDefault();
			this.lost = true;
		});
		canvas.addEventListener("webglcontextrestored", () => {
			this.lost = false;
			this.envAt = -1;
			this.renderer.shadowMap.needsUpdate = true;
		});
		host.insertBefore(canvas, host.firstChild);
		this.effects.calm = calm;
		this.rig.calm = calm;
		this.pmrem = new PMREMGenerator(this.renderer);
		this.scene.fog = new Fog(0xffffff, 60, 240);

		const shore = shoreMap(city.seed);
		this.sky = new Mesh(new SphereGeometry(1, 32, 20), skyMaterial(this.rings));
		this.sky.frustumCulled = false;
		this.sky.renderOrder = -10;
		this.sky.onBeforeRender = (_r, _s, cam) => {
			this.sky.position.copy(cam.position);
			this.sky.scale.setScalar(100);
			this.sky.updateMatrixWorld();
			this.sky.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, this.sky.matrixWorld);
		};
		const land = new Mesh(landShape(city.seed, this.small), landMaterial(shore));
		land.receiveShadow = true;
		const sea = new Mesh(new PlaneGeometry(640, 640).rotateX(-Math.PI / 2), waterMaterial(shore, this.rings));
		sea.position.y = -0.17;
		this.scene.add(this.sky, land, sea, this.sun, this.sun.target, this.fill, this.effects.root);
		this.sun.castShadow = true;
		this.sun.shadow.bias = -0.0006;
		this.sun.shadow.normalBias = 0.035;

		const slab = new BoxGeometry(1, 0.05, 1).translate(0, 0.025, 0);
		this.roads = new Flock(this.scene, slab, roadMaterial(), 256, "road", false);
		this.decks = [new Flock(this.scene, deckShape(false), this.paint, 32), new Flock(this.scene, deckShape(true), this.paint, 32)];
		this.trees = [new Flock(this.scene, tree(0), this.paint, 512), new Flock(this.scene, tree(1), this.paint, 512)];
		this.boats = new Flock(this.scene, ferry(), this.paint, 4);
		this.yonder = new Flock(this.scene, building("shops", 5, 0, true), this.paint, 60, "live", false);
		this.marks = new Flock(this.scene, new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), markMaterial(), 128, "live", false);
		this.marks.mesh.renderOrder = 4;
		this.traffic = new Traffic(this.paint);
		this.life = new Life(this.paint);
		this.life.onTrain = (x, z) => this.onSight("train", x, z);
		this.scene.add(...this.traffic.meshes, this.traffic.sky, this.traffic.drones, ...this.life.meshes);

		for (const [y, r] of RINGS) {
			const m = new Mesh(
				new TorusGeometry(r, 0.052, 8, 48).rotateX(Math.PI / 2),
				new MeshStandardMaterial({ color: 0x9adfc9, emissive: 0x57ffc8, emissiveIntensity: 0, roughness: 0.3 }),
			);
			m.position.set(SPIRE_AT.x, y * SPIRE_TALL, SPIRE_AT.z);
			this.ringMesh.push(m);
		}
		this.beacon = new Mesh(new PlaneGeometry(1, 60).translate(0, 30, 0), beamMaterial());
		this.beacon.position.set(SPIRE_AT.x, 8.3 * SPIRE_TALL, SPIRE_AT.z);
		this.beacon.renderOrder = 5;
		const plaza = new Kit()
			.rise(round(5.6, 5.6, 1.5, 5), 0, 0, 0, 0.07, { paint: "paving" })
			.rise(round(5, 5, 1.3, 5), 0, 0, 0.07, 0.12, { paint: "pearl", top: "paving" })
			.hoop(2.42, 0.05, 0, 0, 0.09, "mint", 2, 40)
			.build();
		const base = new Flock(this.scene, plaza, this.paint, 1);
		base.add(this.m.makeTranslation(SPIRE_AT.x, 0, SPIRE_AT.z), 0.3, 1, 1, 0);
		base.end();
		this.flocks.set("plaza", base);
		this.scene.add(...this.ringMesh, this.beacon);
		this.reach = new Mesh(new CircleGeometry(1, 72).rotateX(-Math.PI / 2), reachMaterial());
		this.reach.visible = false;
		this.reach.renderOrder = 3;
		this.scene.add(this.reach);

		for (let i = 0; i < 46; i++) {
			// A sister city across the water, to give the bay a far side.
			const t = noise(city.seed + 20, i * 3.7, 1);
			const x = 26 + (i % 23) * 3.1 + t * 2;
			this.o.position.set(x, -0.3, 92 + Math.floor(i / 23) * 7 + t * 4 - Math.abs(x - 58) * 0.12);
			this.o.scale.set(2.4 + t * 2, 0.9 + noise(city.seed + 21, i * 1.9, 2) * 2.6 * Math.max(0.25, 1 - Math.abs(x - 58) / 40), 2.4 + t * 2);
			this.o.updateMatrix();
			this.yonder.add(this.o.matrix, t, 1, 0.8, 0);
		}
		this.yonder.end();
		this.rig.roof = (x, z) => {
			let top = 0;
			const [tx, ty] = [Math.floor(x + HALF), Math.floor(z + HALF)];
			for (let dy = -2; dy <= 2; dy++)
				for (let dx = -2; dx <= 2; dx++) if (inside(tx + dx, ty + dy)) top = Math.max(top, this.tall(at(tx + dx, ty + dy)));
			return top ? top + 1.6 : 0;
		};
		this.setCity(city);
		void this.fetchModels();
	}

	private async fetchModels() {
		// The simpler shapes arrive first and stand in for everything until the full ones are here.
		const take = async (id: ModelId, far: boolean) => {
			const { geometry, map } = await loadModel(id, far);
			if (this.gone) return geometry.dispose();
			this.flocks.set(
				`${id}:${far ? 1 : 0}`,
				new Flock(this.scene, geometry, modelMaterial(map), id === "spire" ? 1 : 8, "live", id === "spire" || !(far && this.small)),
			);
			geometry.computeBoundingBox();
			this.heights.set(id, geometry.boundingBox!.max.y);
			this.seen.version = -1;
		};
		await Promise.allSettled(MODEL_IDS.map((id) => take(id, true)));
		this.onReady();
		await Promise.allSettled(MODEL_IDS.map((id) => take(id, false)));
	}

	setCity(c: City) {
		this.city = c;
		this.pack = packing(c.seed);
		this.joins.fill(-1);
		this.fresh = true;
		this.anims.clear();
		this.seen = { version: -1, moved: -1, lens: "", step: -1, rank: -1 };
	}

	setQuality(q: Quality) {
		this.quality = q;
		this.budget = budgetFor(q, this.small, this.software);
		this.pace.scale = 1;
		world.fine.value = q === "performance" || (q === "auto" && this.software) ? 0.6 : 1;
		this.traffic.most = this.budget.cars;
		this.life.most = this.budget.people;
		this.sun.shadow.map?.dispose();
		this.sun.shadow.map = null;
		this.sun.castShadow = this.budget.shadow > 0;
		if (this.sun.castShadow) this.sun.shadow.mapSize.setScalar(this.budget.shadow);
		this.composer?.dispose();
		this.bloom?.dispose();
		this.composer = null;
		this.bloom = null;
		if (this.budget.bloom) {
			this.composer = new EffectComposer(this.renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: this.budget.samples }));
			this.composer.addPass(new RenderPass(this.scene, this.rig.camera));
			this.bloom = new UnrealBloomPass(new Vector2(1, 1), 0.42, 0.55, 1);
			this.composer.addPass(this.bloom);
			this.composer.addPass(new OutputPass());
		}
		this.seen.moved = -1;
		this.resize();
	}

	resize() {
		const [w, h] = [Math.max(1, this.host.clientWidth), Math.max(1, this.host.clientHeight)];
		this.size = { w, h };
		const ratio = renderRatio(w, h, devicePixelRatio || 1, this.budget, this.pace.scale, this.renderer.capabilities.maxTextureSize);
		this.renderer.setPixelRatio(ratio);
		this.renderer.setSize(w, h);
		this.composer?.setPixelRatio(ratio);
		this.composer?.setSize(w, h);
		this.rig.resize(w, h);
		world.view.value.set(w, h);
	}

	get nightness() {
		return world.night.value;
	}

	/** The size the city is really drawn at. */
	/** What's on the screen now, as a picture. It has to be asked for in the same breath as it's drawn. */
	picture() {
		this.draw(0, false);
		return new Promise<Blob | null>((done) => this.renderer.domElement.toBlob(done, "image/png"));
	}
	drawn() {
		const v = this.renderer.getDrawingBufferSize(new Vector2());
		return { width: v.x, height: v.y };
	}

	// --- What the player is doing -------------------------------------------------------------------------------------

	setLens(l: Lens | null) {
		this.lens = l;
		if (!l) return;
		const [a, b, c] = LENS_PAINT[l];
		world.lensLow.value.set(a);
		world.lensMid.value.set(b);
		world.lensHigh.value.set(c);
		world.lensRoad.value = l === "traffic" ? 1 : 0;
	}

	/** Shows what a tool would do. Null puts the preview away. */
	preview(ask: Ask | null, plan: Plan | null) {
		this.plan = plan;
		const build = ask?.do === "build" ? ask : null;
		const key = build ? build.type : "";
		if (key !== this.ghostOf) {
			if (this.ghost) {
				this.scene.remove(this.ghost);
				this.ghost.geometry.dispose();
				(this.ghost as InstancedMesh).dispose();
			}
			this.ghost = null;
			const g = build && this.shapeOf(build.type);
			if (g) {
				const m = new InstancedMesh(g.clone(), this.ghostPaint, 1);
				m.geometry.setAttribute("live", new InstancedBufferAttribute(new Float32Array([0.4, 1, 1, 0]), 4));
				m.frustumCulled = false;
				m.renderOrder = 5;
				m.setMatrixAt(0, this.m.identity());
				this.ghost = m;
				this.scene.add(m);
			}
			this.ghostOf = this.ghost ? key : "";
		}
		if (build && this.ghost && plan) {
			const s = CIVIC[build.type].size;
			this.ghost.position.set(build.at.x + s / 2 - HALF, 0.05, build.at.y + s / 2 - HALF);
			this.ghost.rotation.y = ((build.turn ?? 0) * Math.PI) / 2;
			const live = this.ghost.geometry.getAttribute("live") as InstancedBufferAttribute;
			live.setY(0, plan.ok ? 1 : 0);
			live.needsUpdate = true;
		}
		const r = build ? CIVIC[build.type].reach : 0;
		this.reach.visible = r > 0;
		if (build && r) {
			const s = CIVIC[build.type].size;
			this.reach.position.set(build.at.x + s / 2 - HALF, 0.09, build.at.y + s / 2 - HALF);
			this.reach.scale.setScalar(r + 0.5);
		}
	}
	setPlacing(on: boolean) {
		this.placing = on;
	}
	setHints(tiles: number[]) {
		this.hints = tiles;
	}
	setPicked(tiles: number[]) {
		this.picked = tiles;
		const b = tiles.length ? this.city.built.find((x) => x.uid === this.city.ref[tiles[0]!]) : undefined;
		if (this.ghost) return;
		const r = b ? CIVIC[b.type].reach : 0;
		this.reach.visible = r > 0;
		if (!b || !r) return;
		const s = CIVIC[b.type].size;
		this.reach.position.set(b.x + s / 2 - HALF, 0.09, b.y + s / 2 - HALF);
		this.reach.scale.setScalar(r + 0.5);
	}

	/** A tile's place on the screen, in page pixels from the host's corner. */
	project(i: number, up = 0) {
		const p = middle(i);
		const v = new Vector3(p.x, up, p.z).project(this.rig.camera);
		return { x: ((v.x + 1) / 2) * this.size.w, y: ((1 - v.y) / 2) * this.size.h };
	}
	private ndc(x: number, y: number) {
		return new Vector2((x / this.size.w) * 2 - 1, 1 - (y / this.size.h) * 2);
	}
	ground(x: number, y: number) {
		return this.rig.ground(this.ndc(x, y));
	}
	tileAt(x: number, y: number) {
		const p = this.ground(x, y);
		if (!p) return null;
		const [tx, ty] = [Math.floor(p.x + HALF), Math.floor(p.z + HALF)];
		return inside(tx, ty) ? { x: tx, y: ty } : null;
	}
	/** The building under a tap, however tall it is. */
	thingAt(x: number, y: number) {
		return this.rig.building(this.ndc(x, y), (tx, ty) => this.tall(at(tx, ty)));
	}
	/** Towers gather into a skyline: whole neighbourhoods rise and fall, and no two next door match. */
	private stretch(i: number) {
		const c = this.city;
		if (this.joins[i]! >= 0) return 0.86 + ((c.variant[this.joins[i]!]! * 7) % 13) / 40;
		const own = ((c.variant[i]! * 7) % 13) / 13;
		if (c.level[i]! < 4) return 0.9 + own * 0.18;
		const hill = noise(c.seed + 9, (i % N) / 6.5, Math.floor(i / N) / 6.5);
		return 0.56 + smooth(0.25, 0.8, hill) * 0.72 + own * 0.26;
	}
	private tall(i: number) {
		const c = this.city;
		const k = c.kind[i]!;
		if (k === KIND.spire) return 9.5;
		if (k === KIND.civic) return this.heights.get(c.built.find((b) => b.uid === c.ref[i])?.type ?? "") ?? 0.6;
		if (this.joins[i]! >= 0) return (this.heights.get(this.blockKey(this.joins[i]!)) ?? 5) * this.stretch(i);
		if (k >= KIND.homes && c.level[i]) return (this.heights.get(`${ZONES[k - KIND.homes]}${c.level[i]}`) ?? 0.4) * this.stretch(i);
		return 0;
	}

	// --- Shapes -------------------------------------------------------------------------------------------------------

	private flock(zone: number, level: number, look: number, far: boolean) {
		const key = `${zone}:${level}:${look}:${far ? 1 : 0}`;
		let f = this.flocks.get(key);
		if (!f) {
			const g = building(ZONES[zone]!, level, look, far);
			g.computeBoundingBox();
			const h = `${ZONES[zone]}${level}`;
			this.heights.set(h, Math.max(this.heights.get(h) ?? 0, g.boundingBox!.max.y * 0.9));
			// On a phone only what's close throws a shadow. The shading between towers stands in for the rest.
			f = new Flock(this.scene, g, this.paint, 32, "live", !(far && this.small));
			this.flocks.set(key, f);
		}
		return f;
	}
	private blockKey(i: number) {
		return `block${this.city.kind[i]! - KIND.homes}:${this.city.variant[i]! % BLOCKS}`;
	}
	private blockFlock(i: number, far: boolean) {
		const name = this.blockKey(i);
		const key = `${name}:${far ? 1 : 0}`;
		let f = this.flocks.get(key);
		if (!f) {
			const g = block(ZONES[this.city.kind[i]! - KIND.homes]!, this.city.variant[i]! % BLOCKS, far);
			g.computeBoundingBox();
			this.heights.set(name, g.boundingBox!.max.y);
			f = new Flock(this.scene, g, this.paint, 16, "live", !(far && this.small));
			this.flocks.set(key, f);
		}
		return f;
	}
	/** The four squares of the great building a tile is part of, or just the tile. */
	together(i: number) {
		const b = this.joins[i] ?? -1;
		return b < 0 ? [i] : [b, b + 1, b + N, b + N + 1];
	}
	/** Works out which plots have become one, and celebrates the new ones. */
	private join() {
		const was = this.joins;
		// A city just opened could have been standing this way already, so it gets the benefit of the doubt.
		this.joins = joined(this.city, this.pack, this.fresh ? this.pack : was);
		for (let i = 0; i < SIZE; i++) {
			if (this.joins[i] !== i || was[i] === i) continue;
			this.blockFlock(i, true);
			if (this.fresh) continue;
			this.anims.set(i, { start: world.time.value, long: 2, kind: "grow" });
			const p = middle(i);
			this.effects.land(p.x + 0.5, p.z + 0.5, 2);
			this.effects.grew(p.x + 0.5, this.tall(i), p.z + 0.5);
			this.onSight("tower", p.x + 0.5, p.z + 0.5);
		}
		this.fresh = false;
	}
	private civicFlock(type: CivicId, far: boolean) {
		const key = `${type}:${far ? 1 : 0}`;
		const f = this.flocks.get(key);
		if (f) return f;
		if (isModel(type)) return this.flocks.get(`${type}:${far ? 0 : 1}`) ?? null;
		const g = civic(type, far);
		g.computeBoundingBox();
		this.heights.set(type, g.boundingBox!.max.y);
		const made = new Flock(this.scene, g, this.paint, 16, "live", !(far && this.small));
		this.flocks.set(key, made);
		return made;
	}
	private shapeOf(type: CivicId) {
		return this.civicFlock(type, false)?.geometry ?? null;
	}

	private visible(x: number, y: number, z: number, r: number) {
		this.ball.center.set(x, y, z);
		this.ball.radius = r;
		return this.frustum.intersectsSphere(this.ball);
	}

	/** Puts every building that can be seen, or can throw a shadow into view, into the flocks. */
	private arrange(now: number) {
		const c = this.city;
		const cam = this.rig.camera;
		this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
		for (const [k, f] of this.flocks) if (k !== "plaza") f.begin();
		for (const f of [this.roads, ...this.decks, ...this.trees]) f.begin();
		const { x: ex, y: ey, z: ez } = cam.position;
		const near = this.budget.near;
		const rows = this.budget.trees;
		const o = this.o;
		o.rotation.set(0, 0, 0);
		for (let i = 0; i < SIZE; i++) {
			const k = c.kind[i]!;
			if (k === KIND.empty && !c.tree[i]) continue;
			const { x, z } = middle(i);
			const d = Math.hypot(x - ex, ey, z - ez);
			if (k === KIND.road) {
				if (!this.visible(x, 0.3, z, 0.9)) continue;
				o.position.set(x, 0, z);
				o.scale.setScalar(1);
				o.rotation.y = 0;
				o.updateMatrix();
				let [mask, high] = [0, 0];
				[
					[0, 1],
					[1, 0],
					[0, -1],
					[-1, 0],
				].forEach(([dx, dy], s) => {
					const [tx, ty] = [(i % N) + dx!, Math.floor(i / N) + dy!];
					// The highway runs on past the edge of the map.
					const on = inside(tx, ty) ? c.kind[at(tx, ty)] === KIND.road : c.fixed[i];
					if (on) mask |= 1 << s;
					if (on && inside(tx, ty) && c.level[at(tx, ty)] === 2) high |= 1 << s;
				});
				this.roads.add(o.matrix, mask, c.level[i]!, c.traffic[i]! / 100, c.power[i]!);
				if (c.level[i] === 2) {
					const cross = (high & 5) > 0 === (high & 10) > 0;
					if (!cross && high & 10) {
						o.rotation.y = Math.PI / 2;
						o.updateMatrix();
					}
					this.decks[cross ? 1 : 0].add(o.matrix, 0.5, c.power[i]!, 1, this.lift(i, now)[1]);
				}
				continue;
			}
			if (k === KIND.empty || (k <= KIND.works && !c.level[i])) {
				if (!c.tree[i] || k !== KIND.empty || !this.visible(x, 0.5, z, 1.4)) continue;
				for (let t = 0; t < rows; t++) {
					const h = (c.variant[i]! * (t + 3) * 0.377 + i * 0.61) % 1;
					const g = (c.variant[i]! * 0.731 + t * 0.413 + i * 0.27) % 1;
					o.position.set(x + (h - 0.5) * 0.8, 0, z + (g - 0.5) * 0.8);
					o.scale.setScalar((0.75 + h * 0.75) * (rows === 1 ? 1.35 : 1));
					o.rotation.y = g * 6;
					o.updateMatrix();
					this.trees[noise(c.seed + 5, x / 6, z / 6) + h * 0.3 > 0.68 ? 1 : 0].add(o.matrix, h, 1, 1, 0);
				}
				continue;
			}
			if (k > KIND.works) continue;
			const level = c.level[i]!;
			const whole = this.joins[i]!;
			if (whole >= 0) {
				if (whole !== i || !this.visible(x + 0.5, 3.5, z + 0.5, 5.6)) continue;
				const [up, flash] = this.lift(i, now);
				const plots = this.together(i);
				o.position.set(x + 0.5, 0, z + 0.5);
				o.rotation.y = ((c.variant[i]! % 4) * Math.PI) / 2;
				o.scale.set(1, Math.max(0.02, up) * this.stretch(i), 1);
				o.updateMatrix();
				this.blockFlock(i, d > near * 1.25 + 14).add(
					o.matrix,
					((c.variant[i]! * 0.618 + i * 0.137) % 1) + 0.001,
					Math.max(...plots.map((q) => c.power[q]!)),
					plots.reduce((n, q) => n + c.fill[q]!, 0) / 1020,
					flash,
				);
				continue;
			}
			if (!this.visible(x, 2, z, 4.2)) continue;
			const look = c.variant[i]! % (this.small ? LOOKS.light : LOOKS.full);
			const [s, flash] = this.lift(i, now);
			const road = c.access[i]!;
			let turn = c.variant[i]! % 4;
			if (road >= 0) {
				const [dx, dy] = [(road % N) - (i % N), Math.floor(road / N) - Math.floor(i / N)];
				turn = Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? 0 : 2) : dx > 0 ? 1 : 3;
			}
			o.position.set(x, 0, z);
			o.rotation.y = (turn * Math.PI) / 2;
			const v = this.stretch(i);
			o.scale.set(s > 1 ? 1 : 0.7 + s * 0.3, Math.max(0.02, s) * v, s > 1 ? 1 : 0.7 + s * 0.3);
			o.updateMatrix();
			this.flock(k - KIND.homes, level, look, d > near + level * (this.small ? 0.8 : 3)).add(
				o.matrix,
				((c.variant[i]! * 0.618 + i * 0.137) % 1) + 0.001,
				c.power[i]!,
				c.fill[i]! / 255,
				flash,
			);
		}
		for (const b of c.built) {
			const s = CIVIC[b.type].size;
			const [x, z] = [b.x + s / 2 - HALF, b.y + s / 2 - HALF];
			if (!this.visible(x, 0.8, z, 1.4 * s)) continue;
			const i = at(b.x, b.y);
			const [up, flash] = this.lift(i, now);
			o.position.set(x, 0, z);
			o.rotation.y = (b.turn * Math.PI) / 2;
			o.scale.set(1, Math.max(0.02, up), 1);
			o.updateMatrix();
			const made = CIVIC[b.type].power;
			const on = made > 0 ? (c.access[i]! >= 0 ? (stormy(c) && c.rank < 5 ? 0.45 : 1) : 0.1) : b.type === "park" ? 1 : c.power[i]!;
			this.civicFlock(b.type, Math.hypot(x - ex, ey, z - ez) > near * 0.9)?.add(o.matrix, (b.uid * 0.618) % 1, on, 1, flash);
		}
		const spire = this.flocks.get(this.budget.near < 30 ? "spire:1" : "spire:0") ?? this.flocks.get("spire:1");
		if (spire) {
			o.position.set(SPIRE_AT.x, 0.1, SPIRE_AT.z);
			o.rotation.y = 0;
			o.scale.set(1, SPIRE_TALL, 1);
			o.updateMatrix();
			spire.add(o.matrix, 0.5, 0.45 + c.rank * 0.12, 1, 0);
		}
		for (const [k, f] of this.flocks) if (k !== "plaza") f.end();
		for (const f of [this.roads, ...this.decks, ...this.trees]) f.end();
	}

	/** How tall something is drawn just now, and how bright its sweep of light, as it goes up. */
	private lift(i: number, now: number): [number, number] {
		const a = this.anims.get(i);
		if (!a) return [1, 0];
		const t = (now - a.start) / a.long;
		if (t >= 1) return [1, 0];
		if (this.effects.calm) return [1, 1 - t];
		// Up past its height, then it settles.
		const from = a.kind === "build" ? 0 : 0.62;
		const s = 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
		return [from + (1 - from) * s, Math.max(0.001, 1 - t)];
	}

	private writeTiles() {
		const c = this.city;
		const hard = world.tiles.value as DataTexture;
		const soft = softTiles.value as DataTexture;
		const p = hard.image.data as Uint8Array;
		const l = this.lens;
		for (let i = 0; i < SIZE; i++) {
			const k = c.kind[i]!;
			const zoned = k >= KIND.homes && k <= KIND.works;
			p[i * 4] = zoned ? (c.level[i] ? 1 : k) : k === KIND.civic || k === KIND.spire || k === KIND.road ? 1 : c.rubble[i] ? 5 : 0;
			const used = zoned || k === KIND.civic;
			const v = !l
				? 0
				: l === "power"
					? used || k === KIND.road
						? c.power[i]! * 255
						: 70
					: l === "happy"
						? k === KIND.homes && c.level[i]
							? c.happy[i]! * 2.55
							: 120
						: l === "traffic"
							? 0
							: c[l][i]! * 2.55;
			p[i * 4 + 1] = v;
			p[i * 4 + 2] = c.land.includes(sectorOf(i)) ? 255 : 0;
			p[i * 4 + 3] = Math.min(255, this.tall(i) * 50);
		}
		(soft.image.data as Uint8Array).set(p);
		hard.needsUpdate = true;
		soft.needsUpdate = true;
	}

	private writeMarks(time: number) {
		const o = this.o;
		this.marks.begin();
		o.rotation.set(0, 0, 0);
		o.scale.setScalar(1);
		const put = (list: number[], kind: number, y = 0.075) => {
			for (const i of list) {
				const { x, z } = middle(i);
				o.position.set(x, y, z);
				o.updateMatrix();
				this.marks.add(o.matrix, kind, time, 0, 0);
			}
		};
		if (this.plan) {
			put(this.plan.good, 0);
			put(this.plan.bad, 1);
		} else put(this.hints, 3);
		put(this.picked, 2, 0.085);
		this.marks.end();
	}

	// --- Light --------------------------------------------------------------------------------------------------------

	private light(dt: number, cut: number) {
		const c = this.clock;
		const t = c < 0.62 ? (c / 0.62) * 0.5 : 0.5 + ((c - 0.62) / 0.38) * 0.5;
		const a = t * Math.PI * 2;
		const high = Math.sin(a);
		const night = smooth(0.16, -0.14, high);
		const gold = Math.exp(-((high - 0.08) ** 2) / 0.035);
		world.night.value = night;
		const storm = world.storm.value;
		const want = stormy(this.city) ? 1 : 0;
		world.storm.value += (want - storm) * Math.min(1, dt * 0.8);
		// The moon takes over from the sun as it goes down.
		const day = high > 0;
		// Up behind the hills, over the shoulder of the town, and down into the bay.
		const way = day ? -0.55 + t * 2 * 2.2 : 2.5 - (t - 0.5) * 2 * 2;
		const up = Math.max(0.3, Math.abs(high) * 0.95);
		const dir = world.sun.value.set(Math.cos(way), up / Math.sqrt(1.02 - Math.min(1, up * up)), Math.sin(way)).normalize();
		const mix = (d: number, g: number, n: number, out: Color) => {
			tmp.set(d);
			out
				.copy(tmp)
				.lerp(tmp.set(g), gold * (1 - night))
				.lerp(tmp.set(n), night);
			return out.lerp(tmp.set(0x2b3346), storm * 0.72 * (1 - night * 0.6));
		};
		mix(0x6fb4de, 0x6b7cc0, 0x0a1230, world.sky.value);
		mix(0xe6eee8, 0xffb384, 0x22345e, world.horizon.value);
		mix(0xffe6bd, 0xffa262, 0x86a6ff, this.sun.color);
		const strength = smooth(0.0, 0.3, Math.abs(high));
		this.sun.intensity = ((day ? 5 : 0.9) * (0.35 + strength * 0.65) + gold * 0.5 * (day ? 1 : 0)) * (1 - storm * 0.72) + cut * 5;
		this.fill.color.copy(world.sky.value).lerp(tmp.set(0xffffff), 0.35);
		this.fill.groundColor.set(0x8a8272).lerp(tmp.set(0x1a2036), night);
		this.fill.intensity = 0.42 - night * 0.05 + cut * 2;
		const fog = this.scene.fog as Fog;
		fog.color.copy(world.horizon.value).lerp(world.sky.value, 0.05);
		// Drawn straight to the screen, haze goes on after the tone curve, so it needs the curve worked in to match the sky.
		if (!this.composer) filmic(fog.color, 0.88 + night * 0.24);
		fog.near = 26 + this.rig.now.far * 1.25 - storm * 14;
		fog.far = 190 + this.rig.now.far * 1.2 - storm * 60;
		this.renderer.toneMappingExposure = 0.88 + night * 0.24;
		// Drawing into the composer's own picture skips this, and its last pass applies it, so it's the same either way.
		this.renderer.toneMapping = ACESFilmicToneMapping;
		if (this.bloom) this.bloom.strength = 0.18 + night * 0.2 + storm * 0.1;

		const target = this.rig.now;
		const wide = Math.min(44, Math.max(10, target.far * 0.78));
		const s = this.sun.shadow.camera;
		if (Math.abs(s.right - wide) > wide * 0.04) {
			s.left = s.bottom = -wide;
			s.right = s.top = wide;
			s.near = 1;
			s.far = 130;
			s.updateProjectionMatrix();
		}
		// Steps of whole shadow pixels, or edges crawl as the camera moves.
		const px = (wide * 2) / (this.budget.shadow || 1024);
		const [x, z] = [Math.round(target.x / px) * px, Math.round(target.z / px) * px];
		this.sun.target.position.set(x, 0, z);
		this.sun.position.set(x, 0, z).addScaledVector(dir, 60);

		// What shiny things reflect: the sky, looked at again as the day turns.
		if (Math.abs(c - this.envAt) > 0.035 || this.envAt < 0) {
			this.envAt = c;
			const s2 = new Scene();
			const sky = new Mesh(this.sky.geometry, this.sky.material);
			sky.scale.setScalar(50);
			s2.add(sky);
			const was = this.renderer.toneMapping;
			this.renderer.toneMapping = NoToneMapping;
			const next = this.pmrem.fromScene(s2, 0.02, 0.1, 100);
			this.renderer.toneMapping = was;
			this.env?.dispose();
			this.env = next;
			this.scene.environment = next.texture;
		}
		this.scene.environmentIntensity = 0.42 - storm * 0.12;
	}

	// --- Events and frames --------------------------------------------------------------------------------------------

	/** Something was built by the player. */
	built(tiles: number[], big: boolean) {
		const now = world.time.value;
		tiles.forEach((i, k) => {
			this.anims.set(i, { start: now + (big ? 0 : Math.min(k, 12) * 0.02), long: big ? 1.1 : 0.5, kind: "build" });
			const p = middle(i);
			if (!big && k < 14) this.effects.dust(p.x, p.z, 0.6);
		});
	}
	showEvents(list: CityEvent[]) {
		const now = world.time.value;
		const side = new Vector3().setFromMatrixColumn(this.rig.camera.matrixWorld, 0);
		for (const e of list) {
			if ("i" in e) {
				const p = middle(e.i);
				if (e.t === "spawn") {
					this.anims.set(e.i, { start: now, long: 0.8, kind: "build" });
					this.effects.dust(p.x, p.z, 0.8);
				} else if (e.t === "grow") {
					this.anims.set(e.i, { start: now, long: 1.3, kind: "grow" });
					this.effects.grew(p.x, this.tall(e.i), p.z);
				} else if (e.t === "shrink") this.effects.fall(p.x, p.z, 0.6);
				else if (e.t === "burnt") {
					this.effects.fall(p.x, p.z, 1.2);
					this.rig.jolt(0.35);
				} else if (e.t === "saved") for (let k = 0; k < 8; k++) this.effects.smoke(p.x, this.tall(e.i) * 0.8, p.z, 0, 0.5);
				else if (e.t === "strike") {
					this.effects.strike(p.x, this.tall(e.i), p.z, side);
					this.rig.jolt(0.55);
				}
			} else if (e.t === "rank") {
				this.effects.crown(SPIRE_AT.x, SPIRE_AT.z, 8.5 * SPIRE_TALL);
				this.flash = 1;
				this.fireworks(e.rank);
				this.rig.jolt(0.3);
			}
		}
	}
	/** One burst for every ring, and a few more, over the bay round the spire. */
	private fireworks(rank: number) {
		if (this.effects.calm) return;
		for (let k = 0; k < 4 + rank * 2; k++) {
			const a = k * 2.4;
			const [x, y, z] = [SPIRE_AT.x + Math.cos(a) * (3 + (k % 3) * 2), 8 + (k % 4) * 1.6, SPIRE_AT.z + 1.5 + Math.sin(a) * 3];
			const wait = 0.7 + k * 0.42;
			this.effects.burst(x, y, z, wait, k);
			this.shows.push({ at: world.time.value + wait, x, z });
		}
	}
	private shows: { at: number; x: number; z: number }[] = [];
	/** Something the player put up lands. */
	landed(i: number, size: number) {
		const [x, z] = [(i % N) - HALF + size / 2, Math.floor(i / N) - HALF + size / 2];
		this.effects.land(x, z, size);
		this.rig.jolt(0.12 + size * 0.06);
	}
	cleared(tiles: number[]) {
		for (const i of tiles.slice(0, 20)) this.effects.fall(middle(i).x, middle(i).z, 0.4);
	}

	private smoky(now: number) {
		if (now < this.puffAt) return;
		this.puffAt = now + 0.07;
		const c = this.city;
		for (let k = 0; k < 5; k++) {
			const i = Math.floor(Math.random() * SIZE);
			if (c.kind[i] === KIND.works && c.level[i]! > 1 && c.level[i]! < 5 && c.fill[i]! > 60 && c.power[i])
				this.effects.smoke(middle(i).x, this.tall(i), middle(i).z, 0.45);
		}
		for (const b of c.built)
			if (b.type === "bio" && Math.random() < 0.12) {
				const a = (b.turn * Math.PI) / 2;
				const [x, z] = [-0.35 * Math.cos(a) - 0.45 * Math.sin(a), 0.35 * Math.sin(a) - 0.45 * Math.cos(a)];
				this.effects.smoke(b.x + 1 - HALF + x, 1.6, b.y + 1 - HALF + z, 0.7, 0.45);
			}
	}

	private burning(now: number) {
		const c = this.city;
		const list: { x: number; y: number; z: number; s: number }[] = [];
		const help: { x: number; y: number; z: number; near: number }[] = [];
		for (let i = 0; i < SIZE; i++) {
			if (!c.fire[i]) continue;
			const p = middle(i);
			const s = Math.min(1, c.fire[i]! / 130);
			const top = this.tall(i);
			// On a great building the flames lick out of its side, not from the middle of it.
			const b = this.joins[i]!;
			if (b >= 0) {
				const m = middle(b);
				p.x += (p.x - m.x - 0.5) * 0.7;
				p.z += (p.z - m.z - 0.5) * 0.7;
			}
			// Off the roof, where it can be seen from anywhere, and bigger from high up so none is missed.
			const seen = 1 + this.rig.now.far / 34;
			list.push({ ...p, y: top * (b >= 0 ? 0.55 : 0.9), s: (0.3 + s) * seen }, { x: p.x + 0.16, z: p.z + 0.2, y: 0.05, s: s * 0.8 });
			if (Math.random() < 0.2) this.effects.smoke(p.x, top + 0.3, p.z, 1, 0.5);
			if (c.help[i]) {
				const near = Math.min(1, c.help[i]! / 9);
				help.push({ ...p, y: top, near });
				if (near === 1 && Math.random() < 0.2)
					this.effects.mist(p.x + (Math.random() - 0.5) * 0.7, top + 0.7, p.z + (Math.random() - 0.5) * 0.7);
			}
		}
		this.effects.flames.set(list);
		this.traffic.send(help, now);
	}

	/** Draws one frame. `moving` is false while the city is paused. */
	draw(dt: number, moving: boolean, fresh = true) {
		if (this.lost || this.gone) return;
		const c = this.city;
		this.times.push(dt * 1000);
		if (this.times.length > 600) this.times.shift();
		if (this.quality === "auto" && fresh && this.pace.frame(dt)) this.resize();
		const step = Math.min(dt, 0.05);
		world.time.value += step;
		const now = world.time.value;
		if (moving) this.clock = (this.clock + dt / 300) % 1;
		this.rig.update(step, now);
		const cut = this.effects.update(this.rig.now.x, this.rig.now.z);
		this.light(dt, cut);

		this.lensOn += ((this.lens ? 1 : 0) - this.lensOn) * Math.min(1, step * 9);
		world.lens.value = this.lensOn < 0.004 ? 0 : this.lensOn;
		world.grid.value += ((this.placing ? 1 : 0) - world.grid.value) * Math.min(1, step * 9);
		const s = this.seen;
		const tick = c.step >> 3;
		const changed = s.version !== c.version;
		if (changed || s.step !== tick) this.join();
		if (changed || s.moved !== this.rig.moved || s.step !== tick || this.anims.size > 0) {
			this.arrange(now);
			// Done with, seen or not: one left behind would have the whole city laid out again every frame.
			for (const [i, a] of this.anims) if (now >= a.start + a.long) this.anims.delete(i);
			// Shadows move when something does. Otherwise a few times a second is plenty for the sun.
			if (changed || s.moved !== this.rig.moved) this.renderer.shadowMap.needsUpdate = !this.small || this.frame % 3 === 0 || changed;
		}
		if (changed || s.step !== tick || s.lens !== (this.lens ?? "")) this.writeTiles();
		Object.assign(s, { version: c.version, moved: this.rig.moved, step: tick, lens: this.lens ?? "" });
		if (this.frame++ % 20 === 0 || (this.anims.size > 0 && this.frame % 2 === 0)) this.renderer.shadowMap.needsUpdate = true;
		this.writeMarks(now);
		(this.marks.mesh.material as ShaderMaterial).uniforms.time!.value = now;
		(this.reach.material as ShaderMaterial).uniforms.time!.value = now;
		if (moving || !this.frame) this.traffic.update(c, step, now, this.rig.now);
		this.life.update(c, moving ? step : 0, this.rig.now);
		while (this.shows[0] && this.shows[0].at <= now) {
			const f = this.shows.shift()!;
			this.onSight("firework", f.x, f.z);
		}
		this.burning(now);
		if (moving && !this.effects.calm) this.smoky(now);

		const lit = c.rank;
		this.flash = Math.max(0, this.flash - step * 0.35);
		this.rings.value = lit * (0.85 + 0.15 * Math.sin(now * 1.4));
		this.ringMesh.forEach((m, k) => {
			const on = k < lit;
			const fresh = k === lit - 1 ? this.flash * 5 : 0;
			(m.material as MeshStandardMaterial).emissiveIntensity = on
				? 0.85 + world.night.value * 1.5 + fresh + Math.sin(now * 2 - k * 0.9) * 0.2
				: 0;
			m.visible = on;
			m.rotation.y = now * 0.2 * (k % 2 ? 1 : -1);
		});
		const beam = this.beacon.material as ShaderMaterial;
		beam.uniforms.power!.value = lit ? (0.1 + lit * 0.05) * (0.3 + world.night.value * 0.7) + this.flash * 0.6 + (lit >= 5 ? 0.35 : 0) : 0;
		this.beacon.rotation.y = this.rig.now.turn;
		this.boats.begin();
		for (let k = 0; k < 3; k++) {
			const a = now * 0.035 + k * 2.1;
			this.o.position.set(Math.cos(a) * (13 + k * 5) + 6, -0.12 + Math.sin(now * 1.2 + k) * 0.03, 30 + k * 6 + Math.sin(a) * 6);
			this.o.rotation.set(Math.sin(now + k) * 0.02, Math.atan2(-Math.sin(a) * (13 + k * 5), Math.cos(a) * 6), 0);
			this.o.scale.setScalar(1);
			this.o.updateMatrix();
			this.boats.add(this.o.matrix, k * 0.3, 1, 1, 0);
		}
		this.boats.end();

		this.renderer.info.reset();
		if (this.composer) this.composer.render(step);
		else this.renderer.render(this.scene, this.rig.camera);
	}

	dispose() {
		this.gone = true;
		for (const f of [...this.flocks.values(), this.roads, ...this.decks, ...this.trees, this.marks, this.boats, this.yonder]) f.dispose();
		this.traffic.dispose();
		this.life.dispose();
		this.effects.dispose();
		this.composer?.dispose();
		this.bloom?.dispose();
		this.env?.dispose();
		this.pmrem.dispose();
		this.scene.traverse((o) => {
			if (!(o instanceof Mesh)) return;
			o.geometry.dispose();
			for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
				(m as MeshStandardMaterial).map?.dispose();
				m.dispose();
			}
		});
		this.paint.dispose();
		this.ghost?.geometry.dispose();
		this.ghostPaint.dispose();
		this.renderer.dispose();
		this.renderer.forceContextLoss();
		this.renderer.domElement.remove();
	}
}
const tmp = new Color();

/** Where the water starts, for every column the bay can be seen in. */
function shoreMap(seed: number): Texture {
	const n = 512;
	const t = new DataTexture(
		new Float32Array(Array.from({ length: n }, (_, k) => shoreline(seed, (k / (n - 1)) * 160 - 80 + HALF) + 0.55)),
		n,
		1,
		RedFormat,
		FloatType,
	);
	t.magFilter = LinearFilter;
	t.minFilter = LinearFilter;
	t.needsUpdate = true;
	return t;
}

/** The ground: flat where the city goes, sliding under the bay to the south and climbing into hills behind. */
function landShape(seed: number, small: boolean) {
	const lines: number[] = [];
	const step = small ? 0.8 : 0.5;
	for (let v = -36; v <= 36; v += step) lines.push(v);
	const rest: number[] = [];
	for (let v = 36, d = 1.5; v < 270; d *= small ? 1.22 : 1.13) {
		v += d;
		rest.push(v);
	}
	const all = [...rest.map((v) => -v).reverse(), ...lines, ...rest];
	const n = all.length;
	const pos = new Float32Array(n * n * 3);
	const index: number[] = [];
	for (let r = 0; r < n; r++)
		for (let q = 0; q < n; q++) {
			const [x, z] = [all[q]!, all[r]!];
			const land = shoreline(seed, x + HALF - 0.5) + 0.5 - (z + HALF);
			const plaza = Math.max(Math.abs(x - SPIRE_AT.x), Math.abs(z - SPIRE_AT.z)) - 3.1;
			const on = Math.max(land, -plaza);
			let y = -1.1 * smooth(0.1, -1.7, on);
			const out = Math.max(Math.abs(x) - 35, -z - 35, 0);
			const ridge = 1 - Math.abs(noise(seed + 2, x / 34, z / 34) * 2 - 1);
			y += smooth(1, 70, out) * smooth(0, 14, land) * (4 + ridge * 21 + noise(seed + 3, x / 9, z / 9) * 4);
			const isle =
				Math.exp(-(((x - 58) / 40) ** 2) - ((z - 97) / 11) ** 2) + 0.8 * Math.exp(-(((x + 70) / 26) ** 2) - ((z - 118) / 16) ** 2);
			y += isle * 2.6;
			pos.set([x, y, z], (r * n + q) * 3);
			if (r < n - 1 && q < n - 1) {
				const i = r * n + q;
				index.push(i, i + n, i + 1, i + 1, i + n, i + n + 1);
			}
		}
	const g = new PlaneGeometry();
	g.deleteAttribute("uv");
	g.setAttribute("position", new BufferAttribute(pos, 3));
	g.setIndex(index);
	g.computeVertexNormals();
	return g;
}

/** A length of raised road on slim legs, straight or where roads meet. */
function deckShape(cross: boolean) {
	const k = new Kit();
	k.rise(ring(0.055, 6), 0, 0, 0.04, DECK - 0.05, { paint: "pearl", top: null }, { grow: 1.5, soft: true });
	k.rise(round(0.6, 1, 0, 0), 0, 0, DECK - 0.05, DECK, { paint: "mist", top: "graphite" }, { bottom: true });
	if (!cross) {
		for (const x of [-0.29, 0.29]) k.box(0.02, 0.025, 1, x, DECK, 0, { paint: "violet", part: 2 });
		for (const z of [-0.25, 0.25]) k.box(0.02, 0.004, 0.22, 0, DECK, z, { paint: "white" });
		return k.build();
	}
	k.rise(round(1, 0.6, 0, 0), 0, 0, DECK - 0.048, DECK + 0.001, { paint: "mist", top: "graphite" }, { bottom: true });
	for (const [x, z] of [
		[1, 1],
		[1, -1],
		[-1, 1],
		[-1, -1],
	] as const)
		k.box(0.2, 0.025, 0.02, x * 0.4, DECK, z * 0.29, { paint: "violet", part: 2 }).box(0.02, 0.025, 0.2, x * 0.29, DECK, z * 0.4, {
			paint: "violet",
			part: 2,
		});
	return k.build();
}

/** Squares over the ground: 0 will be built, 1 can't be, 2 is picked, 3 is a hint. Each has its own pattern, not just a colour. */
function markMaterial() {
	return new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		polygonOffset: true,
		polygonOffsetFactor: -2,
		uniforms: { time: { value: 0 } },
		vertexShader:
			"attribute vec4 live; varying vec2 vUv; varying float vK; varying vec2 vP; void main(){ vUv=uv; vK=live.x; vec4 w=instanceMatrix*vec4(position,1.); vP=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }",
		fragmentShader: `varying vec2 vUv; varying float vK; varying vec2 vP; uniform float time;
void main(){ vec2 p=abs(vUv-.5); float b=max(p.x,p.y); float w=fwidth(vUv.x)+.004; float rim=smoothstep(.42-w,.42,b); vec3 c; float a;
 if(vK<.5){ c=vec3(.3,1.,.76); a=.3+rim*.55; }
 else if(vK<1.5){ c=vec3(1.,.32,.66); vec2 q=vUv-.5; float x=min(abs(q.x-q.y),abs(q.x+q.y)); a=.26+rim*.5+(1.-smoothstep(.04,.04+w*1.4,x))*step(b,.3)*.65; }
 else if(vK<2.5){ c=vec3(1.); float corner=step(.26,min(p.x,p.y)); a=smoothstep(.43-w,.43,b)*corner; }
 else { c=vec3(.42,1.,.8); float beat=.5+.5*sin(time*4.-(vP.x+vP.y)*.9); a=(.2+rim*.8)*(.55+.45*beat); }
 gl_FragColor=vec4(c*1.15,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
	});
}
function reachMaterial() {
	return new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: { time: { value: 0 } },
		vertexShader: "varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
		fragmentShader: `varying vec2 vP; uniform float time; void main(){ float d=length(vP); float w=fwidth(d); float a=atan(vP.y,vP.x); float rim=smoothstep(1.-w*3.5,1.-w*2.,d)*step(.35,fract(a*11.+time*.25)); float wash=.05+.1*smoothstep(.5,1.,d); gl_FragColor=vec4(.6,1.,.86,wash+rim*.85); }`,
	});
}
function beamMaterial() {
	return new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		side: 2,
		uniforms: { power: { value: 0 } },
		vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
		fragmentShader:
			"varying vec2 vUv; uniform float power; void main(){ float x=abs(vUv.x-.5)*2.; float a=exp(-x*x*9.)*pow(1.-vUv.y,1.6)*power; gl_FragColor=vec4(vec3(.5,1.,.86)*1.3,min(a,1.)); }",
	});
}
