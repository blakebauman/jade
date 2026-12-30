import mixerURL from "./mixer.js?url&no-inline";
import { renderSamples } from "./samples.ts";

import type { Transport } from "./sequencer.ts";
import { type Bar, mixSong, renderLoop } from "./wav.ts";

export { names } from "./samples.ts";

export class AudioKit {
	readonly ctx = new AudioContext({ latencyHint: "interactive" });
	private readonly master = this.ctx.createGain();
	private readonly analyser = this.ctx.createAnalyser();
	private readonly wave = new Float32Array(512);
	private readonly command = new Float64Array(4);
	private readonly samples = renderSamples(this.ctx.sampleRate);
	private readonly buffers: AudioBuffer[] = [];
	private readonly active = new Map<AudioBufferSourceNode, number>();
	private readonly ready: Promise<void>;
	private mixer?: AudioWorkletNode;

	constructor() {
		this.analyser.fftSize = this.wave.length;
		this.master.connect(this.analyser).connect(this.ctx.destination);
		this.ready = this.prepare();
	}

	private async prepare() {
		if (!this.ctx.audioWorklet) return;
		try {
			await this.ctx.audioWorklet.addModule(mixerURL);
			if (this.ctx.state === "closed") return;
			this.mixer = new AudioWorkletNode(this.ctx, "pulse-pad-mixer", {
				numberOfInputs: 0,
				outputChannelCount: [1],
				processorOptions: this.samples,
			});
			this.mixer.connect(this.master);
		} catch {
			// Insecure LAN previews and some web views only support native buffer sources.
		}
	}

	async unlock() {
		if (this.ctx.state === "closed") return;
		if (this.ctx.state !== "running") await this.ctx.resume();
		await this.ready;
	}

	setMuted(muted: boolean) {
		this.master.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.003);
	}

	play(sound: number, scheduled?: number, volume = 1) {
		const now = this.ctx.currentTime;
		const when = scheduled ?? now;
		const pcm = this.samples[sound];
		if (!pcm || this.ctx.state === "closed" || !Number.isFinite(when) || !Number.isFinite(volume)) return;
		if (this.mixer) {
			this.command[0] = sound;
			this.command[1] = Math.round(when * this.ctx.sampleRate);
			this.command[2] = volume;
			this.command[3] = Number(scheduled !== undefined);
			this.mixer.port.postMessage(this.command);
			return;
		}

		// Also covers a first touch while the worklet module is still arriving.
		if (!this.buffers[sound]) {
			const buffer = this.ctx.createBuffer(1, pcm.length, this.ctx.sampleRate);
			buffer.getChannelData(0).set(pcm);
			this.buffers[sound] = buffer;
		}
		const source = this.ctx.createBufferSource();
		source.buffer = this.buffers[sound]!;
		const gain = this.ctx.createGain();
		gain.gain.value = volume * 0.8;
		source.connect(gain).connect(this.master);
		this.active.set(source, when);
		source.onended = () => {
			this.active.delete(source);
			source.disconnect();
			gain.disconnect();
		};
		source.start(Math.max(now, when), Math.max(0, now - when));
	}

	exportLoop(transport: Transport) {
		return renderLoop(transport, this.samples, this.ctx.sampleRate);
	}

	mixSong(bars: Bar[]) {
		return mixSong(bars, this.samples, this.ctx.sampleRate);
	}
	playSong({ mix, ends }: ReturnType<typeof mixSong>) {
		const rate = this.ctx.sampleRate;
		const buffer = this.ctx.createBuffer(1, mix.length, rate);
		buffer.getChannelData(0).set(mix);
		const source = this.ctx.createBufferSource();
		source.buffer = buffer;
		source.loop = true;
		source.connect(this.master);
		const start = this.ctx.currentTime + 0.04;
		this.active.set(source, start);
		source.onended = () => {
			source.disconnect();
			this.active.delete(source);
		};
		source.start(start);
		return () => {
			const frame = Math.floor(Math.max(0, this.ctx.currentTime - start) * rate) % mix.length;
			return ends.findIndex((end) => frame < end);
		};
	}
	level() {
		this.analyser.getFloatTimeDomainData(this.wave);
		let energy = 0;
		for (let i = 0; i < this.wave.length; i++) energy += this.wave[i]! ** 2;
		return Math.min(1, 3 * Math.sqrt(energy / this.wave.length));
	}

	// Only replace attacks in the future. Leave live taps and ringing tails alone.
	cancelFrom(when: number) {
		this.mixer?.port.postMessage(Math.round(when * this.ctx.sampleRate));
		for (const [source, start] of this.active)
			if (start >= when) {
				source.stop();
				this.active.delete(source);
			}
	}

	stop() {
		this.mixer?.port.postMessage(null);
		for (const source of this.active.keys()) source.stop();
		this.active.clear();
	}

	dispose() {
		this.stop();
		this.mixer?.port.close();
		this.mixer?.disconnect();
		this.master.disconnect();
		this.analyser.disconnect();
		if (this.ctx.state !== "closed") void this.ctx.close();
	}
}
