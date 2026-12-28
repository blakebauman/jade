// Cooldown (s), gain calibrated against each MP3's decoded peak, leading silence to skip (s).
const cues = {
	pour: [0.68, 0.85, 0.03],
	drop: [0.13, 3.2, 0],
	stir: [0.32, 12, 0.03],
	pop: [0.1, 26, 0.025],
	sparkle: [0.19, 1.1, 0],
	squish: [0.16, 1.2, 0.07],
	stretch: [0.43, 2.4, 0.16],
	done: [0.6, 0.46, 0.02],
	tap: [0.05, 1.45, 0.12],
} as const;

type Cue = keyof typeof cues;
const clips = import.meta.glob<string>("./assets/audio/*.mp3", { eager: true, query: "?url", import: "default" });
export function createAudio(signal: AbortSignal) {
	const samples = new Map<Cue, Promise<AudioBuffer | undefined>>();
	const last = new Map<Cue, number>();
	const voices = new Set<AudioBufferSourceNode>();
	let context: AudioContext | undefined;
	let muted = false;
	let generation = 0;
	let dancing = false;
	let loop: AudioBufferSourceNode | undefined;
	let musicClip: Promise<AudioBuffer | undefined> | undefined;
	async function music(on: boolean) {
		dancing = on;
		loop?.stop();
		loop = undefined;
		if (!on || !context || muted || document.hidden || signal.aborted) return;
		const ctx = context;
		musicClip ??= fetch(clips["./assets/audio/dance.mp3"]!, { signal })
			.then((r) => r.arrayBuffer())
			.then((buffer) => ctx.decodeAudioData(buffer))
			.catch(() => undefined);
		const buffer = await musicClip;
		if (!buffer || !dancing || muted || document.hidden || signal.aborted || loop) return;
		const source = ctx.createBufferSource();
		source.buffer = buffer;
		source.loop = true;
		source.loopEnd = Math.min(buffer.duration, 16);
		const gain = ctx.createGain();
		gain.gain.value = 0.32;
		source.connect(gain).connect(ctx.destination);
		source.start();
		loop = source;
	}

	function silence() {
		generation++;
		loop?.stop();
		loop = undefined;
		for (const voice of voices) voice.stop();
		voices.clear();
		last.clear();
	}

	function mute(value: boolean) {
		muted = value;
		if (muted) silence();
		else if (dancing) void music(true);
	}

	function unlock() {
		if (!window.AudioContext) return;
		if (!context) {
			const ctx = new AudioContext();
			context = ctx;
			document.addEventListener(
				"visibilitychange",
				() => {
					if (document.hidden) silence();
					else if (dancing) void music(true);
				},
				{ signal },
			);
			for (const cue of Object.keys(cues) as Cue[]) {
				const sample = fetch(clips[`./assets/audio/${cue}.mp3`]!, { signal })
					.then((response) => response.arrayBuffer())
					.then((data) => ctx.decodeAudioData(data))
					.catch((error) => {
						if (!signal.aborted) console.warn("Could not load sound", cue, error);
						return undefined;
					});
				samples.set(cue, sample);
			}
		}
		if (context.state !== "running") void context.resume();
	}

	function play(name: Cue) {
		const ctx = context;
		if (!ctx || muted || document.hidden) return;
		const start = ctx.currentTime;
		const [interval, volume, offset] = cues[name];
		if (start - (last.get(name) ?? -Infinity) < interval) return;
		last.set(name, start);
		const batch = generation;
		void samples.get(name)?.then((sample) => {
			if (!sample || batch !== generation || ctx.currentTime - start > 0.25) return;
			const source = ctx.createBufferSource();
			source.buffer = sample;
			source.playbackRate.value = name === "done" ? 1 : 0.92 + Math.random() * 0.16;
			const gain = ctx.createGain();
			gain.gain.value = volume;
			source.connect(gain).connect(ctx.destination);
			voices.add(source);
			source.onended = () => voices.delete(source);
			source.start(0, offset);
		});
	}

	signal.addEventListener(
		"abort",
		() => {
			silence();
			void context?.close();
		},
		{ once: true },
	);
	return { play, mute, unlock, music };
}
