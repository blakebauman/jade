// Find the first strong repeating period, including the adjacent octaves in
// the search so out-of-range pitches aren't folded onto the lesson keyboard.
function pitch(samples: Float32Array, rate: number, energy: number) {
	const size = samples.length / 2;
	const longest = Math.min(size, Math.ceil(rate / 120));
	let previous = 0;
	let before = 0;
	for (let lag = Math.floor(rate / 1200); lag <= longest; lag++) {
		let dot = 0;
		let shifted = 0;
		for (let i = 0; i < size; i++) {
			const other = samples[i + lag]!;
			dot += samples[i]! * other;
			shifted += other * other;
		}
		const correlation = (2 * dot) / (energy + shifted);
		if (previous > 0.87 && previous > correlation && previous >= before) {
			const offset = (correlation - before) / (2 * (2 * previous - before - correlation));
			const frequency = rate / (lag - 1 + offset);
			const semitones = 9 + 12 * Math.log2(frequency / 440);
			const note = Math.round(semitones);
			return note >= 0 && note <= 12 && Math.abs(semitones - note) < 0.42 ? note : -1;
		}
		before = previous;
		previous = correlation;
	}
	return -1;
}

export function pianoDetector(rate: number) {
	let held = -1;
	let candidate = -1;
	let frames = 0;
	let previousEnergy = 0;
	return (samples: Float32Array) => {
		let energy = 0;
		const size = samples.length / 2;
		for (let i = 0; i < size; i++) energy += samples[i]! ** 2;
		// A fresh attack can arrive while the previous note still rings.
		if (energy > previousEnergy * 5) held = -1;
		previousEnergy = energy;
		const note = energy < size * 0.004 ** 2 ? -1 : pitch(samples, rate, energy);
		frames = note === candidate ? frames + 1 : 1;
		candidate = note;
		if (frames < 2 || note === held) return;
		held = note;
		if (note !== -1) return note;
	};
}

export async function listenToPiano(onNote: (note: number) => void, onEnd: () => void): Promise<() => void> {
	if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) throw new Error("Microphone input is unavailable.");
	const context = new AudioContext({ latencyHint: "interactive" });
	let stream: MediaStream | undefined;
	let timer: number | undefined;
	let stopped = false;
	function stop() {
		if (stopped) return;
		stopped = true;
		window.clearInterval(timer);
		for (const track of stream?.getTracks() ?? []) {
			track.removeEventListener("ended", ended);
			track.stop();
		}
		void context.close().catch(() => {});
	}
	function ended() {
		if (stopped) return;
		stop();
		onEnd();
	}
	try {
		// Resume on the initiating gesture, before the browser's permission prompt.
		await context.resume();
		stream = await navigator.mediaDevices.getUserMedia({
			audio: { channelCount: 1, echoCancellation: false, autoGainControl: false, noiseSuppression: false },
		});
		const track = stream.getAudioTracks()[0];
		if (!track || track.readyState === "ended") throw new Error("No active microphone.");
		track.addEventListener("ended", ended);
		const analyser = context.createAnalyser();
		analyser.fftSize = 2 ** Math.ceil(Math.log2(context.sampleRate * 0.02));
		context.createMediaStreamSource(stream).connect(analyser);
		const samples = new Float32Array(analyser.fftSize);
		const detect = pianoDetector(context.sampleRate);
		timer = window.setInterval(() => {
			analyser.getFloatTimeDomainData(samples);
			const note = detect(samples);
			if (note !== undefined) onNote(note);
		}, 20);
		return stop;
	} catch (error) {
		stop();
		throw error;
	}
}
