// This module runs on the audio thread. Absolute frame numbers include the
// lookahead, so neither a slow draw nor a busy input handler moves a beat.
class PadMixer extends AudioWorkletProcessor {
	constructor({ processorOptions }) {
		super();
		this.samples = processorOptions;
		this.voices = Array.from({ length: 128 }, () => ({ data: null, start: 0, gain: 0, scheduled: false }));
		this.port.onmessage = ({ data }) => {
			if (data === null) {
				for (const voice of this.voices) voice.data = null;
				return;
			}
			if (typeof data === "number") {
				for (const voice of this.voices) if (voice.scheduled && voice.start >= data) voice.data = null;
				return;
			}
			let slot = this.voices[0];
			for (const voice of this.voices) {
				if (!voice.data) {
					slot = voice;
					break;
				}
				if (voice.start < slot.start) slot = voice;
			}
			slot.data = this.samples[data[0]];
			// A scheduled voice can already be partway through its tail after a seek.
			slot.scheduled = Boolean(data[3]);
			slot.start = slot.scheduled ? data[1] : currentFrame;
			slot.gain = data[2];
		};
	}

	process(_inputs, outputs) {
		const out = outputs[0][0];
		const end = currentFrame + out.length;
		for (let i = 0; i < this.voices.length; i++) {
			const voice = this.voices[i];
			if (!voice.data || voice.start >= end) continue;
			const offset = currentFrame - voice.start;
			const limit = Math.min(out.length, voice.data.length - offset);
			for (let j = Math.max(0, -offset); j < limit; j++) out[j] += voice.data[j + offset] * voice.gain;
			if (offset + out.length >= voice.data.length) voice.data = null;
		}
		for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]);
		return true;
	}
}

registerProcessor("pulse-pad-mixer", PadMixer);
