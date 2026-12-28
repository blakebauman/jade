import R from "@dimforge/rapier2d-compat";
import {
	CircleHelp,
	createIcons,
	Eraser,
	FolderOpen,
	Gauge,
	Hand,
	Link2,
	Maximize,
	OctagonAlert,
	Orbit,
	Pause,
	Play,
	RotateCcw,
	Volume2,
	VolumeX,
} from "lucide";
import * as T from "three";
import "@fontsource/barlow-condensed/900-italic.css";
import "@fontsource/barlow-condensed/800-italic.css";
import "@fontsource-variable/space-grotesk";
import doctor from "./assets/doctor.webp?url";
import { parseBuild, restore, snapshot } from "./build";
import { experiments } from "./experiments";
import { Effects } from "./fx";
import { Game } from "./game";
import { model, modelsReady } from "./models";
import { drawPlan } from "./plan";
import { makeRoom } from "./room";
import shell from "./shell.html?raw";
import css from "./style.css?inline";

const ready = Promise.all([R.init(), modelsReady]);
export interface LabControls {
	help: () => void;
	setMuted: (muted: boolean) => void;
	/** Holds the chamber still while the app's menu is over it; the lab's own pause (build mode) is left as it was. */
	hold: (held: boolean) => void;
	/** Clears the chamber for a new score. The blueprint and best score stay. */
	reset: () => void;
}
interface Profile {
	bestKey: string;
	buildKey: string;
	onScore: (score: number, combo: number) => void;
	onReady: (controls: LabControls) => void;
}
export async function mountLab(host: HTMLElement, signal: AbortSignal, profile?: Profile) {
	await ready;
	if (signal.aborted) return;
	// Keep the standalone canvas directly accessible to the renderer inspector.
	const container = profile ? (host.shadowRoot ?? host.attachShadow({ mode: "open" })) : host;
	const root = document.createElement("div");
	root.className = profile ? "embedded" : "standalone";
	root.innerHTML = shell.replaceAll("__avatar__", doctor);
	const style = document.createElement("style");
	style.textContent = profile ? css : css.replaceAll(":host", "#lab");
	container.replaceChildren(style, root);
	const el = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
	const canvas = root.querySelector("canvas")!;
	const dialog = root.querySelector("dialog")!;
	const bestKey = profile?.bestKey ?? "havocBest";
	const inspecting = !profile && new URLSearchParams(location.search).has("inspect");
	const buildKey = profile?.buildKey ?? "havocBuild";
	let active = false;
	let saved = 0;
	try {
		saved = Number(localStorage.getItem(bestKey)) || 0;
	} catch {}
	const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
	const scene = new T.Scene(),
		camera = new T.OrthographicCamera(-12, 12, 12, -2, 0.1, 80);
	camera.position.z = 30;
	function lights(world: T.Scene) {
		const key = new T.DirectionalLight(0xfffaff, 2.5);
		key.position.set(-4, 8, 6);
		world.add(key, new T.HemisphereLight(0xe2faff, 0x91a1bd, 2));
	}
	lights(scene);
	makeRoom(scene, signal);
	const effects = new Effects(scene);
	const game = new Game(scene, effects.emit);
	const icons = {
		FolderOpen,
		Pause,
		Play,
		Hand,
		Link2,
		Eraser,
		Volume2,
		VolumeX,
		Maximize,
		CircleHelp,
		RotateCcw,
		Orbit,
		Gauge,
		OctagonAlert,
	};
	function refresh() {
		createIcons({ icons, root });
	}
	let paused = false,
		speed = 1,
		tool = "grab",
		best = saved;
	let timer = 0;
	function tell(message = "") {
		clearTimeout(timer);
		const label = el("notice");
		label.textContent = message || (paused ? "Paused · Build mode" : "");
		if (message) timer = window.setTimeout(() => tell(), 2200);
	}
	function button(parent: string, id: string, title: string, html: string, click: () => void) {
		const b = document.createElement("button");
		b.type = "button";
		b.title = title;
		b.id = id;
		b.setAttribute("aria-label", title);
		b.innerHTML = html;
		b.onclick = () => {
			effects.sound("click");
			click();
			b.blur();
		};
		el(parent).appendChild(b);
		return b;
	}
	function icon(name: string) {
		return `<i data-lucide="${name}"></i>`;
	}
	function pause() {
		paused = !paused;
		el("pause").innerHTML = icon(paused ? "play" : "pause");
		el("pause").title = paused ? "Resume" : "Pause";
		el("pause").setAttribute("aria-label", el("pause").title);
		refresh();
		tell();
	}
	button("time", "pause", "Pause", icon("pause"), pause);
	button("time", "speed", "Change simulation speed", `${icon("gauge")}1×`, () => {
		active = true;
		speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1;
		el("speed").innerHTML = `${icon("gauge") + speed}×`;
		refresh();
	});
	button("time", "gravity", "Toggle gravity", icon("orbit"), () => {
		active = true;
		game.world.gravity.y = game.world.gravity.y ? 0 : -16;
		for (const p of game.parts.values()) p.body.wakeUp();
		el("gravity").setAttribute("aria-pressed", String(!game.world.gravity.y));
		tell(game.world.gravity.y ? "Gravity restored" : "Zero gravity");
	});
	button("time", "reset", "Reset chamber", icon("rotate-ccw"), reset);
	const plans = root.querySelector<HTMLDialogElement>("#plans")!;
	const drawing = root.querySelector<HTMLCanvasElement>("#drawing")!;
	const planKey = `${buildKey}.blueprint`;
	let blueprint: ReturnType<typeof parseBuild>;
	let replacing = false;
	const loadPlan = button("actions", "load-plan", "Rebuild from blueprint", "Rebuild from blueprint", () => {
		if (!blueprint) return;
		plans.close();
		loadChamber(blueprint);
		saveBuild();
		tell("Rebuilt · Press play");
	});
	const savePlan = button("actions", "save-plan", "Save blueprint", "Save blueprint", () => {
		if (blueprint && !replacing) {
			replacing = true;
			el("details").textContent = "Replace your saved blueprint with the current chamber?";
			savePlan.textContent = "Yes, replace blueprint";
			savePlan.setAttribute("aria-label", savePlan.textContent);
			loadPlan.hidden = true;
			el("examples").hidden = true;
			return;
		}
		try {
			const data = snapshot(game, speed);
			data.score = data.combo = 0;
			if (!inspecting) localStorage.setItem(planKey, JSON.stringify(data));
			blueprint = data;
			plans.close();
			tell("Blueprint saved");
		} catch {
			el("details").textContent = "Couldn’t save. Check your browser storage.";
		}
	});
	button("actions", "examples", "Try an experiment", "Try an experiment", () => {
		el("actions").hidden = true;
		el("experiments").hidden = false;
		drawing.hidden = true;
		el("plan-title").textContent = "Experiments";
		el("details").textContent = "Pick a setup to replace your chamber. Your saved blueprint stays safe.";
		el("rover").focus();
	});
	button("actions", "cancel", "Back to chamber", "Back to chamber", () => plans.close());
	button("time", "blueprints", "Blueprint", icon("folder-open"), () => {
		showBlueprint();
		plans.showModal();
		if (blueprint) loadPlan.focus();
	});
	function showBlueprint() {
		el("plan-title").textContent = "Blueprint";
		el("actions").hidden = el("examples").hidden = false;
		el("experiments").hidden = true;
		replacing = false;
		try {
			if (!inspecting) blueprint = parseBuild(localStorage.getItem(planKey) ?? "null");
		} catch {
			blueprint = undefined;
		}
		loadPlan.hidden = drawing.hidden = !blueprint;
		savePlan.textContent = blueprint ? "Replace blueprint" : "Save blueprint";
		savePlan.setAttribute("aria-label", savePlan.textContent);
		el("details").textContent = blueprint
			? "Rebuild replaces your chamber and starts a new score."
			: "Save this setup on this device to try it again after a blast. Reset keeps your blueprint.";
		if (blueprint) drawPlan(drawing, blueprint);
	}
	function toggleSound() {
		effects.unlock();

		effects.muted = !effects.muted;
		el("sound").innerHTML = icon(effects.muted ? "volume-x" : "volume-2");
		refresh();
	}
	function help() {
		el("best").textContent = `Best score · ${best}`;
		dialog.showModal();
	}
	if (!profile) {
		button("options", "sound", "Toggle sound", icon("volume-2"), toggleSound);
		button("options", "help", "Lab manual", icon("circle-help"), help);

		button("options", "full", "Fullscreen", icon("maximize"), async () => {
			if (document.fullscreenElement) await document.exitFullscreen();
			else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
			else tell("Fullscreen unavailable");
		});
	}
	el("close").onclick = () => dialog.close();
	const thumb = new T.Scene(),
		portrait = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 15);
	portrait.position.z = 5;
	renderer.setSize(128, 128, false);
	function image(name: string) {
		thumb.clear();
		lights(thumb);
		const m = model(name === "bot" ? "head" : name);
		thumb.add(m);
		m.rotation.set(0.18, -0.33, name === "beam" ? 0.48 : -0.08);
		const box = new T.Box3().setFromObject(m).getSize(new T.Vector3());
		m.scale.setScalar(1.82 / Math.max(box.x, box.y));
		renderer.render(thumb, portrait);
		return `<img alt="" src="${canvas.toDataURL()}">`;
	}
	function select(name: string) {
		tool = name;
		game.first = undefined;
		for (const b of el("tools").children) b.setAttribute("aria-pressed", String(b.id === name));
		canvas.style.cursor = tool === "grab" ? "grab" : "crosshair";
		tell(
			name === "link"
				? "Select two parts to connect"
				: name === "erase"
					? "Tap an object to remove"
					: name === "grab"
						? ""
						: `Tap chamber to place ${name}`,
		);
	}
	for (const [id, label, symbol] of [
		["grab", "Grab", "hand"],
		["bot", "Bot"],
		["crate", "Crate"],
		["barrel", "Barrel"],
		["beam", "Beam"],
		["wheel", "Wheel"],
		["spring", "Pad"],
		["bomb", "Bomb"],
		["link", "Link", "link-2"],
		["erase", "Erase", "eraser"],
	] as const) {
		button("tools", id, label, (symbol ? icon(symbol) : image(id)) + label, () => select(id));
	}
	for (const experiment of experiments) {
		const { id, name, description, icon } = experiment;
		const thumbnail = el(icon).querySelector("img")!.outerHTML;
		const choice = button("experiments", id, name, `${thumbnail}<span>${name}<span id="${id}-hint">${description}</span></span>`, () => {
			plans.close();
			game.clear();
			experiment.build(game);
			game.crane.position.y = game.height + 4;
			game.sync(0);
			prepareChamber(1);
			saveBuild();
			tell(`${name} · Press play`);
		});
		choice.setAttribute("aria-describedby", `${id}-hint`);
	}
	button("experiments", "back-plan", "Back to blueprint", "Back to blueprint", () => {
		showBlueprint();
		el("examples").focus();
	});
	refresh();
	let scale = 1,
		floor = 0;
	function resize() {
		const w = innerWidth,
			h = innerHeight;
		renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
		renderer.setSize(w, h);
		const mobile = w <= 710 && h > w;
		const toolbar = el("time").getBoundingClientRect();
		const ceiling = profile ? Math.max(70, toolbar.bottom + 4) : mobile ? 114 : 60;
		const dock = el("tools").getBoundingClientRect();
		floor = dock.top - Math.min(55, h * 0.064);
		scale = Math.min(w / (mobile ? 19 : 24), (floor - (mobile ? 120 : 54)) / 9);
		camera.left = -w / 2 / scale;
		camera.right = -camera.left;
		camera.top = floor / scale;
		camera.bottom = (floor - h) / scale;
		camera.updateProjectionMatrix();
		scene.getObjectByName("Test chamber 03")!.scale.set(w / 24 / scale, camera.top / 10.5, 1);
		game.bounds(camera.right - 0.06, (floor - ceiling) / scale);
	}
	function reset() {
		if (paused) pause();
		active = false;
		if (!inspecting) {
			try {
				localStorage.removeItem(buildKey);
			} catch {}
		}
		game.reset();
		effects.update(2);
		speed = 1;
		el("speed").innerHTML = `${icon("gauge")}1×`;
		refresh();
		el("gravity").setAttribute("aria-pressed", "false");
		select("grab");
	}
	resize();
	let restored: ReturnType<typeof parseBuild>;
	if (!inspecting) {
		try {
			const raw = localStorage.getItem(buildKey);
			if (raw) restored = parseBuild(raw);
		} catch {
			/* Storage may be unavailable or contain a damaged build. */
		}
	}
	function loadChamber(data: ReturnType<typeof snapshot>) {
		prepareChamber(restore(game, data));
	}
	function prepareChamber(rate: number) {
		active = true;
		speed = rate;
		effects.update(2);
		el("speed").innerHTML = `${icon("gauge") + speed}×`;
		el("gravity").setAttribute("aria-pressed", String(!game.world.gravity.y));
		select("grab");
		if (!paused) pause();
		else refresh();
	}
	if (restored) {
		loadChamber(restored);
		tell("Build restored · Press play");
	} else reset();
	function saveBuild() {
		if (!active || inspecting) return;
		try {
			localStorage.setItem(buildKey, JSON.stringify(snapshot(game, speed)));
		} catch {
			tell("Couldn’t save this build");
		}
	}
	window.addEventListener("pagehide", saveBuild, { signal });
	document.addEventListener(
		"visibilitychange",
		() => {
			if (document.hidden) saveBuild();
		},
		{ signal },
	);
	window.addEventListener("resize", resize, { signal });
	root.addEventListener("pointerdown", () => effects.unlock(), { capture: true, signal });
	const point = (e: PointerEvent) => ({
		x: T.MathUtils.clamp((e.clientX - innerWidth / 2) / scale, -game.width + 0.5, game.width - 0.5),
		y: T.MathUtils.clamp((floor - e.clientY) / scale, 0.23, game.height - 0.5),
	});
	canvas.onpointerdown = (e) => {
		if (!e.isPrimary) return;
		const pos = point(e),
			part = game.pick(pos);
		if (!part && ["grab", "erase", "link"].includes(tool)) return;
		active = true;
		if (tool === "grab") {
			if (!part) return;
			if (game.held?.id === part.id) game.release();
			game.drag = part;
			game.target = pos;
			canvas.setPointerCapture(e.pointerId);
		} else if (tool === "erase") {
			if (part) game.remove(part);
		} else if (tool === "link") {
			if (part) {
				game.link(part);
				tell(game.first ? "Select the second part" : "");
				effects.emit("add", pos);
			}
		} else {
			pos.y = T.MathUtils.clamp(
				pos.y,
				tool === "bot" ? 1.2 : tool === "barrel" ? 0.73 : tool === "crate" ? 0.68 : 0.23,
				game.height - (tool === "bot" ? 1.15 : 0.7),
			);
			if (game.spawn(tool, pos.x, pos.y)) effects.emit("add", pos);
			else tell("Chamber full · Erase some parts");
		}
	};
	canvas.onpointermove = (e) => {
		if (!game.drag || !e.isPrimary) return;
		game.move(point(e), paused);
	};
	canvas.onlostpointercapture = () => {
		game.drag = undefined;
	};
	window.addEventListener(
		"blur",
		() => {
			game.drag = undefined;
		},
		{ signal },
	);
	function fire() {
		if (paused) pause();
		active = true;
		game.detonate();
	}
	el("blast").onclick = () => {
		fire();
		el("blast").blur();
	};
	window.addEventListener(
		"keydown",
		(e) => {
			if (dialog.open || plans.open || e.repeat || e.composedPath()[0] instanceof HTMLButtonElement || host.closest("[inert]")) return;
			effects.unlock();
			if (e.code === "Space") pause();
			if (e.code === "KeyD") fire();
			if (e.code === "Escape") select("grab");
		},
		{ signal },
	);
	let frozen = false;
	let held = false;
	if (inspecting) {
		Object.assign(window, {
			__THREE_GAME_TEST_HOOKS__: {
				setPausedForScreenshot(v: boolean) {
					frozen = v;
				},
				setState(state: string) {
					if (!["active-play", "stress"].includes(state)) throw Error("Unknown state");
					reset();
					if (state === "stress")
						for (let i = 0; i < 28; i++) game.spawn(i % 2 ? "crate" : "wheel", (i % 7) * 2 - 6, 4 + Math.floor(i / 7) * 1.5);
					for (let i = 0; i < 60; i++) game.step();
					return { state };
				},
			},
		});
	}
	let last = performance.now(),
		acc = 0,
		frames = 0;
	let frameId = 0,
		previousScore = -1,
		previousCombo = -1;
	function frame(now: number) {
		const dt = Math.min(0.07, (now - last) / 1000);
		last = now;
		const delta = paused || dialog.open || plans.open || frozen || held ? 0 : dt * speed;
		acc += delta;
		while (acc >= game.world.timestep) {
			game.step();
			acc -= game.world.timestep;
		}
		game.sync(delta);
		effects.update(delta);
		camera.position.x = effects.shake * Math.sin(now * 0.09) * 0.55;
		renderer.render(scene, camera);
		if (previousScore !== game.score || previousCombo !== game.combo) {
			previousScore = game.score;
			previousCombo = game.combo;
			profile?.onScore(game.score, game.combo);
			root.querySelector("strong")!.textContent = String(game.score).padStart(6, "0");
			if (game.score > best) {
				best = game.score;
				try {
					localStorage.setItem(bestKey, String(best));
				} catch {}
			}
			el("combo").textContent = game.combo > 1 ? `×${game.combo} COMBO` : "";
		}
		frames++;
		frameId = requestAnimationFrame(frame);
	}
	if (!profile || import.meta.env.DEV)
		Object.assign(window, {
			__THREE_GAME_DIAGNOSTICS__: {
				get renderer() {
					return { ...renderer.info.render, ...renderer.info.memory };
				},
				get state() {
					return {
						frames,
						score: game.score,
						paused,
						speed,
						links: game.links.length,
						beamX: [...game.parts.values()].find((p) => p.kind === "beam")?.body.translation().x,
						physics: { bodies: game.parts.size, engine: "rapier", timestep: game.world.timestep },
						audio: effects.audio?.state,
						decoded: !!effects.sample,
						held: !!game.held,
						gravity: game.world.gravity.y,
						extent: [game.width, game.height],
						escaped: [...game.parts.values()].some(({ body }) => {
							const p = body.translation();
							return !(Math.abs(p.x) <= game.width + 0.5 && p.y >= -0.5 && p.y <= game.height + 0.5);
						}),
						muted: effects.muted,
					};
				},
			},
		});
	frameId = requestAnimationFrame(frame);
	profile?.onReady({
		help,
		reset,
		setMuted: (m) => {
			effects.muted = m;
		},
		hold: (h) => {
			held = h;
		},
	});
	signal.addEventListener(
		"abort",
		() => {
			saveBuild();
			cancelAnimationFrame(frameId);
			clearTimeout(timer);
			dialog.close();
			plans.close();
			game.queue.free();
			game.world.free();
			void effects.audio?.close();
			effects.texture.dispose();
			scene.traverse((obj) => {
				if (obj instanceof T.InstancedMesh) obj.dispose();
				if (obj instanceof T.Mesh || obj instanceof T.Sprite) {
					obj.geometry.dispose();
					obj.material.dispose();
				}
			});
			renderer.dispose();
			renderer.forceContextLoss();
			container.replaceChildren();
			if (!profile || import.meta.env.DEV) Reflect.deleteProperty(window, "__THREE_GAME_DIAGNOSTICS__");
		},
		{ once: true },
	);
}
