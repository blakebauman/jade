import type { Note } from "./engine.ts";
import type { compile } from "./music.ts";

// One reusable set of envelopes per session. The first four channels follow
// pad order. The remaining channels drive release, precision and Max.
const decay = [142, 85, 48, 100] as const;
const channel = [0, 1, 2, 3, 0, 0, 3, 1, 2, 1, 2, 3] as const;
export class PerformanceLights {
	private readonly values = new Float32Array(7);
	readonly releases = new Float64Array(4).fill(-Infinity);
	private accent = -Infinity;
	private maxAt = -Infinity;
	private cursor = 0;
	reset() {
		this.releases.fill(-Infinity);
		this.accent = -Infinity;
		this.maxAt = -Infinity;
		this.cursor = 0;
	}
	commit(time: number, note: Note, milestone: boolean, clean: number) {
		if (note.length) for (let k = 0; k < 4; k++) if (note.mask & (1 << k)) this.releases[k] = time;
		if (milestone) this.accent = time;
		if (clean === 20) this.maxAt = time;
	}
	read(t: number, chart: ReturnType<typeof compile>, lit: Float64Array, clean: number) {
		const out = this.values;
		out[4] = 0;
		for (let k = 0; k < 4; k++) {
			const age = t - lit[k]!;
			out[k] = age >= 0 ? Math.exp(-age / decay[k]!) : 0;
			const tail = t - this.releases[k]!;
			if (tail >= 0 && tail < 550) out[4] = Math.max(out[4]!, Math.exp(-tail / 160));
		}
		// Only events that have sounded may move a driver. Rebuild the short
		// decay window from absolute event times on seek, never from frame deltas.
		const events = chart.events;
		while (this.cursor < events.length && events[this.cursor]!.at < t - 800) this.cursor++;
		for (let i = this.cursor; i < events.length; i++) {
			const e = events[i]!;
			if (e.at > t) break;
			const k = channel[e.sound < 36 ? e.sound % 12 : e.sound] ?? 3;
			const gain = e.demo ? 1 : Math.min(0.8, e.gain * 1.35);
			out[k] = Math.max(out[k]!, gain * Math.exp((e.at - t) / decay[k]!));
		}
		out[5] = Math.exp(-Math.max(0, t - this.accent) / 275);
		out[6] = clean < 20 ? 0 : Math.min(1, Math.max(0, t - this.maxAt) / chart.beat);
		return out;
	}
}
