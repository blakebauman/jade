import { afterEach, expect, it, vi } from "vitest";
import { listenToPiano, pianoDetector } from "./mic.ts";

function tone(note: number, rate = 48000, amplitude = 0.1) {
	const omega = (Math.PI * 2 * 440 * 2 ** ((note - 9) / 12)) / rate;
	const samples = new Float32Array(2 ** Math.ceil(Math.log2(rate * 0.02)));
	return samples.map((_, i) => amplitude * (Math.sin(i * omega) + 0.5 * Math.sin(i * omega * 2.001) + 0.23 * Math.sin(i * omega * 3.003)));
}

it.each([44100, 48000, 96000])("recognizes all 13 keys at %i Hz without repeating a sustained note", (rate) => {
	const detect = pianoDetector(rate);
	for (let n = 0; n <= 12; n++) {
		const sound = tone(n, rate);
		expect(detect(sound)).toBeUndefined();
		expect(detect(sound)).toBe(n);
		expect(detect(sound)).toBeUndefined();
	}
});

it("rejects quiet, ambiguous and out-of-range notes", () => {
	const detect = pianoDetector(48000);
	for (const samples of [tone(-12), tone(-1), tone(13), tone(24), tone(4.5), tone(9, 48000, 0.001), tone(9, 48000, 0)]) {
		expect(detect(samples)).toBeUndefined();
		expect(detect(samples)).toBeUndefined();
	}
});

it("allows the same note after a rest or a second attack", () => {
	const detect = pianoDetector(48000);
	const result = [0.1, 0.1, 0.04, 0.02, 0.1, 0.1, 0, 0, 0.1, 0.1].map((volume) => detect(tone(0, 48000, volume)));
	expect(result.filter((n) => n !== undefined)).toEqual([0, 0, 0]);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

it("stops capture and closes the context once when the microphone disconnects", async () => {
	const track = Object.assign(new EventTarget(), { stop: vi.fn() });
	const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
	const close = vi.fn(async () => {});
	const clearInterval = vi.fn();
	class Audio {
		sampleRate = 48000;
		resume = async () => {};
		close = close;
		createAnalyser = () => ({});
		createMediaStreamSource = () => ({ connect: vi.fn() });
	}
	vi.stubGlobal("AudioContext", Audio);
	vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: async () => stream } });
	vi.stubGlobal("window", { AudioContext: Audio, setInterval: () => 3, clearInterval });
	const onEnd = vi.fn();
	const stop = await listenToPiano(vi.fn(), onEnd);
	track.dispatchEvent(new Event("ended"));
	stop();
	expect(onEnd).toHaveBeenCalledOnce();
	expect(track.stop).toHaveBeenCalledOnce();
	expect(close).toHaveBeenCalledOnce();
	expect(clearInterval).toHaveBeenCalledWith(3);
});
