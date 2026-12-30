import { createSeededRandom } from "./utils/random.ts";

export const names = ["Kick", "Snare", "Hat", "Clap", "Bass", "Fifth", "Keys", "Stab", "Open hat", "Rim", "Bell", "Pluck"];

// Each voice renders once, before play. Times are seconds and phase is measured in cycles.
export const lengths = [0.48, 0.34, 0.105, 0.4, 0.56, 0.5, 1.05, 0.8, 0.42, 0.18, 0.92, 0.58];
const peaks = [0.78, 0.62, 0.32, 0.53, 0.49, 0.46, 0.41, 0.42, 0.29, 0.45, 0.35, 0.38];
const sine = (x: number) => Math.sin(2 * Math.PI * x);

// A pair of low passes shapes the noise band of the drum wires, hands and cymbals.
function noiseBand(rate: number, seed: number, lo: number, hi: number) {
	const random = createSeededRandom(seed);
	const a = 1 - Math.exp((-2 * Math.PI * lo) / rate);
	const b = 1 - Math.exp((-2 * Math.PI * hi) / rate);
	let low = 0;
	let high = 0;
	return () => {
		const white = 2 * random() - 1;
		low += a * (white - low);
		high += b * (white - high);
		return high - low;
	};
}

const roots = [55, 49, 46.2493];
const degrees = [0, 3, 5, 7, 10, 12];
const firstLead = names.length * roots.length;
export const leadId = (pack: number, degree: number) => firstLead + degrees.length * pack + degree;

export function sampleDuration(sound: number) {
	return sound >= firstLead ? 0.62 : lengths[sound % names.length]!;
}

// A struck tine, a pair of detuned reeds and a hollow FM whistle.
function leadVoice(id: number) {
	const index = id - firstLead;
	const pack = Math.floor(index / degrees.length);
	const pitch = roots[pack]! * 8 * 2 ** (degrees[index % degrees.length]! / 12);
	return (t: number) => {
		const x = pitch * t;
		const attack = Math.exp(-18 * t);
		if (pack === 0) return (sine(x) + 0.38 * attack * sine(3.98 * x) + 0.18 * sine(2.005 * x)) * Math.exp(-6 * t);
		if (pack === 1) return (sine(x) + 0.72 * sine(1.008 * x) + attack * sine(2 * x)) * Math.exp(-10 * t);
		return sine(x + 0.24 * attack * sine(2 * x) + 0.025 * sine(5 * t)) * Math.exp(-7 * t);
	};
}

function voice(pack: number, pad: number, rate: number) {
	const boom = pack === 0;
	const house = pack === 1;
	const root = roots[pack]!;
	const noise = noiseBand(rate, 313 * pack + pad, boom ? 480 : 850, boom ? 6300 : 10000);
	const fizz = noiseBand(rate, 919 * pack + pad, boom ? 4800 : 7200, 16000);
	switch (pad) {
		case 0: {
			const bend = boom ? 4.2 : house ? 2.8 : 5.1;
			return (t: number) => {
				const phase = root * t + bend * (1 - Math.exp(-29 * t)) + 0.72 * (1 - Math.exp(-340 * t));
				const shell = 0.22 * sine(phase * 2.01) + 0.13 * sine(phase * 3.16);
				const skin = sine(phase) + shell * Math.exp(-21 * t) + 0.21 * sine(1530 * t) * Math.exp(-310 * t);
				const beater = noise() * (house ? 1.1 : 0.7) * Math.exp(-230 * t);
				return Math.tanh((house ? 2.15 : 1.5) * (skin + beater)) * Math.exp(-(house ? 9 : boom ? 11 : 7) * t);
			};
		}
		case 1: {
			const pitch = boom ? 167 : house ? 201 : 236;
			return (t: number) => {
				const phase = t * pitch + 0.78 * (1 - Math.exp(-96 * t));
				const rattle = 0.26 * sine(phase * 2.32) * Math.exp(-48 * t);
				const head = sine(phase) + 0.45 * sine(phase * 1.57) + rattle;
				const wires = (noise() * 2.4 + fizz() * 1.2) * Math.exp(-(boom ? 17 : house ? 21 : 28) * t);
				return Math.tanh(0.92 * head * Math.exp(-36 * t) + wires * (1 + 0.21 * sine(93 * t)));
			};
		}
		case 2:
		case 8: {
			const decay = pad === 8 ? (house ? 9 : 13) : boom ? 56 : house ? 72 : 98;
			const pitch = boom ? 3511 : house ? 4103 : 4817;
			return (t: number) => {
				const x = pitch * t;
				const metal = sine(x) * sine(0.571 * x) + sine(1.781 * x) * sine(0.393 * x);
				return (3 * fizz() + 0.18 * metal) * Math.exp(-decay * t);
			};
		}
		case 3: {
			const spread = boom ? 0.013 : house ? 0.01 : 0.007;
			return (t: number) => {
				const envelope = t < spread * 3 ? Math.exp(-240 * (t % spread)) : Math.exp(-19 * (t - spread * 3));
				return (noise() + 0.41 * fizz()) * (envelope + 0.27 * Math.exp(-12 * t));
			};
		}
		case 4:
		case 5: {
			const pitch = pad === 4 ? root : 1.4983 * root;
			return (t: number) => {
				const phase = t * pitch + (house ? 0.04 : 0.24) * (1 - Math.exp(-52 * t));
				// Keep the note audible through a small speaker after the attack fades.
				const sub = sine(phase) + 0.32 * sine(2 * phase) + 0.17 * sine(3 * phase);
				const growl = 0.16 * sine(4.008 * phase) + 0.09 * sine(5 * phase);
				const edge = (house ? 0.56 : 0.19) * sine(3 * phase) * Math.exp(-14 * t);
				return (
					Math.tanh((sub + edge + growl * Math.exp(-6 * t)) * (boom ? 1.2 : house ? 1.8 : 2.3)) * Math.exp(-(house ? 8 : boom ? 5 : 3) * t)
				);
			};
		}
		case 6:
		case 7: {
			// Minor ninth and relative major seventh voiced above the bass.
			const semitones = pad === 6 ? [19, 24, 27, 34, 38] : [20, 24, 27, 31, 34];
			const frequencies = semitones.map((step) => root * 2 ** (step / 12));
			return (t: number) => {
				let chord = 0;
				const attack = Math.exp(-(house ? 15 : 9) * t);
				for (const frequency of frequencies) {
					const x = frequency * t;
					if (boom) chord += sine(x + 0.076 * attack * sine(3.007 * x)) + 0.17 * sine(2.01 * x);
					else if (house) chord += sine(x) + 0.62 * sine(1.006 * x) + attack * (0.51 * sine(2 * x) + 0.32 * sine(3 * x));
					else chord += sine(x + 0.27 * attack * sine(2.004 * x)) + 0.34 * sine(2.999 * x);
				}
				return chord * Math.exp(-(house ? 8 : boom ? 4.1 : 3.5) * t);
			};
		}
		case 9: {
			const pitch = boom ? 448 : house ? 691 : 805;
			return (t: number) => (sine(pitch * t) + 0.76 * sine(1.492 * pitch * t) + 0.85 * noise()) * Math.exp(-49 * t);
		}
		case 10: {
			const pitch = root * (boom ? 8 : house ? 12 : 16);
			return (t: number) => {
				const x = pitch * t;
				return (sine(x + 0.33 * sine(2.72 * x) * Math.exp(-14 * t)) + 0.23 * sine(2.013 * x)) * Math.exp(-5.2 * t);
			};
		}
		default: {
			const pitch = root * (boom ? 5.993 : house ? 8 : 9.514);
			return (t: number) => {
				const x = pitch * t;
				const pick = 0.54 * sine(2 * x) + 0.3 * sine(3.005 * x) + 0.14 * noise();
				return (sine(x) + pick * Math.exp(-29 * t)) * Math.exp(-10 * t);
			};
		}
	}
}

export function renderSamples(rate: number) {
	return Array.from({ length: leadId(roots.length, 0) }, (_, id) => {
		const lead = id >= firstLead;
		const pad = lead ? 11 : id % names.length;
		const oscillator = lead ? leadVoice(id) : voice(Math.floor(id / names.length), pad, rate);
		const data = new Float32Array(Math.ceil(sampleDuration(id) * rate));
		const attack = lead ? 0.003 : pad >= 4 && pad <= 7 ? 0.005 : 0.00035;
		const room = pad === 1 || pad === 3 || pad === 6 || pad === 7 || pad >= 10;
		const left = Math.round(rate * 0.037);
		const right = Math.round(rate * 0.061);
		let peak = 0;
		for (let i = 0; i < data.length; i++) {
			const t = i / rate;
			const reflections = room ? 0.16 * (data[i - left] ?? 0) + 0.11 * (data[i - right] ?? 0) : 0;
			const fade = Math.min(1, t / attack, (data.length - i - 1) / (0.03 * rate));
			data[i] = (oscillator(t) + reflections) * fade;
			peak = Math.max(peak, Math.abs(data[i]!));
		}
		const gain = peaks[pad]! / peak;
		for (let i = 0; i < data.length; i++) data[i] = data[i]! * gain;
		return data;
	});
}
