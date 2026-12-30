import { schedule, type Transport } from "./sequencer.ts";

export type Bar = Pick<Transport, "decks" | "banks" | "bar" | "swing">;

// Round cumulative positions once. Rounding each bar separately drifts over a song.
export function mixSong(bars: Bar[], samples: readonly Float32Array[], rate: number) {
	const ends: number[] = [];
	let duration = 0;
	for (const part of bars) {
		duration += part.bar;
		ends.push(Math.round((duration * rate) / 1000));
	}
	const frames = ends.at(-1) ?? 0;
	if (!frames) throw new Error("Add a beat first");
	const mix = new Float32Array(frames);
	let start = 0;
	for (const { decks, banks, bar, swing } of bars) {
		schedule(
			decks,
			banks,
			start,
			bar,
			0,
			bar,
			(sound, at, gain = 1) => {
				const sample = samples[sound];
				if (!sample) return;
				// Let tails cross every transition, wrapping only at the final seam.
				let pos = Math.round(at * rate) % frames;
				for (let i = 0; i < sample.length; i++) {
					mix[pos] = mix[pos]! + sample[i]! * gain;
					if (++pos === frames) pos = 0;
				}
			},
			swing,
		);
		start += bar;
	}
	for (let i = 0; i < frames; i++) mix[i] = Math.tanh(mix[i]!);
	return { mix, ends };
}

export function renderLoop(bar: Bar, samples: readonly Float32Array[], rate: number) {
	return encodeWav(mixSong([bar], samples, rate).mix, rate);
}

export function encodeWav(mix: Float32Array, rate: number) {
	const frames = mix.length;
	const bytes = new ArrayBuffer(44 + frames * 2);
	const view = new DataView(bytes);
	function tag(offset: number, name: string) {
		for (let i = 0; i < name.length; i++) view.setUint8(offset + i, name.charCodeAt(i));
	}
	tag(0, "RIFF");
	view.setUint32(4, bytes.byteLength - 8, true);
	tag(8, "WAVEfmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, rate, true);
	view.setUint32(28, rate * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	tag(36, "data");
	view.setUint32(40, frames * 2, true);

	for (let i = 0; i < frames; i++) view.setInt16(44 + i * 2, Math.round(32767 * mix[i]!), true);
	return bytes;
}
