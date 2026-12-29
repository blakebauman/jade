import airbrush from "./audio/airbrush.mp3";
import eraser from "./audio/eraser.mp3";
import fill from "./audio/fill.mp3";
import garden from "./audio/garden.mp3";
import glitter from "./audio/glitter.mp3";
import marker from "./audio/marker.mp3";
import pencil from "./audio/pencil.mp3";
import pop from "./audio/pop.mp3";
import watercolor from "./audio/watercolor.mp3";

// Calibrated against the decoded RMS of each recording.
const clips = {
	Fill: [fill, 0.42],
	Pencil: [pencil, 3],
	Marker: [marker, 4],
	Watercolor: [watercolor, 3],
	Airbrush: [airbrush, 2],
	Glitter: [glitter, 3],
	Eraser: [eraser, 1],
	Garden: [garden, 6],
	Pop: [pop, 1.45],
} as const;
type Clip = keyof typeof clips;

// Blend the head into the tail so the wrap lands just beyond the overlap.
function seam(buffer: AudioBuffer) {
	const n = Math.round(buffer.sampleRate * 0.05);
	for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
		const data = buffer.getChannelData(ch);
		for (let i = 0; i < n; i++) {
			const t = i / n;
			const j = buffer.length - n + i;
			data[j] = (data[j] ?? 0) * Math.sqrt(1 - t) + (data[i] ?? 0) * Math.sqrt(t);
		}
	}
}

function mixer(context: AudioContext) {
	const master = context.createGain();
	master.connect(context.destination);
	function channel() {
		const gain = context.createGain();
		gain.connect(master);
		return gain;
	}
	return { context, master, brush: channel(), chime: channel(), ambient: channel() };
}

export class StudioSound {
	private bus?: ReturnType<typeof mixer>;
	private levels: [number, number, number] = [0.55, 0.6, 0.35];
	private buffers = new Map<Clip, Promise<AudioBuffer | undefined>>();
	private stroke = 0;
	private release?: () => void;
	private disposed = false;
	private muted?: boolean;
	private lastPop = -Infinity;

	unlock() {
		if (this.disposed || !window.AudioContext) return;
		if (!this.bus) {
			this.bus = mixer(new AudioContext());
			this.readMute();
			this.volumes(...this.levels);
			document.addEventListener("visibilitychange", this.visibility);
			window.addEventListener("storage", this.readMute);
			this.play("Garden");
		}
		if (this.bus.context.state !== "running") this.visibility();
	}

	mute(muted: boolean) {
		this.muted = muted;
		this.readMute();
	}

	private readMute = () => {
		try {
			const muted = this.muted ?? localStorage.getItem("jade.games.muted") === "1";
			if (this.bus) this.bus.master.gain.value = muted ? 0 : 1;
		} catch {
			// Private browsing may disable storage.
		}
	};

	private visibility = () => {
		if (!this.bus) return;
		if (document.hidden) this.stop();
		const context = this.bus.context;
		void (document.hidden ? context.suspend() : context.resume()).catch(() => {
			// Mobile Safari can require a fresh gesture after returning from the background.
		});
	};

	volumes(brush: number, chime: number, ambient: number) {
		this.levels = [brush, chime, ambient];
		if (!this.bus) return;
		const { context, brush: stroke, chime: reward, ambient: room } = this.bus;
		stroke.gain.setTargetAtTime(brush, context.currentTime, 0.015);
		reward.gain.setTargetAtTime(chime, context.currentTime, 0.015);
		room.gain.setTargetAtTime(ambient, context.currentTime, 0.015);
	}

	start(tool: string) {
		this.stop();
		if (Object.hasOwn(clips, tool)) this.play(tool as Clip);
	}

	stop() {
		this.stroke++;
		this.release?.();
		this.release = undefined;
	}

	private async play(clip: Clip) {
		if (!this.bus) return;
		const { context, brush, ambient, chime } = this.bus;
		const [url, level] = clips[clip];
		const loop = clip !== "Pop" && clip !== "Fill";
		const drawing = loop && clip !== "Garden";
		const stroke = this.stroke;
		let pending = this.buffers.get(clip);
		if (!pending) {
			// The installed Jade app can serve clips offline. A standalone preview has no service worker.
			if (!navigator.onLine && !navigator.serviceWorker?.controller) return;
			pending = fetch(url)
				.then((r) => r.arrayBuffer())
				.then((data) => context.decodeAudioData(data))
				.then((buffer) => {
					if (loop) seam(buffer);
					return buffer;
				})
				.catch(() => {
					this.buffers.delete(clip);
					console.warn("Sound unavailable", clip);
					return undefined;
				});
			this.buffers.set(clip, pending);
		}
		const buffer = await pending;
		if (!buffer || this.disposed || (drawing && this.stroke !== stroke)) return;
		const source = context.createBufferSource();
		source.buffer = buffer;
		source.loop = loop;
		if (loop) source.loopStart = 0.05;
		if (drawing) source.playbackRate.value = 0.96 + (stroke % 5) * 0.02;
		const gain = context.createGain();
		source.connect(gain).connect(clip === "Garden" ? ambient : clip === "Pop" ? chime : brush);
		const now = context.currentTime;
		gain.gain.value = 0;
		gain.gain.linearRampToValueAtTime(level, now + (clip === "Garden" ? 0.8 : 0.009));
		// The paper sample has two folds. Play just the first, aligned with the lift.
		if (clip === "Pop") source.start(now, 0.31, 0.32);
		else source.start(now, drawing ? (stroke % 7) * 0.21 : 0);
		if (drawing) {
			this.release = () => {
				gain.gain.setTargetAtTime(0, context.currentTime, 0.013);
				source.stop(context.currentTime + 0.08);
			};
		}
	}

	pop() {
		if (!this.bus) return;
		const { context, chime } = this.bus;
		const now = context.currentTime;
		if (now - this.lastPop < 0.09) return;
		this.lastPop = now;
		this.play("Pop");
		// An inharmonic pair of decaying partials gives the paper a soft glass ring.
		for (const [frequency, amplitude] of [
			[884, 0.067],
			[2370, 0.018],
		] as const) {
			const tone = context.createOscillator();
			tone.frequency.value = frequency;
			const gain = context.createGain();
			gain.gain.value = 0;
			gain.gain.linearRampToValueAtTime(amplitude, now + 0.013);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.76);
			tone.connect(gain).connect(chime);
			tone.start(now);
			tone.stop(now + 0.78);
		}
	}

	dispose() {
		this.disposed = true;
		this.stop();
		document.removeEventListener("visibilitychange", this.visibility);
		window.removeEventListener("storage", this.readMute);
		void this.bus?.context.close();
		this.bus = undefined;
		this.buffers.clear();
	}
}
