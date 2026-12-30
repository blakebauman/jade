import { writeFile } from "node:fs/promises";
import { chromium, devices } from "@playwright/test";

const browser = await chromium.launch({ channel: "chromium" });
const errors = [];
const throttle = process.argv.includes("--throttle");
try {
	for (const video of throttle ? [false] : process.argv.includes("--clip") ? [true] : [false, true]) {
		const page = await browser.newPage({
			...devices["iPhone 13"],
			...(video && { recordVideo: { dir: "artifacts/video", size: { width: 390, height: 664 } } }),
		});
		page.on("pageerror", (e) => errors.push(e.message));
		page.on("console", (msg) => {
			if (msg.type() === "error") errors.push(msg.text());
		});
		await page.goto("http://127.0.0.1:4196/?qa");
		await page.getByText("Start", { exact: true }).click();
		await page.waitForSelector(".pf-rails");
		if (throttle) {
			const cdp = await page.context().newCDPSession(page);
			await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
		}
		if (video || throttle) await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__.setState("max"));
		await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(null)))));
		const result = await page.evaluate(async () => {
			const game = window.pulseSession;
			const samples = [],
				frames = [];
			let last = 0;
			const outliers = [];
			const start = performance.now();
			await new Promise((resolve, reject) => {
				function loop(ts) {
					if (ts - start > 40000) {
						reject(Error("Song stalled"));
						return;
					}
					const t = game.time,
						n = game.run.current;
					if (game.done) {
						resolve();
						return;
					}
					if (last && game.run.streak >= 20) frames.push(ts - last);
					last = ts;
					const note = document.querySelector(".pf-note:not([hidden])");
					if (note && n && t < n.at && t > 0) {
						const rail = document.querySelector(".pf-rails");
						const remaining =
							((rail.getBoundingClientRect().top + rail.clientHeight - note.getBoundingClientRect().bottom) / rail.clientHeight) * 1800;
						samples.push(remaining - (n.at - t));
						if (Math.abs(remaining - (n.at - t)) > 20)
							outliers.push({
								t,
								ms: ts - start,
								elapsed: performance.now() - ts,
								sample: samples.length,
								index: game.run.index,
								remaining,
								expected: n.at - t,
								stageTime: window.__THREE_GAME_DIAGNOSTICS__.elapsed * 1000,
							});
					}
					if (n && t >= n.at && game.run.held === 0) {
						for (let k = 0; k < 4; k++) if (n.mask & (1 << k)) window.dispatchEvent(new KeyboardEvent("keydown", { key: "dfjk"[k] }));
					}
					requestAnimationFrame(loop);
				}
				requestAnimationFrame(loop);
			});
			frames.sort((a, b) => a - b);
			const errorsMs = samples.map(Math.abs).sort((a, b) => a - b);
			return {
				outliers,
				frames: frames.length,
				p50: frames[Math.floor(frames.length * 0.5)],
				p95: frames[Math.floor(frames.length * 0.95)],
				mean: frames.reduce((a, b) => a + b, 0) / frames.length,
				samples: samples.length,
				openingMean: samples.slice(0, 100).reduce((a, b) => a + b, 0) / 100,
				closingMean: samples.slice(-100).reduce((a, b) => a + b, 0) / 100,
				first: samples[0],
				last: samples.at(-1),
				peak: errorsMs.at(-1),
				p95Error: errorsMs[Math.floor(errorsMs.length * 0.95)],
				p99Error: errorsMs[Math.floor(errorsMs.length * 0.99)],
				overWindow: errorsMs.filter((x) => x > 45).length,
				meanAbs: samples.reduce((a, b) => a + Math.abs(b), 0) / samples.length,
				score: game.run.score,
				max: game.run.max,
				misses: game.run.misses,
				stars: game.run.stars,
				diagnostics: window.__THREE_GAME_DIAGNOSTICS__,
			};
		});
		const clip = page.video();
		await page.close();
		if (clip) await clip.saveAs("artifacts/motion.webm");
		console.log({ video, result, errors });
		const name = throttle ? "throttled" : video ? "motion" : "timing";
		await writeFile(`artifacts/${name}.json`, JSON.stringify({ cpuSlowdown: throttle ? 4 : 1, result, errors }, null, 2));
		if (errors.length || result.misses || !result.samples || result.stars !== 3) process.exitCode = 1;
	}
} finally {
	await browser.close();
}
