import type { Engine } from "./engine.ts";

export function download(url: string, extension: string) {
	const a = document.createElement("a");
	a.download = `Paperbloom.${extension}`;
	a.href = url;
	a.click();
}
export function thumbnail(g: Engine) {
	const c = document.createElement("canvas");
	c.width = c.height = 240;
	c.getContext("2d")!.drawImage(g.r.domElement, 0, 0, 240, 240);
	return c.toDataURL("image/webp", 0.84);
}
export function videoType() {
	if (typeof window.MediaRecorder?.isTypeSupported !== "function" || !HTMLCanvasElement.prototype.captureStream) return;
	return ["video/webm;codecs=vp8", "video/mp4", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
}
export class Playback {
	readonly controller = new AbortController();
	private resume?: () => void;
	paused?: Promise<void>;
	constructor(
		readonly video: boolean,
		readonly speed: number,
	) {}
	toggle() {
		if (this.video) return;
		if (this.paused) {
			this.resume?.();
			this.paused = undefined;
		} else {
			this.paused = new Promise<void>((resolve) => {
				this.resume = resolve;
			});
		}
	}
	stop() {
		this.controller.abort();
		this.resume?.();
	}
}

export async function replay(g: Engine, playback: Playback, progress: (fraction: number) => void) {
	const {
		video,
		speed,
		controller: { signal },
	} = playback;
	const pose = g.pose(),
		log = g.log,
		show = !!g.showcase.value;
	const mimeType = video ? videoType() : undefined;
	if (video && !mimeType) throw Error("Unsupported video");
	const chunks: Blob[] = [];
	let failed = false,
		finished = false;
	let stream: MediaStream | undefined;
	try {
		g.view(false);
		g.log = [];
		g.reset();
		g.sync();
		stream = mimeType ? g.r.domElement.captureStream(24) : undefined;
		const recorder = stream ? new MediaRecorder(stream, { mimeType }) : undefined;
		const stopped =
			recorder &&
			new Promise<void>((resolve) => {
				recorder.ondataavailable = (e) => chunks.push(e.data);
				recorder.onerror = () => {
					failed = true;
					playback.stop();
					resolve();
				};
				recorder.onstop = () => {
					finished = true;
					resolve();
				};
			});
		recorder?.start();
		const wait = (ms: number) =>
			new Promise<void>((resolve) => {
				if (signal.aborted) return resolve();
				const timer = setTimeout(done, ms);
				function done() {
					clearTimeout(timer);
					signal.removeEventListener("abort", done);
					resolve();
				}
				signal.addEventListener("abort", done, { once: true });
			});
		// Give a fill the same screen time as a short gesture. Batch long sessions
		// into at most 180 frames at normal speed while preserving every sampled point and its order.
		const span = log.map((s) => Math.max(10, s.points.length));
		const total = span.reduce((n, w) => n + w, 0);
		const frames = Math.ceil(Math.min(total, 180) / speed);
		let index = 0,
			offset = 0;
		for (let frame = 0; frame < frames && !signal.aborted; frame++) {
			if (playback.paused) await playback.paused;
			if (signal.aborted) break;
			if (recorder?.state === "inactive") throw Error("Recording interrupted");
			let budget = Math.ceil(((frame + 1) * total) / frames) - Math.ceil((frame * total) / frames),
				changed = false;
			while (budget > 0 && index < log.length) {
				const stroke = log[index]!,
					weight = span[index]!;
				const used = Math.min(budget, weight - offset);
				const start = Math.ceil((offset * stroke.points.length) / weight);
				offset += used;
				budget -= used;
				const end = Math.ceil((offset * stroke.points.length) / weight);
				if (end > start) g.paint(stroke, start, end);
				if (offset === weight) {
					g.log.push(stroke);
					g.apply(stroke);
					changed = true;
					index++;
					offset = 0;
				}
			}
			if (changed) g.sync();
			else g.draw();
			progress((frame + 1) / frames);
			await wait(1000 / 24);
		}
		if (playback.paused) await playback.paused;
		if (!signal.aborted) {
			g.view(show, pose);
			await wait(650);
			if (playback.paused) await playback.paused;
		}
		if (recorder) {
			if (failed || (!signal.aborted && recorder.state === "inactive")) throw Error("Recording failed");
			if (signal.aborted) return;
			recorder.stop();
			await Promise.race([stopped, wait(3000)]);
			if (failed || (!signal.aborted && !finished)) throw Error("Recording failed");
			if (!signal.aborted) {
				const blob = new Blob(chunks, { type: mimeType });
				if (!blob.size) throw Error("No frames");
				const url = URL.createObjectURL(blob);
				download(url, mimeType?.includes("mp4") ? "mp4" : "webm");
				setTimeout(() => URL.revokeObjectURL(url), 30000);
			}
		}
	} finally {
		for (const track of stream?.getTracks() ?? []) track.stop();
		if (g.r.domElement.isConnected) {
			g.log = log;
			g.reset();
			g.view(show, pose);
		}
	}
}

export function canSharePicture() {
	return (
		typeof navigator.share === "function" && navigator.canShare?.({ files: [new File([""], "Paperbloom.png", { type: "image/png" })] })
	);
}
export async function sharePicture(canvas: HTMLCanvasElement, title: string) {
	// Share must run inside this tap. Asynchronous canvas encoding can outlive
	// the browser's user activation, particularly on a quiet WebGL canvas.
	const png = canvas.toDataURL("image/png");
	const raw = atob(png.slice(png.indexOf(",") + 1));
	const bytes = new Uint8Array(raw.length);
	for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
	await navigator.share({ title, files: [new File([bytes], "Paperbloom.png", { type: "image/png" })] });
}
