import * as T from "three";
import blastUrl from "./assets/blast.mp3?url";
import type { Cue } from "./game";

export class Effects {
	audio?: AudioContext;
	sample?: AudioBuffer;
	muted = false;
	shake = 0;
	sparks = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 500);
	dummy = new T.Object3D();
	particles: { x: number; y: number; vx: number; vy: number; t: number; life: number; color: T.Color }[] = [];
	flares: T.Sprite[] = [];
	texture: T.CanvasTexture;
	seed = 17;
	random() {
		this.seed = (this.seed * 16807) % 2147483647;
		return this.seed / 2147483647;
	}
	constructor(public scene: T.Scene) {
		this.sparks.frustumCulled = false;
		scene.add(this.sparks);
		const c = document.createElement("canvas");
		c.width = c.height = 128;
		const g = c.getContext("2d")!,
			gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
		gradient.addColorStop(0, "#fff");
		gradient.addColorStop(0.17, "#fff8");
		gradient.addColorStop(1, "#fff0");
		g.fillStyle = gradient;
		g.fillRect(0, 0, 128, 128);
		this.texture = new T.CanvasTexture(c);
	}
	unlock() {
		if (this.audio) {
			if (this.audio.state === "suspended") void this.audio.resume();
			return;
		}
		const ctx = new AudioContext();
		this.audio = ctx;
		fetch(blastUrl)
			.then((r) => r.arrayBuffer())
			.then((b) => ctx.decodeAudioData(b))
			.then((b) => {
				this.sample = b;
			})
			.catch(() => {
				/* Synthesized impact remains available offline. */
			});
	}
	sound(c: Cue) {
		const ctx = this.audio;
		if (!ctx || this.muted) return;
		const t = ctx.currentTime,
			g = ctx.createGain();
		g.connect(ctx.destination);
		if (c === "blast" && this.sample) {
			const s = ctx.createBufferSource();
			s.buffer = this.sample;
			s.playbackRate.value = 0.92 + this.random() * 0.15;
			g.gain.value = 0.45;
			const level = ctx.createGain();
			level.gain.value = 0.52;
			s.connect(level);
			level.connect(ctx.destination);
			s.start();
		}
		const o = ctx.createOscillator();
		const [a, b, d] = (
			{
				bass: [155, 32, 0.23],
				push: [355, 880, 0.18],
				pull: [860, 250, 0.18],
				blast: [120, 26, 0.38],
				swipe: [520, 60, 0.145],
				hit: [220, 54, 0.09],
				launch: [140, 960, 0.22],
				add: [390, 680, 0.1],
				click: [720, 390, 0.045],
			} as const
		)[c];
		o.frequency.setValueAtTime(a, t);
		o.frequency.exponentialRampToValueAtTime(b, t + d);
		g.gain.setValueAtTime(c === "blast" ? 0.42 : 0.06, t);
		g.gain.exponentialRampToValueAtTime(0.001, t + d);
		o.connect(g);
		o.start();
		o.stop(t + d);
	}
	private lastPulse = new Map<Cue, number>();
	emit = (c: Cue, { x, y }: { x: number; y: number }) => {
		const pulse = c === "bass" || c === "push" || c === "pull";
		if (pulse) {
			if (this.audio && this.audio.currentTime - (this.lastPulse.get(c) ?? -1) > 0.08) {
				this.sound(c);
				this.lastPulse.set(c, this.audio.currentTime);
			}
		} else this.sound(c);
		const swipe = c === "swipe",
			reduced = swipe && matchMedia("(prefers-reduced-motion: reduce)").matches;
		const blast = c === "blast",
			fire = blast || c === "hit";
		if (blast && !matchMedia("(prefers-reduced-motion: reduce)").matches) this.shake = 0.21;
		for (let i = 0; i < (swipe ? (reduced ? 4 : 18) : blast ? 82 : pulse ? 20 : 10); i++) {
			const r = swipe ? (i * Math.PI) / 9 : pulse ? (i * Math.PI) / 10 : this.random() * 6.28,
				v = swipe ? (reduced ? 1 : i % 2 ? 6 : 10) : pulse ? 10 : (0.18 + this.random()) * (blast ? 13 : 4);
			this.particles.push({
				x,
				y,
				vx: v * Math.cos(r),
				vy: v * Math.sin(r) + (pulse ? 1 : 3),
				t: 0,
				life: pulse ? 0.4 : (0.35 + this.random()) * (blast ? 0.7 : 0.29),
				color: new T.Color(
					swipe
						? i % 2
							? 0xffffff
							: 0xc0ff38
						: c === "push"
							? 0x96ff2a
							: c === "pull"
								? 0xd487ff
								: fire
									? i % 2
										? 0xff6515
										: 0xffed92
									: 0x5ffaff,
				),
			});
		}
		if (blast) {
			const sprite = new T.Sprite(
				new T.SpriteMaterial({ map: this.texture, blending: T.AdditiveBlending, depthWrite: false, color: 0xffac48 }),
			);
			sprite.position.set(x, y, 2);
			sprite.scale.setScalar(9);
			this.scene.add(sprite);
			this.flares.push(sprite);
			for (let i = 0; i < 9; i++) {
				const a = i * 2.4;
				const puff = new T.Sprite(new T.SpriteMaterial({ map: this.texture, depthWrite: false, color: 0xff7016 }));
				puff.position.set(x, y, 1.6);
				puff.scale.setScalar(1.2);
				puff.userData.drift = new T.Vector2(Math.cos(a) * 4, 3 + Math.sin(a) * 3);
				this.scene.add(puff);
				this.flares.push(puff);
			}
		}
	};
	update(dt: number) {
		this.shake = Math.max(0, this.shake - dt);
		this.flares = this.flares.filter((f) => {
			const drift = f.userData.drift;
			if (drift) {
				f.position.x += dt * drift.x;
				f.position.y += dt * drift.y;
				f.scale.addScalar(3 * dt);
				f.material.color.lerp(new T.Color(0x263347), Math.min(1, dt * 5));
			}
			f.material.opacity -= dt * (drift ? 1.23 : 2.4);
			if (f.material.opacity > 0) return true;
			this.scene.remove(f);
			f.material.dispose();
			return false;
		});
		this.particles = this.particles
			.filter((p) => {
				p.t += dt;
				return p.t < p.life;
			})
			.slice(-500);
		this.sparks.count = this.particles.length;
		this.particles.forEach((p, i) => {
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.vy -= 18 * dt;
			if (p.y < 0) {
				p.y = 0;
				p.vy = Math.abs(p.vy) * 0.45;
			}
			const d = this.dummy,
				s = 1 - p.t / p.life;
			d.position.set(p.x, p.y, 2.2);
			d.rotation.z = Math.atan2(p.vy, p.vx);
			d.scale.set(s * (0.08 + Math.abs(p.vx) * 0.028), s * 0.065, 0.05);
			d.updateMatrix();
			this.sparks.setMatrixAt(i, d.matrix);
			this.sparks.setColorAt(i, p.color);
		});
		this.sparks.instanceMatrix.needsUpdate = true;
		if (this.sparks.instanceColor) this.sparks.instanceColor.needsUpdate = true;
	}
}
