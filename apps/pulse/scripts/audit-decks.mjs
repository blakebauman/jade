import { mkdir, writeFile } from "node:fs/promises";
import { chromium, devices, webkit } from "@playwright/test";

await mkdir("artifacts", { recursive: true });
for (const engine of [chromium, webkit]) {
	const browser = await engine.launch(engine === chromium ? { channel: "chromium" } : {});
	try {
		const page = await browser.newPage({ ...devices["iPhone 13"] });
		const errors = [];
		page.on("pageerror", (e) => errors.push(e.message));
		page.on("console", (message) => {
			if (message.type() === "error") errors.push(message.text());
		});
		const button = (name) => page.getByRole("button", { name, exact: true });
		await page.goto("http://127.0.0.1:4196/?qa");
		await button("Start").click();
		await button("Pause").click();
		await button("Career").click();
		await button("Free Play").click();
		await button("Step sequencer").click();
		for (const [side, row] of [
			["A", 1],
			["B", 2],
		]) {
			await button(`Deck ${side}`).click();
			for (let k = 1; k <= 4; k++) await button(`Pad ${row} step ${k}`).click();
		}
		const rate = await page.evaluate(() => {
			const a = window.pulseSession.audio;
			// Observe the exact frame numbers sent to the mixer in this disposable page.
			// A per-instance postMessage override lost events in WebKit.
			const post = MessagePort.prototype.postMessage;
			window.pending = [];
			window.peaks = [];
			const play = a.play.bind(a);
			a.play = (...args) => {
				window.peaks.push(a.level());
				return play(...args);
			};
			MessagePort.prototype.postMessage = function (data, ...more) {
				if (this !== a.mixer.port) return post.call(this, data, ...more);
				if (typeof data === "number") window.pending = window.pending.filter(([_sample, frame]) => frame < data);
				else if (data instanceof Float64Array && data.length === 4 && data[3]) window.pending.push([data[0], data[1]]);
				return post.call(this, data, ...more);
			};
			return a.ctx.sampleRate;
		});
		await button("Play").click();
		await page.waitForFunction(() => window.pending.length >= 6);
		for (const key of ["End", "Home", "End"]) await page.getByRole("slider", { name: "Tempo" }).press(key);
		await page.waitForFunction(() => window.pending.length >= 34, undefined, { timeout: 15000 });
		const { notes, peak, playCalls } = await page.evaluate(() => ({
			notes: window.pending,
			peak: Math.max(...window.peaks),
			playCalls: window.peaks.length,
		}));
		const frames = [0, 1].map((id) => notes.filter(([sample]) => sample === id).map(([, frame]) => frame));
		const diffs = frames[0].map((f, i) => Math.abs(f - frames[1][i]));
		// At 160 BPM the same step one bar later should be exactly 1.5s away.
		const last = frames[0].slice(-12);
		const barError = Math.max(...last.slice(4).map((frame, k) => Math.abs(frame - last[k] - 1.5 * rate)));
		const result = {
			playCalls,
			peak,
			barError,
			engine: engine.name(),
			rate,
			events: frames.map((list) => list.length),
			maxSampleDifference: Math.max(...diffs),
			duplicateFrames: frames.map((f) => f.length - new Set(f).size),
			errors,
		};
		console.log(result);
		await writeFile(`artifacts/loop-${engine.name()}.json`, JSON.stringify({ result, frames }, null, 2));
		if (
			peak <= 0 ||
			barError > 1 ||
			errors.length ||
			frames[0].length !== frames[1].length ||
			Math.max(...diffs) !== 0 ||
			result.duplicateFrames.some(Boolean)
		)
			process.exitCode = 1;
	} finally {
		await browser.close();
	}
}
