import {
	AdditiveBlending,
	BufferGeometry,
	Float32BufferAttribute,
	Group,
	Mesh,
	OrthographicCamera,
	PlaneGeometry,
	Points,
	PointsMaterial,
	Scene,
	ShaderMaterial,
	TextureLoader,
	Vector3,
	WebGLRenderer,
} from "three";
import { makeAudience } from "./audience.ts";
import foundry from "./foundry.webp";
import glacier from "./glacier.webp";
import { AdaptiveScale, type Quality, renderRatio } from "./quality.ts";
import { makeCabinet, makeCradle, makeMarquee, makeShutters, makeWings, rigMaterial } from "./rig.ts";
import { createSeededRandom } from "./utils/random.ts";
import { makeRibbon, makeSideTower, makeSpot, makeTruss, makeVenues } from "./venue.ts";
import warehouse from "./warehouse.webp";

const venues = [foundry, warehouse, glacier];
const palettes = [
	[0x52ffe1, 0xcf63ff],
	[0xd4ff5d, 0xa457ff],
	[0xff69bf, 0x63deff],
] as const;

// The shafts are behind the entire rig and fade out before the floor.
// They have no depth intersections, so the scene needs no depth prepass.
function lantern() {
	const mat = new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		blending: AdditiveBlending,
		uniforms: { tint: { value: new Vector3() }, brightness: { value: 0 } },
		vertexShader: `
 varying vec2 v;
 void main(){
 v=vec2(uv.x-.5,0.97-uv.y);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
		fragmentShader: `
 uniform vec3 tint;
 uniform float brightness;
 varying vec2 v;
 void main(){
 float edge=abs(v.x)/(.04+max(0.,v.y)*.49);
 float beam=smoothstep(-.012,.001,v.y)*(1.-smoothstep(.0,1.,edge))*(1.-v.y)*(1.-v.y);
 vec2 p=v*vec2(8.,20.);
 float flare=1./(1.+dot(p,p)*22.);
 float scatter=1./(1.+dot(p,p)*2.);
 float streak=1./(1.+p.x*p.x*4.+p.y*p.y*520.);
 gl_FragColor=vec4(tint*(beam*.96+flare*.43+scatter*.61)+vec3(.55*flare+.33*streak),brightness);
 }`,
	});
	return new Mesh(new PlaneGeometry(2.8, 7).translate(0, -3.5, 0), mat);
}

// Local light spill gives the lens a soft halo without a full-frame blur.
function spill(material: ShaderMaterial) {
	const glow = new ShaderMaterial({
		uniforms: material.uniforms,
		transparent: true,
		blending: AdditiveBlending,
		depthWrite: false,
		vertexShader: `
 varying vec2 v;
 void main(){
 v=position.xy;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
		fragmentShader: `
 varying vec2 v;
 uniform vec3 mint,orchid;
 uniform float power,kick;
 void main(){
 float d=length(v);
 float broad=exp2(-abs(d-1.06)*4.);
 float narrow=exp2(-abs(d-.89)*8.);
 float mask=1.-smoothstep(1.17,1.72,d);
 vec3 tint=mint*broad+orchid*narrow;
 gl_FragColor=vec4(tint,mask*(.087+.054*power+.065*kick));
 }`,
	});
	const lens = new Mesh(new PlaneGeometry(3.46, 3.46), glow);
	lens.position.z = 0.41;
	return lens;
}

function fallback(host: HTMLElement) {
	const photo = document.createElement("div");
	photo.style.cssText = "position:absolute;inset:0;background-size:cover;background-position:center;opacity:.64";
	host.appendChild(photo);
	let last = -1;
	return {
		renderer: null,
		setQuality(_mode: Quality) {},
		draw(_time: number, _beat: number, pack: number) {
			if (last !== pack) photo.style.backgroundImage = `url("${venues[pack]}")`;
			last = pack;
		},
		dispose() {
			photo.remove();
		},
	};
}

export function createStage(host: HTMLElement, report: (label: string) => void) {
	const canvas = document.createElement("canvas");
	const context = canvas.getContext("webgl2", { alpha: false, antialias: true });
	if (!context) {
		report("3D unavailable · Static stage");
		return fallback(host);
	}
	const limits = context.getParameter(context.MAX_VIEWPORT_DIMS) as Int32Array;
	const maxSize = context.getParameter(context.MAX_RENDERBUFFER_SIZE) as number;
	const limitX = Math.min(limits[0]!, maxSize),
		limitY = Math.min(limits[1]!, maxSize);
	const adaptive = new AdaptiveScale();
	let mode: Quality = "Auto",
		deviceRatio = 0,
		viewWidth = 0,
		viewHeight = 0;
	const renderer = new WebGLRenderer({ canvas, context });
	canvas.style.cssText = "display:block;width:100%;height:100%;pointer-events:none";
	canvas.setAttribute("aria-hidden", "true");
	host.appendChild(canvas);
	const scene = new Scene();
	const camera = new OrthographicCamera(-5, 5, 5, -5, 0.1, 30);
	camera.position.z = 10;
	const loader = new TextureLoader();
	const rooms = venues.map((url) => loader.load(url));
	const metal = rigMaterial();
	const crowd = makeAudience(metal);
	scene.add(crowd.mesh);
	const backdrop = new Mesh(
		new PlaneGeometry(1, 10),
		new ShaderMaterial({
			uniforms: {
				room: { value: rooms[0] },
				aspect: { value: 1 },
				foot: { value: new Vector3() },
				detailLevel: metal.uniforms.detailLevel!,
				mint: metal.uniforms.mint!,
				orchid: metal.uniforms.orchid!,
				power: metal.uniforms.power!,
				kick: metal.uniforms.kick!,
			},
			vertexShader: `
 varying vec2 v;
 void main(){
 v=uv-.5;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
			fragmentShader: `
 varying vec2 v;
 uniform sampler2D room;
 uniform vec3 foot,mint,orchid;
 uniform float aspect,power,kick,detailLevel;
 void main(){
 vec3 base=texture2D(room,v*vec2(min(1.,.36+.36*aspect),1.)+.5).rgb;
 float shade=1.-smoothstep(.16,.52,dot(v,v))*.59;
 vec3 lit=base*.62*shade;
 if(aspect>=.96){
   vec2 delta=vec2(abs(v.x)*aspect*10.-min(3.05+aspect*1.48,1.53+2.35*aspect),v.y*10.-.18);
   float d=length(delta);
   vec3 tint=mix(mint,orchid,smoothstep(-2.,2.,delta.x));
   lit+=tint*(.08+.08*power+.04*kick)*exp2(-abs(d-2.54)*1.6);
 }
 // Portrait uses suspended monitors. In landscape, project the cabinet feet
 // into the floor photograph and let its grain break up the reflected light.
 if(aspect>=.96 && v.y<-.18){
   vec2 d=(vec2(abs(v.x)*aspect,v.y)*10.-foot.xy)/foot.z;
   float x=abs(d.x);
   float pool=exp2(-.43*x*x-3.8*d.y*d.y);
   float edge=max(0.,x-1.21);
   float contact=exp2(-31.*edge*edge-154.*d.y*d.y);
   lit*= (1.-.78*pool)*(1.-.91*contact);
   float floorGrain=clamp(dot(base,vec3(1.6,2.2,1.4)),.21,1.12);
   float depth=max(0.,-d.y);
   float u=x+.055*(floorGrain-.53);
   float lamp=exp2(-abs(u-.78)*6.)+.26*exp2(-u*u*1.6);
   float ends=exp2(-abs(u-1.28)*9.);
   vec3 color=mint*lamp+orchid*ends;
   float reflection=smoothstep(-.035,.1,-d.y)*exp2(-depth*2.5);
   lit+=color*(reflection*(.31+.09*power+.09*kick)*floorGrain+.036*pool);
   if(detailLevel>1.5){
     // Reflections of the moving-head lenses stretch along the floor grain.
     float streak=fract((abs(v.x)*10.-1.93)/.85+.5+.08*(floorGrain-.5))-.5;
     float wash=exp2(-abs(streak)*10.)*smoothstep(.19,.5,-v.y);
     lit+=mix(orchid,mint,smoothstep(.23,.46,abs(v.x)))*wash*floorGrain*(.16+.19*power+.08*kick);
   }
 }
 gl_FragColor=vec4(lit+vec3(.009,.008,.039),1.);
 }`,
		}),
	);
	backdrop.position.z = -5;
	scene.add(backdrop);
	const emblem = makeMarquee(metal);
	emblem.position.z = 1;
	const crown = makeShutters(metal);
	emblem.add(crown);
	scene.add(emblem);
	const cabinets = [makeCabinet(metal, false), makeCabinet(metal, true)];
	const installations = makeVenues(metal);
	const truss = makeTruss(metal);
	truss.position.set(0, 4.72, -2.45);
	scene.add(truss);
	const fixture = makeSpot(metal);
	const outrigger = makeSideTower(metal);
	const ribbon = makeRibbon(metal);
	const rack = makeCradle(metal);

	const haze = spill(metal);
	const bridge = makeWings(metal);

	const sides = [-1, 1].map((side) => {
		const tower = new Group();
		const sideLight = outrigger.clone();
		scene.add(sideLight);
		const subwoofer = cabinets[1]!.clone();

		for (let i = 0; i < 2; i++) {
			const box = i === 1 ? subwoofer : cabinets[0]!.clone();

			box.position.y = -i * 2.7;
			box.add(haze.clone());
			tower.add(box);
		}
		const wall = ribbon.clone();
		scene.add(wall);
		const sets = installations.map(({ core, rim }) => {
			const hub = core.clone(),
				outer = rim.clone();
			scene.add(hub, outer);
			return { hub, outer };
		});
		const lamps = Array.from({ length: 4 }, () => {
			const lamp = fixture.clone();
			scene.add(lamp);
			return lamp;
		});
		const wing = bridge.clone();
		scene.add(wing);
		const beams = Array.from({ length: 4 }, () => {
			const beam = lantern();
			scene.add(beam);
			return beam;
		});
		const cradle = rack.clone();
		cradle.rotation.y = -side * 0.14;
		scene.add(tower, cradle);
		return { side, tower, sideLight, subwoofer, cradle, wall, sets, lamps, beams, wing };
	});
	const rng = createSeededRandom(552032);
	const sparks = new Float32Array(360 * 3);
	for (let i = 0; i < sparks.length; i += 3) {
		sparks[i] = rng() * 22 - 11;
		sparks[i + 1] = rng() * 15 - 7.5;
		sparks[i + 2] = rng();
	}
	const dust = new Points(
		new BufferGeometry().setAttribute("position", new Float32BufferAttribute(sparks, 3)),
		new PointsMaterial({ size: 2.3, sizeAttenuation: false, transparent: true, depthWrite: false, blending: AdditiveBlending }),
	);
	dust.position.z = 2;
	scene.add(dust);
	function applyResolution(ratio: number) {
		renderer.setDrawingBufferSize(viewWidth, viewHeight, ratio);
		const w = context!.drawingBufferWidth,
			h = context!.drawingBufferHeight;
		const native = w === Math.floor(viewWidth * deviceRatio) && h === Math.floor(viewHeight * deviceRatio);
		const limited =
			w < Math.floor(viewWidth * ratio) ||
			h < Math.floor(viewHeight * ratio) ||
			viewWidth * deviceRatio > limitX ||
			viewHeight * deviceRatio > limitY;
		report(w + " × " + h + " · " + (native ? "Native" : limited ? "GPU limited" : "Scaled"));
	}
	function setQuality(next: Quality) {
		mode = next;
		resize();
	}
	function resize() {
		const width = Math.max(1, host.clientWidth),
			height = Math.max(1, host.clientHeight);
		const aspect = width / height;
		// Short screens reserve the gap between the progress light and rails for the count-in.
		const short = height < 510;
		const center = short ? 81 : Math.max(99, height * 0.167);
		const discRadius = short ? 13 : Math.min(height * 0.049, center - 82);
		emblem.position.y = 5 - (10 * center) / height;
		emblem.scale.setScalar((10 * discRadius) / (height * 0.84));
		viewWidth = width;
		viewHeight = height;
		deviceRatio = window.devicePixelRatio || 1;
		const ratio = renderRatio(mode, width, height, deviceRatio, limitX, limitY);
		adaptive.reset(width, height, ratio);
		metal.uniforms.detailLevel!.value = mode === "Performance" ? 0 : mode === "Ultra" ? 2 : 1;
		applyResolution(mode === "Auto" ? adaptive.ratio : ratio);
		camera.left = -aspect * 5;
		camera.right = aspect * 5;
		camera.updateProjectionMatrix();
		backdrop.scale.x = aspect * 10;
		backdrop.material.uniforms.aspect!.value = aspect;
		// Give portrait players a pair of monitors above the lane mouths.
		const portrait = aspect < 0.96;
		const radius = portrait ? aspect * 3.55 : Math.min(3.05 + aspect * 1.48, 1.53 + 2.35 * aspect);
		const size = portrait ? Math.min(0.32, aspect * 0.51) : Math.min(1.01, 0.34 + aspect * 0.4);
		const lift = portrait ? emblem.position.y : -0.09;
		truss.scale.x = aspect * 0.5;
		truss.visible = !portrait;

		for (const { side, tower, sideLight, subwoofer, beams, wing, wall, sets, lamps } of sides) {
			wing.position.set(0, emblem.position.y, 0.38);
			wing.scale.y = Math.max(0.2, emblem.scale.y * 1.54);
			wing.scale.z = 0.58;
			sideLight.visible = aspect >= 2.1;
			sideLight.position.set(side * (aspect * 5 - 0.85), -0.23, -2.28);
			tower.position.set(side * radius, lift, 0);
			tower.scale.setScalar(size);
			subwoofer.visible = !portrait;
			wall.position.set(side * radius, -3.09, -1.98);
			for (const { hub, outer } of sets) {
				hub.position.set(side * radius, portrait ? lift : 0.18, -2.12);
				outer.position.set(side * radius, portrait ? lift : 0.18, -2.62);
			}
			for (const [i, beam] of beams.entries()) {
				const x = side * aspect * (4.48 - 0.85 * i);
				const y = portrait ? 4.45 : 4.29;
				const lamp = lamps[i]!;
				lamp.visible = !portrait;
				lamp.position.set(x, y, -1.72);
				beam.position.set(x, y + 0.21, -1.42);
				beam.scale.setScalar(portrait ? 0.58 : 1);
			}
		}
	}
	const observer = new ResizeObserver(resize);
	observer.observe(host);
	resize();
	let venue = -1;
	function draw(
		timeMs: number,
		beat: number,
		pack: number,
		streak: number,
		level: number,
		motion: boolean,
		flash: boolean,
		performance?: Float32Array,
	) {
		if (deviceRatio !== window.devicePixelRatio) resize();
		else if (mode === "Auto" && adaptive.observe(window.performance.now())) applyResolution(adaptive.ratio);
		const { mint, orchid, kick, power } = metal.uniforms;
		if (venue !== pack) {
			venue = pack;
			const [a, b] = palettes[pack] ?? palettes[0];
			mint!.value.set(a >> 16, (a >> 8) & 255, a & 255).divideScalar(255);
			orchid!.value.set(b >> 16, (b >> 8) & 255, b & 255).divideScalar(255);
			backdrop.material.uniforms.room!.value = rooms[pack] ?? rooms[0];
			dust.material.color.setHex(b);
		}
		const tier = Math.min(5, Math.floor(streak / 4));
		const max = tier === 5;
		const phase = beat - Math.floor(beat);
		const envelope = performance ? 0 : Math.exp(-phase * (pack === 2 ? 10 : 6));
		// The transport supplies absolute envelopes. No frame smoothing or
		// one-shot triggers to drift, retrigger on pause or survive a rewind.
		const bass = performance?.[0] ?? envelope;
		const snare = performance?.[1] ?? 0;
		const hat = performance?.[2] ?? 0;
		const clap = performance?.[3] ?? 0;
		const release = performance?.[4] ?? 0;
		const precise = performance?.[5] ?? 0;
		const raw = max ? (performance?.[6] ?? 1) : 0;
		const reveal = max && !motion ? 1 : raw * raw * (3 - 2 * raw);
		const impact = flash ? Math.min(1, 0.15 * envelope + 0.78 * bass + level * 0.22) : 0.23;
		metal.uniforms.drums!.value.set(flash ? snare : 0, flash ? hat : 0, flash ? clap : 0);
		metal.uniforms.encore!.value.set(flash ? release : 0, flash ? precise : 0, reveal);
		metal.uniforms.chase!.value = motion && flash ? beat * 0.26 : 0.18;
		const t = motion ? timeMs * 0.001 : 0;
		const swing = pack === 1 ? 1.32 : pack === 2 ? 0.55 : 0.84;
		power!.value = tier / 5;
		kick!.value = impact;
		// Short midrange snap and a slower, deeper bass rebound.
		metal.uniforms.excursion!.value.set(
			motion ? 0.04 * envelope * Math.cos(phase * 25) + 0.084 * snare + 0.025 * clap : 0,
			motion ? 0.123 * bass + 0.04 * envelope * Math.cos(phase * 17) : 0,
		);
		crown.visible = tier >= 1;
		crown.rotation.z = t * swing * 0.24 + (motion ? 0.524 * reveal + 0.09 * hat + 0.12 * precise : 0);
		crown.scale.setScalar(1 + 0.22 * reveal + (motion ? 0.06 * bass + 0.096 * release : 0));
		dust.position.y = Math.sin(t * 0.43) * 1.9;
		dust.material.opacity = 0.19 + tier * 0.074;
		dust.geometry.setDrawRange(0, 64 + tier * 58);
		const yaw = 0.31 + pack * 0.08;
		const lean = camera.right < 4.8 ? 0 : pack === 2 ? -0.18 : pack === 1 ? 0.1 : 0.045;
		// Only the pivoting cabinets lean. The support stays level under
		// their projected lower edge, even when the camera aspect changes.
		const offset = 4.04 * Math.sin(lean) * Math.cos(yaw) + 0.13;
		for (const { side, tower, cradle, wall, sets, lamps, beams, wing } of sides) {
			const wide = camera.right >= 4.8;
			// The inner structure turns from the first beat. Four clean
			// groups light the hub, eight lift the outer sculpture into view.
			const travel = motion ? beat : 0;
			const span = wide ? Math.min(1, camera.right * 0.109) : Math.min(0.236, camera.right * 0.079);
			for (let index = 0; index < sets.length; index++) {
				const { hub, outer } = sets[index]!;
				hub.visible = pack === index;
				outer.visible = hub.visible && tier >= 2;
				if (!hub.visible) continue;
				const rotate = pack === 0 ? travel * 0.042 : pack === 1 ? Math.sin(travel * 0.36) * 0.105 : Math.sin(travel * 0.21) * 0.075;
				hub.rotation.z = side * rotate;
				outer.rotation.z = side * (-rotate * 1.35 + (pack === 1 ? 0.14 : 0.04) * reveal);
				const stroke = motion ? 0.018 * bass + 0.028 * release : 0;
				hub.scale.setScalar(span * (0.91 + 0.025 * tier + stroke));
				outer.scale.setScalar(span * (0.82 + tier * 0.039 + 0.055 * reveal + stroke));
			}
			wall.visible = wide && tier >= 4;
			wall.scale.set(span, 0.63 + 0.37 * reveal, 1);
			wing.visible = tier >= 3;
			wing.scale.x =
				side *
				Math.max(0.001, Math.abs(tower.position.x) - tower.scale.x * (wide ? 1.58 : 1.28)) *
				(0.48 + 0.1 * (tier - 3) + 0.32 * reveal);
			wing.rotation.z = side * (0.1 * (1 - reveal) + (motion ? 0.018 * clap : 0));
			tower.rotation.y = -side * yaw;
			tower.rotation.z = side * lean;
			cradle.visible = wide;
			if (wide) {
				const size = tower.scale.x;
				cradle.scale.setScalar(size);
				cradle.position.set(tower.position.x + side * offset * size, tower.position.y - 4.26 * size, 0);
				if (side === 1) backdrop.material.uniforms.foot!.value.set(cradle.position.x, cradle.position.y - 0.21 * size, size);
			}

			for (let i = 0; i < beams.length; i++) {
				const beam = beams[i]!;
				beam.visible = tier >= i;
				lamps[i]!.rotation.z = side * 0.14 * Math.sin(t * swing + i);
				const pulse = i === 0 ? bass : i === 1 ? snare : i === 2 ? hat : clap;
				const sweepAngle = Math.sin(t * swing + i) * (0.13 + tier * 0.036);
				beam.rotation.z = side * (-0.48 + i * 0.22 + sweepAngle + reveal * (i - 1.5) * 0.19 + (motion ? 0.09 * clap + 0.055 * release : 0));
				beam.material.uniforms.tint!.value.copy(i % 2 ? orchid!.value : mint!.value);
				beam.material.uniforms.brightness!.value =
					0.47 + 0.105 * reveal + (flash ? 0.12 * pulse + 0.065 * precise + 0.052 * release : 0.04);
			}
		}
		crowd.draw(camera.right / 5, beat, tier, motion, flash);
		renderer.render(scene, camera);
	}
	function dispose() {
		observer.disconnect();
		for (const room of rooms) room.dispose();
		const geometry = new Set<BufferGeometry>();
		scene.traverse((node) => {
			if (node instanceof Mesh || node instanceof Points) geometry.add(node.geometry);
		});
		for (const g of geometry) g.dispose();
		for (const { beams } of sides) {
			for (const beam of beams) beam.material.dispose();
		}
		crowd.mesh.material.dispose();
		haze.material.dispose();
		dust.material.dispose();
		backdrop.material.dispose();
		metal.dispose();
		renderer.dispose();
		canvas.remove();
	}
	return { renderer, draw, dispose, setQuality };
}
