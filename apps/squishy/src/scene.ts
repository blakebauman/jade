import { FINISH, glossy } from "@jade/gloss";
import * as T from "three";
import { makeBath } from "./bath";
import { makeEyes } from "./eyes";
import { createGel } from "./gel";
import type { BallPosition } from "./pet";
import { makePlatform, platformLevel, platformSlope } from "./platform";
import { makeProps } from "./props";

import { createWardrobe, type Look } from "./wardrobe";

interface Batch extends Look {
	petting: boolean;
	step: number;
	progress: number;
	colour: string;
	glitter: number;
	topping: number;
	held: boolean;
	presses: number;
	x: number;
	y: number;
	dx: number;
	dy: number;
	spin: number;
}

export function createScene(canvas: HTMLCanvasElement, signal: AbortSignal, inspect: boolean) {
	const gel = createGel();
	const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
	const scene = new T.Scene();
	const ortho = new T.OrthographicCamera(-300, 300, 300, -300, 1, 1800);
	ortho.position.z = 900;
	scene.add(new T.AmbientLight(0xfffaff, 0.24), new T.HemisphereLight(0xfffaff, 0x9759dc, 0.76));
	for (const [x, y, z, c] of [
		[-4, 6, 4, 0xfff7fa],
		[4, 2, -1, 0xaafaff],
		[-2, -4, 0, 0xff9cee],
	] as const) {
		const light = new T.DirectionalLight(c, z > 0 ? 2.15 : z < 0 ? 1.7 : 0.65);
		light.position.set(x, y, z);
		scene.add(light);
	}
	const bath = makeBath(scene, signal);
	const props = makeProps(scene, signal);
	const platform = makePlatform(scene, signal);
	const character = new T.Group();
	scene.add(character);
	// Recipes retain the exact orthographic framing of the glass bowl. Free play
	// uses perspective so a turn reveals the sides of the accessories.
	const perspective = new T.PerspectiveCamera(T.MathUtils.radToDeg(2 * Math.atan(300 / 1450)), 1, 10, 3000);
	perspective.position.z = 1450;
	let gazeX = 0,
		gazeY = 0;
	canvas.parentElement!.addEventListener(
		"pointermove",
		(e) => {
			if (e.pointerType !== "mouse" || e.buttons) return;
			const rect = canvas.getBoundingClientRect();
			gazeX = (e.clientX - rect.left) / rect.width - 0.5;
			gazeY = (e.clientY - rect.top) / rect.height - 0.5;
		},
		{ signal },
	);
	canvas.parentElement!.addEventListener(
		"pointerleave",
		() => {
			gazeX = gazeY = 0;
		},
		{ signal },
	);
	const eyes = makeEyes(character, signal);
	const pose = createWardrobe(character, signal);
	const vertex = new T.Vector3();
	const geo = new T.SphereGeometry(1, 96, 64);
	const pos = geo.attributes.position as T.BufferAttribute;
	const base = pos.clone();
	const slime = new T.Mesh(geo, gel);
	// Draw the jelly before the transparent bath foam. Opaque eyes and
	// accessories have already written depth, so the tint stays behind them.
	slime.renderOrder = -1;
	slime.frustumCulled = false;
	character.add(slime);
	// Cast once on contact against the last rendered mesh. UVs identify
	// the same piece of skin throughout a stretch, even on a turning pet.
	const ray = new T.Raycaster();
	const cursor = new T.Vector2();
	function pick(x: number, y: number) {
		geo.computeBoundingSphere();
		ray.setFromCamera(cursor.set(2 * x - 1, 1 - 2 * y), perspective);
		const uv = ray.intersectObject(slime, false)[0]?.uv;
		if (!uv) return;
		return { x: -Math.cos(uv.x * Math.PI * 2) * Math.sin(uv.y * Math.PI), y: -Math.cos(uv.y * Math.PI) };
	}
	function charmShape(heart: boolean) {
		const s = new T.Shape();
		for (let i = 0; i <= (heart ? 40 : 10); i++) {
			const t = (i * Math.PI * 2) / (heart ? 40 : 10),
				r = i % 2 ? 0.48 : 1;
			const x = heart ? Math.sin(t) ** 3 : r * Math.sin(t),
				y = heart ? (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 : r * Math.cos(t);
			if (i === 0) s.moveTo(x, y);
			else s.lineTo(x, y);
		}
		return new T.ExtrudeGeometry(s, { depth: 0.21, bevelThickness: 0.16, bevelSize: 0.1, bevelSegments: 3 });
	}
	function instances(g: T.BufferGeometry, n: number) {
		const mesh = new T.InstancedMesh(g, glossy(new T.MeshPhongMaterial({ shininess: 24, specular: 0x999999 }), FINISH.wet), n);
		mesh.frustumCulled = false;
		character.add(mesh);
		return mesh;
	}
	const hearts = instances(charmShape(true), 6);
	const still = matchMedia("(prefers-reduced-motion: reduce)");
	for (let i = 0; i < hearts.count; i++) hearts.setColorAt(i, new T.Color(i % 3 === 0 ? 0xff9fdf : 0xff247f));
	const flakes = instances(new T.OctahedronGeometry(), 360);
	const toppings = [instances(charmShape(false), 21), instances(charmShape(true), 21), instances(new T.SphereGeometry(1, 16, 12), 21)];
	const temp = new T.Object3D(),
		tint = new T.Color();
	let presses = 0,
		rippleAge = 1,
		wasPressed = false,
		impact = 0,
		tilt = 0,
		lift = 0,
		pulse = 0;
	let pullX = 0,
		pullY = 0,
		vx = 0,
		vy = 0,
		squeeze = 0,
		v = 0,
		smoothed = 0;
	function render(s: Batch, dt: number, time: number, ball: BallPosition | null, joy: number, affection: number) {
		// A tap can start and end between frames, especially on a touch screen.
		const tapped = s.presses !== presses && !s.held && !wasPressed;
		presses = s.presses;
		const size = Math.min(1050, Math.round(renderer.domElement.clientWidth * devicePixelRatio));
		if (renderer.domElement.width !== size) renderer.setSize(size, size, false);
		const empty = !s.step && !s.progress;
		const opacity = empty ? "0" : "1";
		if (renderer.domElement.style.opacity !== opacity) renderer.domElement.style.opacity = opacity;
		if (empty) {
			smoothed = pullX = pullY = squeeze = v = vx = vy = tilt = lift = pulse = 0;
			wasPressed = false;
			rippleAge = 1;
			return;
		}
		const free = s.step >= 6;
		slime.visible = true;
		const amount = s.step === 0 ? s.progress : 1;
		const pet = s.step === 7;
		const radiusZ = pet ? 145 : 105;
		gel.uniforms.radiusZ!.value = radiusZ;
		const camera = pet ? perspective : ortho;
		// Keep the extended fingers, toes and hat inside the stage during a long pull.
		const dressed = pet && (s.arms || s.hat || s.legs);
		const targetZoom =
			(dressed ? 0.91 : 1) - (pet ? Math.min(0.13, Math.abs(pullY) * 0.125 + (s.arms ? Math.max(squeeze, 0) * 0.085 : 0)) : 0);
		const zoom = T.MathUtils.damp(camera.zoom, targetZoom, 16, dt);
		if (Math.abs(zoom - camera.zoom) > 0.0001) {
			camera.zoom = zoom;
			camera.updateProjectionMatrix();
		}
		const pressure = s.held && free && s.action !== "sleep";
		const clamp = (n: number) => T.MathUtils.clamp(n, -1, 1);
		const rub = pet && s.petting && s.action === "idle";
		const delight = rub || affection > 0;
		const stretch = pressure ? Math.min(1, Math.hypot(s.dx, s.dy) * 4) : 0;
		const beat = s.age * Math.PI * 2;
		const dance = s.action === "dance";
		const nap = s.action === "sleep";
		const snack = s.action === "feed" ? Math.sin(Math.PI * Math.min(1, s.age / 2.4)) * Math.sin(s.age * 16) : 0;
		const hop = ball || joy > 0 ? Math.abs(Math.sin(Math.PI * s.age * 1.5)) * Math.exp(-s.age * 1.35) : 0;
		const wash = s.action === "wash" ? Math.sin(s.age * 14) : 0;
		const sway = dance ? Math.sin(beat) : 0;
		const bounce = dance ? Math.abs(sway) : 0;
		const yaw = ball
			? (ball.x - 0.5) * 1.1
			: pressure
				? 0.49 * clamp(s.dx * 4)
				: dance
					? 0.44 * sway
					: nap
						? -0.12
						: clamp(gazeX * 1.85) * 0.34 + 0.175 * Math.sin(time * 1.54);
		const pitch = ball
			? (ball.y - 0.5) * 0.48
			: pressure
				? 0.22 * clamp(s.dy * 4)
				: nap
					? 0.08
					: gazeY * 0.16 - 0.035 * Math.cos(time * 1.17);
		character.rotation.y = pet ? T.MathUtils.damp(character.rotation.y, yaw, 9, dt) : 0;
		character.rotation.x = pet ? T.MathUtils.damp(character.rotation.x, pitch, 9, dt) : 0;
		// Press & release each excite a wave that travels out from the contact point.
		if (tapped && free && !nap) {
			rippleAge = 0;
			impact = 0.075;
			v = 13;
		} else if (pressure !== wasPressed) {
			rippleAge = 0;
			impact = pressure ? 0.055 : -0.075;
			wasPressed = pressure;
			if (!pressure) v -= 3.6;
		}
		rippleAge += dt;
		const ringing = rippleAge < 0.92 ? impact * Math.exp(-4.5 * rippleAge) : 0;
		// Semi-implicit springs. High damping while held keeps the skin under the finger.
		// Releasing frees the axis springs to overshoot independently before settling.
		for (let left = dt; left > 0; left -= 1 / 120) {
			const h = Math.min(left, 1 / 120);
			const damping = pressure ? 26 : 8;
			const force = rub ? 0.15 : 1;
			vx += ((pressure ? force * clamp(s.dx * 3.4) : 0) - pullX) * 380 * h - vx * damping * h;
			vy += ((pressure ? -force * clamp(s.dy * 3.4) : 0) - pullY) * 340 * h - vy * damping * h;
			v += ((pressure ? force * (1 - stretch) : 0) - squeeze) * 330 * h - v * (pressure ? 24 : 9) * h;
			pullX += vx * h;
			pullY += vy * h;
			squeeze += v * h;
		}
		smoothed = T.MathUtils.damp(smoothed, free ? 1 : 0, 10, dt);
		tilt = T.MathUtils.damp(tilt, 0.25 * sway + 0.1 * wash + 0.055 * snack + 0.036 * vx, 17, dt);
		lift = T.MathUtils.damp(lift, 32 * bounce + 76 * hop - (nap ? 17 : 0), 19, dt);
		pulse = T.MathUtils.damp(
			pulse,
			(dance ? -0.11 * Math.cos(beat * 2) : 0) + 0.19 * hop + 0.052 * snack - (nap ? 0.16 + 0.03 * Math.sin(s.age * 3) : 0),
			18,
			dt,
		);
		const mix = smoothed;
		const drag = Math.hypot(pullX, pullY);
		const scale = pet ? 1 - Math.min(0.23, drag * 0.22 + Math.abs(squeeze) * 0.07) : 1;
		const cx = sway * 30,
			cy = -112 + amount * 20 + mix * 68 + lift;
		const rx = (50 + 104 * Math.sqrt(amount)) * (1 + 0.19 * mix + 0.235 * squeeze - pulse);
		const ry = (17 + 52 * amount) * (1 + 0.88 * mix - 0.44 * squeeze + pulse);
		const bulge = s.step === 6 ? 1 - s.progress : 0;
		const cos = Math.cos(s.spin),
			sin = Math.sin(s.spin);
		const ct = Math.cos(tilt),
			st = Math.sin(tilt);
		const offsetX = pullX * (s.arms && pet ? 63 : 98),
			offsetY = pullY * ((s.hat || s.legs) && pet ? 90 : 128);
		const touchX = pet ? clamp(s.x + (rub ? 3 * s.dx : 0)) : clamp(s.x * 3.3);
		const touchY = pet ? clamp(s.y - (rub ? 4 * s.dy : 0)) : clamp((-s.y - 0.06) * 4.5);

		function deform(x: number, y: number, z: number, out: T.Vector3) {
			const u = x * cos - y * sin,
				w = y * cos + x * sin;
			const radius = (x - touchX) ** 2 + (y - touchY) ** 2;
			const ripple = ringing ? ringing * Math.cos(11 * Math.sqrt(radius) - rippleAge * 27) : 0;
			const wobble =
				1 +
				((pet ? 0.011 : 0.024) + 0.078 * bulge) * Math.sin(5 * u + time * 2) * Math.cos(5 * w - time) +
				(pet ? 0.008 : 0.024) * Math.sin(8 * w + 3 * u + time) +
				ripple;
			const weight = (x * pullX + y * pullY) / (drag + 0.001);
			const dent = squeeze * Math.exp(-(pet ? 10 : 5) * radius);
			const wave = s.held && s.step < 3 ? Math.sin(Math.hypot(x + 0.1, y) * 20 - time * 14) * 0.075 : 0;
			// Let the soft lower half spread under its weight. Keep the outline
			// round at rest and carry the same profile into every accessory anchor.
			const profile = pet ? 1 - 0.14 * y + 0.09 * y * y : 1;
			const lateral = x * rx * profile * wobble * (1 - 0.28 * Math.abs(pullY)) + offsetX * (0.18 + 0.8 * weight) + 1.5 * vx * y;
			const vertical =
				y * ry * (pet ? 1.095 - 0.095 * y * y : 1) * wobble * (1 - 0.33 * Math.abs(pullX)) +
				offsetY * (0.14 + 0.78 * weight) +
				vy * x * 1.45;
			out.set(
				cx + ct * lateral - st * vertical,
				cy + ct * vertical + st * lateral,
				radiusZ * z * (wobble + wave - 0.45 * dent - 0.18 * drag),
			);
		}
		function anchor(x: number, y: number, out: T.Vector3) {
			deform(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y)), out);
		}
		pose(s, pet, anchor, beat, tilt, scale);
		// Measure the deformed silhouette against the tilted platform plane.
		character.updateMatrix();
		const m = character.matrix.elements;
		const planeX = m[1] - platformSlope * m[2],
			planeY = m[5] - platformSlope * m[6],
			planeZ = m[9] - platformSlope * m[10];
		let bottom = Infinity;
		for (let i = 0; i < base.count; i++) {
			deform(base.getX(i), base.getY(i), base.getZ(i), vertex);
			if (pet) bottom = Math.min(bottom, planeX * vertex.x + planeY * vertex.y + planeZ * vertex.z);
			pos.setXYZ(i, vertex.x, vertex.y, vertex.z);
		}
		pos.needsUpdate = true;
		geo.computeVertexNormals();
		gel.uniforms.face!.value = +pet;
		gel.uniforms.hat!.value = pet ? s.hat : 0;
		gel.uniforms.specs!.value = pet ? s.glasses : 0;
		gel.uniforms.skin!.value = s.skin;
		gel.uniforms.clothes!.value = pet ? s.clothes : 0;

		gel.uniforms.mouth!.value = s.action === "feed" ? 0.45 + 0.42 * snack : dance || joy > 0 || s.action === "play" ? 0.72 : 0.0;

		const blink = Math.max(0.09, 1 - squeeze - 0.96 * Math.max(0, Math.cos(time * 1.6)) ** 180);
		gel.uniforms.sleeping!.value = nap ? 1 : blink < 0.23 || joy > 1.1 || delight ? 2 : 0;
		gel.uniforms.blush!.value = delight ? 1 : 0;
		eyes(pet && !nap && !delight && joy <= 1.1 && blink >= 0.23 && s.glasses !== 3, blink, scale, tilt, anchor);
		gel.uniforms.dye!.value.lerp(tint.set(s.colour), 1 - Math.exp(-12 * dt));
		slime.visible = amount > 0;
		for (const [k, mesh] of [flakes, ...toppings].entries()) {
			mesh.visible = k === 0 ? s.glitter !== 0 : s.topping === k;
			if (!mesh.visible) continue;
			for (let i = 0; i < mesh.count; i++) {
				const r = Math.sqrt((i + 0.5) / mesh.count) * 0.92,
					a = i * 2.4 + s.spin;
				const x = r * Math.sin(a),
					y = r * Math.cos(a);
				const faceZone = Math.abs(x) < (s.glasses ? 0.63 : 0.5) && Math.abs(y) < (s.glasses ? 0.39 : 0.27);
				const garmentZone = s.clothes > 0 && (y < -0.24 + 0.2 * x * x || (s.clothes === 1 && Math.abs(x) > 0.39 && y < 0.38));
				if (pet && (faceZone || garmentZone)) {
					temp.scale.setScalar(0);
					temp.updateMatrix();
					mesh.setMatrixAt(i, temp.matrix);
					continue;
				}
				const row = Math.round((Math.acos(y) * 64) / Math.PI),
					column = Math.round((Math.acos(-x / Math.sqrt(1 - y * y)) * 48) / Math.PI);
				temp.position.fromBufferAttribute(pos, row * 97 + column);
				temp.position.z += k ? 3 : 1;
				temp.rotation.set(-y * 0.7, x * 0.7, a);
				temp.scale.setScalar(k ? 10 + (i % 5) : 1.6 + 1.3 * Math.sin(time * 4 + i * 77));
				temp.updateMatrix();
				mesh.setMatrixAt(i, temp.matrix);
				tint.setHSL((i * 0.27) % 1, 0.96, 0.63);
				if (!k && s.glitter !== 3) tint.set(s.glitter === 2 ? 0xffcb45 : 0xfafaff);
				mesh.setColorAt(i, tint);
			}
			mesh.instanceMatrix.needsUpdate = true;
			if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
		}
		// Ground the silhouette at rest while leaving it free to jump and jiggle.
		const floor = platformLevel(!!s.legs);
		const sink = Math.max(0, squeeze) * (s.legs ? 26 : 39);
		character.position.y = pet ? Math.max(floor - bottom + 1, Math.max(0, -pullY) * 45 - sink) : 0;
		platform(pet, gel.uniforms.dye!.value, !!s.legs, cx + pullX * 25, lift, bounce);
		bath(s.action === "wash" ? s.age : null);
		props(perspective, ball, s.action === "feed" ? s.age : null, anchor, character);
		hearts.visible = pet && affection > 0;
		if (hearts.visible) {
			for (let i = 0; i < hearts.count; i++) {
				const side = i % 2 ? 1 : -1;
				const t = T.MathUtils.clamp((1.55 - affection - i * 0.105) / 1.02, 0, 1);
				const f = still.matches ? 0.5 : t;
				temp.position.set(side * (151 + 33 * Math.sin(f * Math.PI + i)), 56 + f * 160, 108);
				temp.rotation.set(-0.15, side * 0.5 * Math.sin(f * Math.PI * 2), side * (0.22 - f * 0.46));
				temp.scale.setScalar((i < 2 ? 20 : 14) * Math.sin(t * Math.PI));
				temp.updateMatrix();
				hearts.setMatrixAt(i, temp.matrix);
			}
			hearts.instanceMatrix.needsUpdate = true;
		}
		renderer.render(scene, camera);
	}

	if (import.meta.env.DEV && inspect)
		Object.assign(window, {
			__THREE_GAME_DIAGNOSTICS__: {
				get renderer() {
					return { ...renderer.info.render, ...renderer.info.memory };
				},
			},
		});

	signal.addEventListener(
		"abort",
		() => {
			for (const mesh of [slime, hearts, flakes, ...toppings]) {
				mesh.geometry.dispose();
				mesh.material.dispose();
			}
			for (const mesh of [hearts, flakes, ...toppings]) mesh.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
		},
		{ once: true },
	);
	return { render, pick };
}
