/**
 * Times a big, busy city at each screen size, with the camera moving. Needs the production preview on 4197.
 * A blank page has to manage 60 frames first: a Mac on a low battery holds every page to 30.
 */
import { chromium } from "@playwright/test";

const url = process.env.URL ?? "http://localhost:4197";
const rows = [
	["1080p", 1920, 1080, 1, "auto"],
	["1440p High", 2560, 1440, 1, "high"],
	["4K Ultra", 3840, 2160, 1, "ultra"],
	["ultrawide High", 3440, 1440, 1, "high"],
	["tablet", 1194, 834, 2, "auto", 1, 1],
	["phone up", 390, 780, 3, "auto", 1, 4],
	["phone side", 844, 390, 3, "auto", 1, 4],
	["phone up 6x", 390, 780, 3, "auto", 1, 6],
];
const only = process.argv[2];
for (const [name, w, h, dpr, q, touch, slow] of rows.filter((r) => !only || r[0].includes(only))) {
	const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal", "--ignore-gpu-blocklist"] });
	const c = await b.newContext({
		viewport: { width: w, height: h },
		screen: { width: w, height: h },
		deviceScaleFactor: dpr,
		hasTouch: !!touch,
		isMobile: !!touch,
	});
	const p = await c.newPage();
	const errs = [];
	p.on("pageerror", (e) => errs.push(e.message));
	p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
	await p.goto(`${url}/?qa&seed=7`);
	await p.waitForFunction(() => window.lumen?.game.ready, null, { timeout: 60000 });
	await p.evaluate((q) => {
		window.lumen.game.set({ quality: q });
		window.lumen.state("dense");
	}, q);
	if (slow > 1) await (await c.newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: slow });
	await p.waitForTimeout(3000);
	const r = await p.evaluate(async () => {
		const g = window.lumen.game,
			v = g.view;
		const cpu = [];
		const d = v.draw.bind(v);
		v.draw = (...a) => {
			const t = performance.now();
			d(...a);
			cpu.push(performance.now() - t);
		};
		g.speed = 3;
		window.lumen.clearFrames();
		const t0 = performance.now();
		let peak = 0,
			tris = 0;
		await new Promise((res) => {
			const f = () => {
				const s = (performance.now() - t0) / 1000;
				v.rig.goal.x = Math.sin(s * 0.5) * 12;
				v.rig.goal.turn = 1.95 + s * 0.12;
				v.rig.goal.far = 34 + Math.sin(s * 0.7) * 14;
				const i = window.__THREE_GAME_DIAGNOSTICS__.renderer;
				peak = Math.max(peak, i.calls);
				tris = Math.max(tris, i.triangles);
				s < 9 ? requestAnimationFrame(f) : res();
			};
			f();
		});
		cpu.sort((a, b) => a - b);
		const x = window.__THREE_GAME_DIAGNOSTICS__;
		return {
			...window.lumen.frames(),
			cpu50: cpu[cpu.length >> 1],
			cpu95: cpu[Math.floor(cpu.length * 0.95)],
			calls: peak,
			tris,
			geo: x.renderer.geometries,
			tex: x.renderer.textures,
			drawn: x.drawn,
			buildings: x.buildings,
			people: x.people,
		};
	});
	const f = (n) => n.toFixed(1);
	console.log(
		`${name} | css ${w}x${h}@${dpr} | buffer ${r.drawn.width}x${r.drawn.height} | median ${f(r.median)} p95 ${f(r.p95)} worst ${f(r.worst)} | cpu ${f(r.cpu50)}/${f(r.cpu95)} | calls ${r.calls} tris ${r.tris} geo ${r.geo} tex ${r.tex} | bld ${r.buildings} ppl ${r.people} | errs ${errs.length} ${errs[0] ?? ""}`,
	);
	await b.close();
}
