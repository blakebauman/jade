// Isolated stereo piano notes. See grand/README.md for source and processing.
const assets = import.meta.glob<string>("./grand/*.mp3", { eager: true, query: "?url", import: "default" });
const tuning = { pp: [3.3, 1.4, 1.8, 3.9, 5.8], mf: [2.5, 2.8, 2.9, 3.9, 6.2], ff: [3.3, 4.2, 3.5, 4.4, 6.6] };
export function sampleFor(key: number, velocity: number) {
	const layer = velocity < 0.42 ? "pp" : velocity < 0.84 ? "mf" : "ff";
	const index = Math.min(4, Math.max(0, Math.round(key / 3)));
	const root = index * 3;
	return { id: `./grand/${layer}-${root}.mp3`, rate: 2 ** ((key - root - tuning[layer][index]! / 100) / 12) };
}

interface Sample {
	buffer: AudioBuffer;
	offset: number;
}
function attack(buffer: AudioBuffer) {
	// MP3 decoders may leave different amounts of leading padding.
	const data = buffer.getChannelData(0);
	const limit = Math.min(data.length, Math.floor(buffer.sampleRate * 0.09));
	for (let i = 0; i < limit; i++) {
		if (Math.abs(data[i]!) > 0.055) return Math.max(0, i / buffer.sampleRate - 0.003);
	}
	return 0;
}
export class Grand {
	private samples = new Map<string, Sample>();
	private loading?: Promise<boolean>;
	private controller = new AbortController();
	load(ctx: AudioContext) {
		if (this.loading) return this.loading;
		this.loading = Promise.all(
			Object.entries(assets).map(async ([id, url]) => {
				if (this.samples.has(id)) return;
				const response = await fetch(url, { signal: this.controller.signal });
				if (!response.ok) throw Error("Piano key unavailable");
				const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
				if (!this.controller.signal.aborted) this.samples.set(id, { buffer, offset: attack(buffer) });
			}),
		)
			.then(() => this.samples.size === 15)
			.catch(() => {
				this.loading = undefined;
				return false;
			});
		return this.loading;
	}
	play(ctx: AudioContext, out: GainNode, key: number, velocity: number) {
		// A missing layer must not change the instrument from key to key.
		if (this.samples.size !== 15 || key < 0 || key > 12) return;
		const { id, rate } = sampleFor(key, velocity);
		const sample = this.samples.get(id);
		if (!sample) return;
		const source = ctx.createBufferSource();
		source.buffer = sample.buffer;
		source.playbackRate.value = rate;
		source.connect(out);
		source.start(ctx.currentTime, sample.offset);
		return source;
	}
	close() {
		this.controller.abort();
		this.samples.clear();
	}
}
