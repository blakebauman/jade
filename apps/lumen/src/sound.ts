import { CUES, type Cue, HEARD, type Heard, LOOPS, type Loop, type Place } from "./cues.ts";
import type { CityEvent } from "./sim/city.ts";
import { N } from "./sim/data.ts";

const FILES = import.meta.glob<string>("./assets/audio/*.mp3", { query: "?url", import: "default", eager: true });

export type { Cue } from "./cues.ts";
export type Volumes = { all: number; effects: number; city: number; music: number };

/** The game's sound: one-shots for what happens, loops for the city, and music under it all. */
export class Sound {
	private ctx: AudioContext | null = null;
	private out: Record<"all" | "effects" | "city" | "music", GainNode> | null = null;
	private clips = new Map<string, AudioBuffer>();
	private loops = new Map<Loop, GainNode>();
	private last = new Map<Cue, number>();
	private volumes: Volumes = { all: 0.8, effects: 0.9, city: 0.7, music: 0.5 };
	private muted = false;
	private quiet = false;
	private gone = false;
	private timers = new Set<ReturnType<typeof setTimeout>>();
	/** Cues played, newest last: what tests read, since they can't hear. */
	readonly heard: Cue[] = [];
	private hooks = new Set<(h: Heard) => void>();
	/** Works out how a place in the city sounds from where the camera is. The game sets it. */
	ear: (at: Place) => { pan: number; loud: number } = () => ({ pan: 0, loud: 1 });
	/** Whether phones may buzz along. */
	buzz = true;

	/** Hears about every sound as it's played, muted or not: for captions, lights, tests or a host's own effects. */
	on(hook: (h: Heard) => void) {
		this.hooks.add(hook);
		return () => {
			this.hooks.delete(hook);
		};
	}

	/** Call from a tap or a key: browsers only let sound start from one. */
	unlock() {
		if (this.gone) return;
		if (this.ctx) {
			if (this.ctx.state !== "running" && !this.quiet) void this.ctx.resume();
			return;
		}
		const ctx = new AudioContext();
		this.ctx = ctx;
		const all = ctx.createGain();
		// Many buildings going up at once shouldn't clip.
		const soft = ctx.createDynamicsCompressor();
		all.connect(soft).connect(ctx.destination);
		const group = () => {
			const g = ctx.createGain();
			g.connect(all);
			return g;
		};
		this.out = { all, effects: group(), city: group(), music: group() };
		this.level();
		for (const [path, url] of Object.entries(FILES)) void this.fetch(path.split("/").pop()!.replace(".mp3", ""), url);
	}

	private async fetch(name: string, url: string) {
		try {
			const data = await (await fetch(url)).arrayBuffer();
			if (this.gone || !this.ctx) return;
			this.clips.set(name, await this.ctx.decodeAudioData(data));
			if ((LOOPS as readonly string[]).includes(name)) this.start(name as Loop);
		} catch {
			// One sound missing never stops the game.
		}
	}

	/** Runs a loop as overlapping passes, each fading into the next, so its seam is never heard. */
	private start(name: Loop) {
		const [ctx, out, clip] = [this.ctx, this.out, this.clips.get(name)];
		if (!ctx || !out || !clip || this.gone) return;
		const g = ctx.createGain();
		g.gain.value = name === "music" ? 1 : 0;
		g.connect(name === "music" ? out.music : out.city);
		this.loops.set(name, g);
		const over = Math.min(2.5, clip.duration / 4);
		const pass = (at: number) => {
			if (this.gone) return;
			const s = ctx.createBufferSource();
			s.buffer = clip;
			const f = ctx.createGain();
			f.gain.setValueAtTime(0, at);
			f.gain.linearRampToValueAtTime(1, at + over);
			f.gain.setValueAtTime(1, at + clip.duration - over);
			f.gain.linearRampToValueAtTime(0, at + clip.duration);
			s.connect(f).connect(g);
			s.start(at);
			s.stop(at + clip.duration);
			const next = at + clip.duration - over;
			const wait = () => {
				// The audio clock stops while paused, so look again rather than trust one long timer.
				const left = next - ctx.currentTime;
				const t = setTimeout(
					() => {
						this.timers.delete(t);
						if (next - ctx.currentTime < 1) pass(next);
						else wait();
					},
					Math.max(100, Math.min(4000, (left - 0.6) * 1000)),
				);
				this.timers.add(t);
			};
			wait();
		};
		pass(ctx.currentTime + 0.05);
	}

	play(cue: Cue, o: { rate?: number; loud?: number; at?: Place } = {}) {
		const mix: (typeof CUES)[Cue] & { buzz?: readonly number[]; placed?: boolean } = CUES[cue];
		const { pan, loud: near } = mix.placed && o.at ? this.ear(o.at) : { pan: 0, loud: 1 };
		const strength = (o.loud ?? 1) * near;
		this.heard.push(cue);
		if (this.heard.length > 60) this.heard.shift();
		for (const f of this.hooks) f({ cue, at: o.at, loud: strength, pan });
		// Only what the player did, or can't miss, is worth a buzz: `loud` under a half is a sound in the background.
		if (mix.buzz && this.buzz && !this.quiet && strength > 0.5 && this.ctx && matchMedia("(pointer: coarse)").matches)
			navigator.vibrate?.([...mix.buzz]);
		const [ctx, out, clip] = [this.ctx, this.out, this.clips.get(cue)];
		if (!ctx || !out || !clip || this.muted || ctx.state !== "running") return;
		if (ctx.currentTime - (this.last.get(cue) ?? -9) < mix.gap) return;
		this.last.set(cue, ctx.currentTime);
		const s = ctx.createBufferSource();
		s.buffer = clip;
		s.playbackRate.value = (o.rate ?? 1) * (0.96 + Math.random() * 0.08);
		const g = ctx.createGain();
		g.gain.value = mix.loud * strength;
		const side = ctx.createStereoPanner();
		side.pan.value = pan;
		s.connect(g).connect(side).connect(out.effects);
		s.start();
	}

	events(list: CityEvent[]) {
		for (const e of list) {
			const cue = HEARD[e.t];
			if (cue) this.play(cue, "i" in e ? { at: { x: (e.i % N) - N / 2 + 0.5, z: Math.floor(e.i / N) - N / 2 + 0.5 } } : {});
		}
	}

	/** Leans the ambience toward what the city is like now. */
	mood(o: { night: number; people: number; storm: boolean; fire: boolean; near: number }) {
		const ctx = this.ctx;
		if (!ctx) return;
		const busy = 0.45 + Math.min(0.55, o.people / 6000);
		const want: Record<Exclude<Loop, "music">, number> = {
			day: (1 - o.night) * busy * 0.8,
			night: o.night * busy,
			// Down in the streets you hear people. From high up, only the wind.
			street: o.near * o.near * Math.min(1, o.people / 400) * (o.storm ? 0.3 : 1) * 0.75,
			high: (1 - o.near) ** 2 * 0.5,
			storm: o.storm ? 0.9 : 0,
			fire: o.fire ? 0.5 : 0,
		};
		for (const [k, v] of Object.entries(want)) this.loops.get(k as Loop)?.gain.setTargetAtTime(v, ctx.currentTime, 0.8);
	}

	private level() {
		if (!this.out || !this.ctx) return;
		const v = this.volumes;
		for (const [k, n] of Object.entries({ all: this.muted ? 0 : v.all, effects: v.effects, city: v.city, music: v.music * 0.55 }))
			this.out[k as keyof Volumes].gain.setTargetAtTime(n, this.ctx.currentTime, 0.03);
	}
	setMuted(m: boolean) {
		this.muted = m;
		this.level();
	}
	setVolumes(v: Volumes) {
		this.volumes = v;
		this.level();
	}
	/** Silence while the page is hidden or the game is put away. */
	hush(on: boolean) {
		this.quiet = on;
		if (!this.ctx) return;
		if (on) void this.ctx.suspend();
		else void this.ctx.resume();
	}
	get state() {
		return { running: this.ctx?.state ?? "off", loaded: this.clips.size, loops: this.loops.size, level: this.out?.all.gain.value ?? 0 };
	}
	dispose() {
		this.gone = true;
		for (const t of this.timers) clearTimeout(t);
		void this.ctx?.close();
	}
}
