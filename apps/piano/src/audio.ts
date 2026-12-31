import { Grand } from "./grand.ts";
// Slightly stretched partials and paired strings. Upper partials decay first.
export class Instrument {
	private ctx?: AudioContext;
	private voices = new Map<number, { gain: GainNode; sources: AudioScheduledSourceNode[] }>();
	private grand = new Grand();
	async prepareGrand() {
		this.unlock();
		return this.ctx ? this.grand.load(this.ctx) : false;
	}
	unlock() {
		if (!window.AudioContext) return;
		this.ctx ??= new AudioContext({ latencyHint: "interactive" });
		if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
	}
	click(accent: boolean) {
		const ctx = this.ctx;
		if (!ctx) return;
		const wave = ctx.createOscillator(),
			gain = ctx.createGain();
		wave.frequency.value = accent ? 1480 : 1050;
		gain.gain.setValueAtTime(0.07, ctx.currentTime);
		gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.045);
		wave.connect(gain).connect(ctx.destination);
		wave.start();
		wave.stop(ctx.currentTime + 0.05);
	}
	strike(i: number, velocity = 0.8, duration?: number, grand = false) {
		this.unlock();
		const ctx = this.ctx;
		if (!ctx) return;
		this.release(i);
		const t = ctx.currentTime;
		const out = ctx.createGain();
		out.gain.value = velocity * 0.16;
		if (duration !== undefined) out.gain.setTargetAtTime(0, t + duration, 0.09);
		out.connect(ctx.destination);
		const sources: AudioScheduledSourceNode[] = [];
		this.voices.set(i, { gain: out, sources });
		const sample = grand ? this.grand.play(ctx, out, i, velocity) : undefined;
		if (sample) {
			out.gain.value = 0.49 * velocity ** 1.24;
			sources.push(sample);
			return;
		}
		const hz = 440 * 2 ** ((i - 9) / 12);
		[1, 0.55, 0.24, 0.13, 0.08, 0.04, 0.025, 0.015, 0.012, 0.01].forEach((amp, j) => {
			const wave = ctx.createOscillator(),
				env = ctx.createGain();
			const n = j === 0 ? 1 : j;
			wave.frequency.value = hz * n * (j === 0 ? 0.9986 : Math.sqrt(1 + 0.00018 * (n * n - 1)));
			env.gain.setValueAtTime(0, t).linearRampToValueAtTime(amp * (n > 2 ? velocity : 1), t + 0.004);
			env.gain.setTargetAtTime(0, t + 0.005, n === 1 ? 0.92 : 0.65 / n);
			sources.push(wave);
			wave.connect(env).connect(out);
			wave.start(t);
			wave.stop(t + (n === 1 ? 5 : 3.5));
		});
	}
	release(i: number) {
		const g = this.voices.get(i);
		if (g && this.ctx) {
			const now = this.ctx.currentTime;
			g.gain.gain.cancelScheduledValues(now);
			g.gain.gain.setTargetAtTime(0, now + 0.025, 0.065);
			for (const source of g.sources) source.stop(now + 0.4);
		}
		this.voices.delete(i);
	}
	silence() {
		for (const key of this.voices.keys()) this.release(key);
	}
	close() {
		this.silence();
		this.grand.close();
		this.grand = new Grand();
		void this.ctx?.close();
		this.ctx = undefined;
	}
}
