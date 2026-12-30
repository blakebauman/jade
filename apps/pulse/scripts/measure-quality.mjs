import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const folder = "artifacts/graphics";
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: "chromium" });
const summary = [];
const quick = process.argv.includes("--quick");
try {
	for (const [width, height, mode, dpr = 1] of [
		[3840, 2160, "Ultra"],
		[3440, 1440, "High"],
		[390, 844, "Auto", 3],
		[2560, 1440, "High"],
		[1920, 1080, "Auto"],
		[1024, 768, "High", 2],
		[3840, 2160, "Performance"],
		[3840, 2160, "Auto"],
		[1920, 1080, "Ultra", 2],
	]) {
		const errors = [];
		const name = mode + "-" + width + "x" + height + "-" + dpr;
		const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
		p.on("pageerror", (e) => errors.push(e.message));
		p.on("console", (m) => {
			if (m.type() === "error") errors.push(m.text());
		});
		const tap = (name) => p.getByRole("button", { name, exact: true }).click();
		await p.goto("http://127.0.0.1:4196/?qa");
		await tap("Settings");
		await p.getByLabel("Graphics quality").selectOption(mode);
		await p.waitForFunction((mode) => window.__THREE_GAME_DIAGNOSTICS__?.canvas.quality === mode, mode);
		if (width === 390) await p.screenshot({ path: folder + "/settings.png", scale: "css" });
		await tap("Career");
		await tap("Start");
		await p.waitForSelector(".pf-rails");
		await p.evaluate(async () => {
			const h = window.__THREE_GAME_TEST_HOOKS__;
			await h.setState("max");
			h.setPausedForScreenshot(true);
		});
		await p.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.score === 8400);
		await p.waitForTimeout(200);
		await p.screenshot({ path: folder + "/" + name + ".png" });
		const result = await p.evaluate(async (quick) => {
			const g = window.pulseSession;
			const canvas = document.querySelector("canvas"),
				gl = canvas.getContext("webgl2");
			const gpu = gl.getExtension("WEBGL_debug_renderer_info");
			const read = () => [gl.drawingBufferWidth, gl.drawingBufferHeight];
			const initial = read();
			const frames = [];
			window.__THREE_GAME_TEST_HOOKS__.setPausedForScreenshot(false);
			await new Promise((resolve) => {
				let last = 0,
					start = 0;
				function tick(ts) {
					if (!start) start = ts;
					const n = g.run.current;
					if (n && !g.run.held && g.time >= n.at)
						for (let lane = 0; lane < 4; lane++)
							if (n.mask & (1 << lane)) window.dispatchEvent(new KeyboardEvent("keydown", { key: "dfjk"[lane] }));
					if (last && ts - start > 350) frames.push(ts - last);
					last = ts;
					if (g.done || ts - start > (quick ? 800 : 6400)) resolve();
					else requestAnimationFrame(tick);
				}
				requestAnimationFrame(tick);
			});
			const diag = window.__THREE_GAME_DIAGNOSTICS__;
			frames.sort((a, b) => a - b);
			return {
				gpu: gpu ? gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL) : "unknown",
				initial,
				final: read(),
				msaa: gl.getParameter(gl.SAMPLES),
				frames: frames.length,
				median: frames[Math.floor(frames.length * 0.5)],
				p95: frames[Math.floor(frames.length * 0.95)],
				calls: diag.renderer.calls,
				triangles: diag.renderer.triangles,
				misses: g.run.misses,
			};
		}, quick);
		await p.close();
		console.log(name, result.initial, result.final, result.frames, result.median, result.p95, result.misses, errors);
		summary.push({ name, width, height, mode, dpr, browser: browser.version(), ...result, errors });
		await writeFile(folder + "/measurements.json", JSON.stringify(summary, null, 2));
		if (errors.length || result.misses || result.frames < 5) process.exitCode = 1;
		if (quick && width === 390) break;
	}
} finally {
	await browser.close();
}
