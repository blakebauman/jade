import type { CityEvent } from "./sim/city.ts";

const FILES = import.meta.glob<string>("./assets/audio/*.mp3", { query: "?url", import: "default", eager: true });
const LOOPS = ["day", "night", "storm", "fire", "music"] as const;
type Loop = (typeof LOOPS)[number];
export type Cue =
	| "road"
	| "zone"
	| "build"
	| "grow"
	| "clear"
	| "error"
	| "click"
	| "undo"
	| "unlock"
	| "alarm"
	| "drone"
	| "saved"
	| "thunder"
	| "powerdown"
	| "powerup"
	| "over";
export type Volumes = { all: number; effects: number; city: number; music: number };

/** How loud each one sits, and the shortest gap between two of them. */
const MIX: Record<Cue, [number, number]> = {
	road: [0.5, 0.06],
	zone: [0.45, 0.05],
	build: [0.6, 0.12],
	grow: [0.22, 0.5],
	clear: [0.5, 0.15],
	error: [0.5, 0.2],
	click: [0.3, 0.03],
	undo: [0.5, 0.05],
	unlock: [0.85, 1],
	alarm: [0.5, 1.5],
	drone: [0.4, 0.8],
	saved: [0.45, 0.4],
	thunder: [0.7, 0.4],
	powerdown: [0.6, 2],
	powerup: [0.55, 2],
	over: [0.8, 2],
};
/** What the city's own events sound like. */
const HEARD: Partial<Record<CityEvent["t"], Cue>> = {
	grow: "grow",
	burnt: "clear",
	fire: "alarm",
	saved: "saved",
	strike: "thunder",
	stormwarn: "alarm",
	storm: "thunder",
	powercut: "powerdown",
	powerback: "powerup",
	debt: "alarm",
	rank: "unlock",
	over: "over",
};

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

	play(cue: Cue, o: { rate?: number; loud?: number } = {}) {
		this.heard.push(cue);
		if (this.heard.length > 60) this.heard.shift();
		const [ctx, out, clip] = [this.ctx, this.out, this.clips.get(cue)];
		if (!ctx || !out || !clip || this.muted || ctx.state !== "running") return;
		const [loud, gap] = MIX[cue];
		if (ctx.currentTime - (this.last.get(cue) ?? -9) < gap) return;
		this.last.set(cue, ctx.currentTime);
		const s = ctx.createBufferSource();
		s.buffer = clip;
		s.playbackRate.value = (o.rate ?? 1) * (0.96 + Math.random() * 0.08);
		const g = ctx.createGain();
		g.gain.value = loud * (o.loud ?? 1);
		s.connect(g).connect(out.effects);
		s.start();
	}

	events(list: CityEvent[]) {
		for (const e of list) {
			const cue = HEARD[e.t];
			if (cue) this.play(cue);
		}
	}

	/** Leans the ambience toward what the city is like now. */
	mood(o: { night: number; people: number; storm: boolean; fire: boolean }) {
		const ctx = this.ctx;
		if (!ctx) return;
		const busy = 0.45 + Math.min(0.55, o.people / 6000);
		const want: Record<Exclude<Loop, "music">, number> = {
			day: (1 - o.night) * busy * 0.8,
			night: o.night * busy,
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
