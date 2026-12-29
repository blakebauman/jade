import * as T from "three";
import { type Ride, random, step } from "./ride.ts";
import { across, groundAt } from "./surface.ts";

// A small radial opacity mask for the fine material suspended behind the wheel.
function haze() {
	const pixels = new Uint8Array(32 * 32 * 4);
	for (let p = 0; p < 1024; p++) {
		const x = ((p % 32) - 15.5) / 16,
			y = (Math.floor(p / 32) - 15.5) / 16;
		pixels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - x * x - y * y) ** 3)], 4 * p);
	}
	const texture = new T.DataTexture(pixels, 32, 32);
	texture.magFilter = T.LinearFilter;
	texture.needsUpdate = true;
	return texture;
}

export function tireSpray(scene: T.Scene, trail: Ride["trail"], colors: number[]) {
	const snow = trail.biome === "Snowline",
		leaves = trail.biome === "Autumn",
		desert = trail.biome === "Sedona";
	const chips = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshLambertMaterial(), 56);
	const mist = new T.InstancedMesh(
		new T.PlaneGeometry(),
		new T.MeshBasicMaterial({
			map: haze(),
			transparent: true,
			depthWrite: false,
			opacity: snow ? 0.27 : desert ? 0.24 : 0.19,
			color: leaves ? 0xe2a065 : colors[1]!,
		}),
		24,
	);
	chips.frustumCulled = mist.frustumCulled = false;
	scene.add(chips, mist);
	const palette = colors.map((c) => new T.Color(c));
	const pose = new T.Object3D();
	const pool = (count: number) =>
		Array.from({ length: count }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0, duration: 0, size: 0, phase: 0 }));
	const grit = pool(chips.count),
		cloud = pool(mist.count);
	let nextChip = 0,
		nextCloud = 0,
		carry = 0,
		rng = random(trail.seed);
	function clear() {
		for (const b of grit) b.life = 0;
		for (const b of cloud) b.life = 0;
		chips.count = mist.count = nextChip = nextCloud = carry = 0;
		chips.visible = mist.visible = false;
		rng = random(trail.seed);
	}
	clear();
	function emit(r: Ride, n: number, force: number, crash = false) {
		const { d, x, offset } = r.rearContact;
		const y = groundAt(trail, d, offset) + 0.09;
		const drift = crash ? r.crashSide * 2 : -across(r.lateral) * 0.55;
		const spread = 1 + r.slip + force * 1.8;
		for (let j = 0; j < n; j++) {
			const b = grit[nextChip++ % grit.length]!;
			const side = (rng() - 0.5) * 2;
			b.phase = rng() * Math.PI * 2;
			b.p.set(x + side * 0.1, y, -d);
			b.v.set(side * spread * 1.66 + drift, (0.42 + rng() * 1.75) * Math.sqrt(spread), 1 + rng() * 2.8);
			b.life = b.duration = (leaves ? 0.65 : snow ? 0.43 : 0.32) * (0.7 + rng() * 0.6);
			b.size = (leaves ? 0.085 : snow ? 0.055 : 0.043) * (0.48 + rng()) * (1 + force * 0.65);
			if (force > 0 ? j % 4 === 0 : nextChip % 3 === 0) {
				const puff = cloud[nextCloud++ % cloud.length]!;
				puff.p.set(x + side * 0.16, y + 0.06, -d);
				puff.v.set(side * spread * 1.3 + drift, (snow ? 1.3 : 0.9) + rng() * 0.8 + force * 0.53, 0.8 + rng());
				puff.life = puff.duration = (desert ? 0.63 : 0.46) + rng() * 0.14;
				puff.size = (snow ? 1.15 : desert ? 1 : 0.78) * (0.75 + rng() * 0.48) * Math.sqrt(spread);
			}
		}
	}
	function tick(r: Ride) {
		for (const b of grit) {
			if (b.life <= 0) continue;
			b.life -= step;
			b.v.y -= step * (leaves ? 6 : snow ? 10 : 16);
			if (leaves) b.v.x += step * 9 * Math.sin(b.phase + 16 * b.life);
			b.p.addScaledVector(b.v, step);
		}
		for (const b of cloud) {
			if (b.life <= 0) continue;
			b.life -= step;
			b.p.addScaledVector(b.v, step);
		}
		if (r.air || r.ramp || r.speed < 8 || r.recovery > 0) return;
		carry += step * r.speed * ((snow ? 2.6 : 1.55) + r.slip * 4 + (r.keys.has("brake") ? 3 : 0) + (r.loose ? 0.65 : 0));
		if (carry >= 1) {
			emit(r, Math.floor(carry), 0);
			carry %= 1;
		}
	}
	function draw(camera: T.Camera) {
		chips.count = mist.count = 0;
		for (const b of grit) {
			if (b.life <= 0) continue;
			const size = b.size * Math.min(1, b.life * 7);
			pose.position.copy(b.p);
			pose.rotation.set(b.phase + b.life * 11, b.life * 17, b.phase);
			pose.scale.set(size, size * (leaves ? 0.09 : 0.72), size * (leaves ? 1.7 : 1.26));
			pose.updateMatrix();
			chips.setColorAt(chips.count, palette[Math.floor(b.phase * 3) % palette.length]!);
			chips.setMatrixAt(chips.count++, pose.matrix);
		}
		pose.quaternion.copy(camera.quaternion);
		for (const b of cloud) {
			if (b.life <= 0) continue;
			const age = 1 - b.life / b.duration;
			const size = b.size * (0.32 + age * 1.45) * Math.min(1, (1 - age) * 3);
			pose.position.copy(b.p);
			pose.scale.set(size * 1.35, size, 1);
			pose.updateMatrix();
			mist.setMatrixAt(mist.count++, pose.matrix);
		}
		chips.visible = chips.count > 0;
		mist.visible = mist.count > 0;
		if (chips.instanceColor) chips.instanceColor.needsUpdate = true;
		chips.instanceMatrix.needsUpdate = mist.instanceMatrix.needsUpdate = true;
	}
	return {
		clear,
		tick,
		draw,
		burst: (r: Ride, crash: boolean) => emit(r, crash ? 44 : Math.round(10 + r.impact * 20), crash ? 1.35 : r.impact, crash),
		get count() {
			return chips.count + mist.count;
		},
	};
}
