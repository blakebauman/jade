import alpine from "./assets/audio/alpine.mp3?url";
import autumn from "./assets/audio/autumn.mp3?url";
import crashUrl from "./assets/audio/crash.mp3?url";
import landUrl from "./assets/audio/land.mp3?url";
import sedona from "./assets/audio/sedona.mp3?url";
import snowline from "./assets/audio/snowline.mp3?url";
import trailUrl from "./assets/audio/trail.mp3?url";
import type { EventName, Ride } from "./ride.ts";

const beds = {
	Alpine: { url: alpine, gain: 2, grit: 3200 },
	Snowline: { url: snowline, gain: 0.85, grit: 1800 },
	Autumn: { url: autumn, gain: 1.65, grit: 4400 },
	Sedona: { url: sedona, gain: 3.8, grit: 3900 },
};

// Blend each recording's tail into its first 100 ms, including any MP3 decoder padding.
function seam(buffer: AudioBuffer) {
	const n = Math.round(buffer.sampleRate * 0.1);
	for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
		const data = buffer.getChannelData(channel);
		for (let i = 0; i < n; i++) {
			const end = data.length - n + i;
			const a = (i * Math.PI) / (2 * n);
			data[end] = data[end]! * Math.cos(a) + data[i]! * Math.sin(a);
		}
	}
	return n / buffer.sampleRate;
}

function build(ctx: AudioContext) {
	const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
	const data = noise.getChannelData(0);
	for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
	const master = ctx.createGain();
	master.connect(ctx.destination);

	function loop(buffer: AudioBuffer, cutoff: number) {
		const source = ctx.createBufferSource();
		source.loopStart = buffer === noise ? 0 : seam(buffer);
		source.buffer = buffer;
		source.loop = true;
		const gain = ctx.createGain();
		gain.gain.value = 0;
		const filter = ctx.createBiquadFilter();
		filter.frequency.value = cutoff;
		source.connect(filter).connect(gain).connect(master);
		source.start(0, source.loopStart);
		return { level: gain.gain, rate: source.playbackRate, cutoff: filter.frequency };
	}

	async function load(url: string, ready: (buffer: AudioBuffer) => void) {
		try {
			const response = await fetch(url);
			if (!response.ok) return;
			const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
			if (ctx.state !== "closed") ready(buffer);
		} catch {
			// Synthesized wind, tire contact and event cues also work offline.
		}
	}

	const wind = loop(noise, 280);
	const skid = loop(noise, 3300);
	skid.rate.value = 1.14;
	let tires: ReturnType<typeof loop> | undefined;
	let biome: ReturnType<typeof loop> | undefined;
	let land: AudioBuffer | undefined;
	let crash: AudioBuffer | undefined;
	let rider: Ride | undefined;
	let lastLoad = 0;
	let reboundAt = 0;
	void load(trailUrl, (buffer) => {
		tires = loop(buffer, 10000);
	});
	void load(landUrl, (buffer) => {
		land = buffer;
	});
	void load(crashUrl, (buffer) => {
		crash = buffer;
	});

	function sample(buffer: AudioBuffer, offset: number, volume: number, rate: number) {
		const source = ctx.createBufferSource();
		source.buffer = buffer;
		source.playbackRate.value = rate;
		const gain = ctx.createGain();
		gain.gain.value = volume;
		source.connect(gain).connect(master);
		source.start(0, offset);
	}

	// Sweep the filter for air and grit, or the oscillator for suspension and bell strikes.
	function strike(grit: boolean, from: number, to: number, volume: number, duration: number, delay = 0) {
		const t = ctx.currentTime + delay;
		const gain = ctx.createGain();
		gain.gain.setValueAtTime(0, t);
		gain.gain.linearRampToValueAtTime(volume, t + 0.008);
		gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
		gain.connect(master);
		const source = grit ? ctx.createBufferSource() : ctx.createOscillator();
		let pitch: AudioParam;
		if ("buffer" in source) {
			source.buffer = noise;
			const filter = ctx.createBiquadFilter();
			pitch = filter.frequency;
			source.connect(filter).connect(gain);
		} else {
			pitch = source.frequency;
			source.connect(gain);
		}
		pitch.setValueAtTime(from, t);
		pitch.exponentialRampToValueAtTime(to, t + duration * 0.55);
		source.start(t);
		source.stop(t + duration);
	}

	return {
		ctx,
		update(speed: number, air: boolean, braking: boolean, active: boolean, ride: Ride) {
			const surface = beds[ride.trail.biome];
			// A new seed mounts a new engine. Retries reuse the existing bed.
			if (!rider)
				void load(surface.url, (buffer) => {
					biome = loop(buffer, 9000);
				});
			rider = ride;
			const t = ctx.currentTime;
			const rush = active ? Math.min(1, speed / 28) : 0;
			const grip = air ? 0 : Math.sqrt(rush);
			const rough = ride.loose || Math.abs(ride.offset) > 3.5;
			const grit = rough ? 5200 : ride.ramp ? 950 : surface.grit;
			const slide = (braking ? 0.08 : 0) + ride.slip * 0.15;
			// Let the finish bell ring out while the movement layers fade.
			master.gain.setTargetAtTime(active || ride.phase === "finished" ? 1 : 0, t, 0.012);
			biome?.level.setTargetAtTime(active ? surface.gain * (1 - 0.45 * rush) : 0, t, 0.09);
			wind.level.setTargetAtTime(0.21 * rush, t, 0.04);
			wind.cutoff.setTargetAtTime(140 + rush ** 2 * (air ? 1180 : 720), t, 0.06);
			skid.level.setTargetAtTime(grip * (slide + (rough ? 0.05 : 0.016)), t, 0.025);
			skid.cutoff.setTargetAtTime(grit * (0.8 + 0.42 * ride.slip), t, 0.04);
			if (tires) {
				tires.level.setTargetAtTime(grip * (rough ? 1.45 : 1.2) * (1 - 0.4 * ride.slip), t, 0.025);
				tires.rate.setTargetAtTime(0.53 + rush * (braking ? 0.68 : 1.13), t, 0.06);
				tires.cutoff.setTargetAtTime(grit * 2, t, 0.04);
			}
			const compression = ride.load - lastLoad;
			if (grip && compression > 0.12 && t >= reboundAt) {
				strike(true, 1600, 260, Math.min(0.18, compression * 0.5), 0.17);
				strike(false, 125, 70, 0.045, 0.12);
				reboundAt = t + 0.19;
			}
			lastLoad = ride.load;
		},
		event(name: EventName) {
			if (name === "jump") {
				strike(true, 580, 3850, 0.33, 0.42);
				strike(false, 100, 195, 0.1, 0.15);
			} else if (name === "land" || name === "crash") {
				const force = rider?.impact ?? 1;
				reboundAt = ctx.currentTime + 0.24;
				strike(false, 145, 42, 0.08 + 0.17 * force, 0.32);
				strike(true, rider?.loose ? 4100 : 2300, 280, 0.24 * force, 0.24);
				if (name === "crash") {
					if (crash) sample(crash, 0.04, 0.55, 1);
					else strike(true, 5600, 650, 0.45, 0.85, 0.08);
					strike(false, 190, 54, 0.18, 0.42, 0.22);
				} else if (land) {
					sample(land, 0.117, 0.28 + 0.8 * force, 1.14 - 0.24 * force);
				}
			} else {
				const hz = name === "trick" ? 1310 : name === "finish" ? 750 : 980;
				strike(false, hz, hz, 0.075, 0.52);
				strike(false, hz * 2.43, hz * 2.43, 0.026, 0.22);
				if (name === "finish") strike(false, hz * 2, hz * 2, 0.075, 0.92, 0.15);
			}
		},
	};
}

export class RideSound {
	private mix?: ReturnType<typeof build>;
	private active = false;

	unlock() {
		try {
			this.mix ??= build(new AudioContext());
			const { ctx } = this.mix;
			if (ctx.state !== "running") void ctx.resume().catch(() => {});
		} catch {
			// Audio may be unavailable on a restricted device.
		}
	}

	update(speed: number, airborne: boolean, braking: boolean, active: boolean, ride: Ride) {
		if (!this.mix || !(active || this.active)) return;
		this.active = active;
		this.mix.update(speed, airborne, braking, active, ride);
	}

	event(name: EventName) {
		if (this.active) this.mix?.event(name);
	}

	dispose() {
		this.active = false;
		void this.mix?.ctx.close().catch(() => {});
		this.mix = undefined;
	}
}
