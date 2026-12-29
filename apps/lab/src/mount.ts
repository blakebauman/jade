import R from "@dimforge/rapier2d-compat";
import {
	CircleHelp,
	Copy,
	createIcons,
	Eraser,
	FolderOpen,
	Gauge,
	Hammer,
	Hand,
	Link2,
	Maximize,
	OctagonAlert,
	Orbit,
	Pause,
	Play,
	RotateCcw,
	RotateCw,
	Scissors,
	Undo2,
	Volume2,
	VolumeX,
	Wrench,
} from "lucide";
import * as T from "three";
import { wake } from "./combat";
import { type Floor, floors, isFloor, swatch } from "./floors";
import { equip, gear } from "./living";
import { gearError } from "./windigo";
import { actions, toy, toys } from "./workshop";
import "@fontsource/barlow-condensed/900-italic.css";
import "@fontsource/barlow-condensed/800-italic.css";
import "@fontsource-variable/space-grotesk";
import doctor from "./assets/doctor.webp?url";
import logo from "./assets/havoc.webp";
import { parseBuild, restore, snapshot } from "./build";
import { isCharacter, portraitUrl } from "./characters";
import { experiments } from "./experiments";
import { Effects } from "./fx";
import { Game } from "./game";
import { library } from "./library";
import { model, modelsReady } from "./models";
import { makeRoom } from "./room";
import shell from "./shell.html?raw";
import css from "./style.css?inline";

const ready = Promise.all([R.init(), modelsReady]);
export interface LabControls {
	help: () => void;
	setMuted: (muted: boolean) => void;
	hold: (held: boolean) => void;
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
	root.innerHTML = shell.replace("__logo__", logo).replaceAll("__avatar__", doctor);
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
	const room = makeRoom(scene, signal);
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
		Copy,
		Wrench,
		Hammer,
		Scissors,
		RotateCw,
		RotateCcw,
		Undo2,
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
		grid.hidden = !paused || !snapping;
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
	const slots = el("slots");
	const book = library(slots, buildKey, inspecting, showBlueprint);
	const planName = root.querySelector<HTMLInputElement>("#plan-name")!;
	let blueprint: ReturnType<typeof book.read>;
	let mode: "browse" | "replace" | "rename" | "delete" = "browse";
	function label(b: HTMLButtonElement, text: string) {
		b.title = text;
		b.textContent = text;
		b.setAttribute("aria-label", text);
	}
	const loadPlan = button("actions", "load-plan", "Rebuild from blueprint", "Rebuild from blueprint", () => {
		if (!blueprint) return;
		plans.close();
		loadChamber(blueprint);
		saveBuild();
		tell("Rebuilt · Press play");
	});
	const savePlan = button("actions", "save-plan", "Save blueprint", "Save blueprint", () => {
		if (blueprint && mode === "browse") {
			confirmPlan("replace", "Replace this blueprint with the current chamber?", "Yes, replace blueprint");
			return;
		}
		try {
			if (mode === "delete") {
				book.write();
				showBlueprint();
				el("details").textContent = `Slot ${book.number} cleared. Your chamber hasn't changed.`;
				return;
			}
			const data = mode === "rename" && blueprint ? blueprint : snapshot(game, speed);
			const name = planName.value.trim();
			book.write({ ...data, name, score: 0, combo: 0 });
			if (mode === "rename") {
				showBlueprint();
				return;
			}
			plans.close();
			tell(`Blueprint saved · Slot ${book.number}`);
		} catch {
			el("details").textContent = "Couldn’t save. Check your browser storage.";
		}
	});
	planName.onkeydown = (e) => {
		if (e.key === "Enter" && !e.isComposing && !e.repeat) {
			e.preventDefault();
			savePlan.click();
		}
	};
	const renamePlan = button("actions", "rename-plan", "Rename", "Rename", () => {
		confirmPlan("rename", "Choose a name for this blueprint.", "Save name");
		planName.focus();
		planName.select();
	});
	const deletePlan = button("actions", "delete-plan", "Delete", "Delete", () => {
		confirmPlan("delete", `Delete the blueprint in slot ${book.number}? This can't be undone.`, "Yes, delete blueprint");
	});
	function confirmPlan(next: Exclude<typeof mode, "browse">, question: string, answer: string) {
		mode = next;
		el("details").textContent = question;
		label(savePlan, answer);
		loadPlan.hidden = renamePlan.hidden = deletePlan.hidden = el("examples").hidden = true;
		planName.hidden = mode === "delete";
		label(cancelPlan, "Cancel");
	}
	button("actions", "examples", "Try an experiment", "Try an experiment", () => {
		el("actions").hidden = true;
		el("experiments").hidden = false;
		slots.hidden = planName.hidden = true;
		el("plan-title").textContent = "Experiments";
		el("details").textContent = "Pick a setup to replace your chamber. Your saved blueprints stay safe.";
		el(experiments[0]!.id).focus();
	});
	const cancelPlan = button("actions", "cancel", "Back to chamber", "Back to chamber", () => {
		if (mode === "browse" || mode === "replace") plans.close();
		else showBlueprint();
	});
	button("time", "blueprints", "Blueprint", icon("folder-open"), () => {
		showBlueprint();
		plans.showModal();
		el(`slot-${book.number}`).focus();
	});
	// The last manual blast is reversible within this chamber. Keep it out of
	// storage so loading a different build or profile never brings it back.
	let beforeBlast: ReturnType<typeof snapshot> | undefined;
	const rewind = button("time", "rewind", "Undo detonation", icon("undo-2"), undoBlast);
	rewind.setAttribute("aria-keyshortcuts", "R");
	function clearRewind() {
		beforeBlast = undefined;
		rewind.disabled = true;
	}
	function undoBlast() {
		if (!beforeBlast) return;
		loadChamber(beforeBlast);
		saveBuild();
		tell("Blast undone · Press play");
	}
	function showBlueprint() {
		el("plan-title").textContent = "Blueprints";
		slots.hidden = el("actions").hidden = el("examples").hidden = false;
		el("experiments").hidden = true;
		mode = "browse";
		blueprint = book.read();
		planName.value = typeof blueprint?.name === "string" ? blueprint.name.slice(0, 24) : "";
		planName.hidden = !!blueprint;
		loadPlan.hidden = renamePlan.hidden = deletePlan.hidden = !blueprint;
		label(savePlan, blueprint ? "Replace blueprint" : "Save blueprint");
		label(cancelPlan, "Back to chamber");
		el("details").textContent = blueprint
			? `Slot ${book.number} · ${blueprint.kinds.length} ${blueprint.kinds.length === 1 ? "part" : "parts"}. Rebuild starts paused with zero points.`
			: `Save the current chamber in slot ${book.number} on this device.`;
	}
	function toggleSound() {
		effects.unlock();

		effects.muted = !effects.muted;
		if (!profile) el("sound").innerHTML = icon(effects.muted ? "volume-x" : "volume-2");
		refresh();
		return effects.muted;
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
	const floorKey = `${buildKey}.floor`;
	let selectedFloor: Floor = "deck";
	let copiedFloor: Floor | undefined;
	function image(name: string) {
		if (name === "floor") return swatch(selectedFloor);
		if (isCharacter(name)) return `<img alt="" src="${portraitUrl(name)}">`;
		thumb.clear();
		lights(thumb);
		const m = model(name === "bot" ? "head" : name, true);
		thumb.add(m);
		if (name === "fan") m.remove(m.getObjectByName("airflow")!);
		m.rotation.set(0.18, -0.33, name === "beam" ? 0.48 : -0.08);
		const box = new T.Box3().setFromObject(m).getSize(new T.Vector3());
		m.scale.setScalar(1.82 / Math.max(box.x, box.y));
		renderer.render(thumb, portrait);
		m.traverse((o) => {
			if (o instanceof T.Mesh) o.geometry.dispose();
		});
		return `<img alt="" src="${canvas.toDataURL()}">`;
	}
	let placementAngle = 0;
	function select(name: string, copy?: Floor) {
		copiedFloor = copy;
		placementAngle = 0;
		tool = name;
		game.first = undefined;
		for (const b of el("tools").children) b.setAttribute("aria-pressed", String(b.id === name));
		const extra = toy(name);
		const action = actions[name as keyof typeof actions];
		opener.setAttribute("aria-pressed", String(!!extra || !!action));
		if (copy) opener.innerHTML = `${swatch(copy)}Floor`;
		else if (extra || action) opener.innerHTML = el(name).innerHTML;
		else opener.innerHTML = `${icon("wrench")}Tools`;
		refresh();
		for (const b of root.querySelectorAll("#extras button,#actions-extra button,#gear button"))
			b.setAttribute("aria-pressed", String(b.id === name));
		canvas.style.cursor = tool === "grab" ? "grab" : "crosshair";
		if (action || extra) {
			tell(action ? action[1] : extra![3]);
			return;
		}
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
		["fan", "Fan"],
		["ball", "Ball"],
		["bomb", "Bomb"],
		["link", "Link", "link-2"],
		["erase", "Erase", "eraser"],
	] as const) {
		button("tools", id, label, (symbol ? icon(symbol) : image(id)) + label, () => select(id));
	}
	const grid = el("grid");
	let snapping = false;
	const snap = el("snap");
	snap.onclick = () => {
		snapping = !snapping;
		snap.setAttribute("aria-pressed", String(snapping));
		if (snapping && !paused) pause();
		grid.hidden = !snapping || !paused;
	};
	const workshop = root.querySelector<HTMLDialogElement>("#workshop")!;
	const opener = button("dock", "toolbox", "Tools", `${icon("wrench")}Tools`, () => workshop.showModal());
	opener.setAttribute("aria-haspopup", "dialog");
	el("done").onclick = () => workshop.close();
	for (const [id, [label], symbol] of [
		["copy", actions.copy, "copy"],
		["turn", actions.turn, "rotate-cw"],
		["hammer", actions.hammer, "hammer"],
		["snip", actions.snip, "scissors"],
	] as const) {
		button("actions-extra", id, label, icon(symbol) + label, () => {
			workshop.close();
			select(id);
		});
	}
	for (const item of [...gear.slice(1), gear[0]]) {
		const id = `wear_${item}` as const;
		const [label, hint] = actions[id];
		const choice = button(
			"gear",
			id,
			item === "bare" ? "Remove gear" : `Equip ${label}${item === "mallet" ? "" : " sword"}`,
			(item === "bare" ? icon("undo-2") : image(item)) + label,
			() => {
				workshop.close();
				select(id);
			},
		);
		choice.setAttribute("aria-description", hint);
	}
	for (const [id, [label, , , hint]] of Object.entries(toys)) {
		const choice = button("extras", id, label, image(id) + label, () => {
			workshop.close();
			select(id);
		});
		if (isCharacter(id)) choice.classList.add("character");
		choice.title = hint;
		choice.setAttribute("aria-description", hint);
	}
	function changeFloor(style: Floor) {
		selectedFloor = style;
		room.changeFloor(style);
		for (const b of el("floors").children) b.setAttribute("aria-pressed", String(b.id === `floor-${style}`));
		el("floor").innerHTML = `${swatch(style)}Floor`;
		if (tool === "floor") select("floor");
	}
	for (const style of floors) {
		const label = style[0]!.toUpperCase() + style.slice(1);
		button("floors", `floor-${style}`, `${label} floor`, swatch(style) + label, () => {
			changeFloor(style);
			if (!inspecting) {
				try {
					localStorage.setItem(floorKey, style);
				} catch {}
			}
			workshop.close();
		});
	}
	try {
		const savedFloor = !inspecting && localStorage.getItem(floorKey);
		if (isFloor(savedFloor)) selectedFloor = savedFloor;
	} catch {}
	changeFloor(selectedFloor);
	const sceneKey = `${buildKey}.scene`;
	function backdrop(name: string, photo?: HTMLImageElement) {
		room.changeScene(name, photo);
		for (const b of el("scenes").children) b.setAttribute("aria-pressed", String(b.id === `scene-${name}`));
		if (!inspecting && !photo) {
			try {
				localStorage.setItem(sceneKey, name);
			} catch {}
		}
	}
	const file = root.querySelector<HTMLInputElement>("#photo")!;
	for (const [name, label] of [
		["lab", "Lab"],
		["forest", "Forest"],
		["orbit", "Orbit"],
		["picture", "Photo"],
	] as const) {
		button("scenes", `scene-${name}`, label, label, () => {
			if (name === "picture") {
				file.click();
				return;
			}
			backdrop(name);
			workshop.close();
		});
	}
	let initial = "lab";
	try {
		if (!inspecting) initial = localStorage.getItem(sceneKey) ?? "lab";
	} catch {}

	file.onchange = async () => {
		const photo = file.files?.[0];
		if (!photo) return;
		file.value = "";
		const note = el("photo-note");
		if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type) || photo.size > 12 * 1024 * 1024) {
			note.textContent = "Choose a JPG, PNG or WebP up to 12 MB.";
			return;
		}
		const src = URL.createObjectURL(photo);
		try {
			const img = new Image();
			img.src = src;
			await img.decode();
			if (signal.aborted || !workshop.open) return;
			backdrop("picture", img);
			note.textContent = "Photo active until you leave or change scenes.";
			workshop.close();
		} catch {
			note.textContent = "Couldn’t open this photo. Try another.";
		} finally {
			URL.revokeObjectURL(src);
		}
	};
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
		room.resize(w, floor);
		scale = Math.min(w / (mobile ? 19 : 24), (floor - (mobile ? 120 : 54)) / 9);
		camera.left = -w / 2 / scale;
		camera.right = -camera.left;
		camera.top = floor / scale;
		camera.bottom = (floor - h) / scale;
		camera.updateProjectionMatrix();
		scene.getObjectByName("Test chamber 03")!.scale.set(w / 24 / scale, camera.top / 10.5, 1);
		game.bounds(camera.right - 0.06, (floor - ceiling) / scale);
		grid.style.setProperty("--offset", `${scale / 4}px`);
		grid.style.top = `${ceiling}px`;
		grid.style.height = `${floor - ceiling}px`;
		grid.style.backgroundSize = `${scale / 2}px ${scale / 2}px`;
	}
	function reset() {
		clearRewind();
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
	backdrop(["forest", "orbit"].includes(initial) ? initial : "lab");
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
		clearRewind();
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
	function align(pos: { x: number; y: number }) {
		if (!snapping || !paused) return pos;
		return { x: Math.round(pos.x * 2) / 2, y: Math.round(pos.y * 2) / 2 };
	}
	canvas.onpointerdown = (e) => {
		if (!e.isPrimary) return;
		const pos = point(e),
			part = game.pick(pos);
		if (Object.hasOwn(actions, tool)) {
			if (!part) {
				tell("Tap a part");
				return;
			}
			const item = gear.find((g) => tool === `wear_${g}`);
			if (item) {
				if (!equip(game, part, item)) {
					tell("Choose Brick, a bot or Windigo");
					return;
				}
				active = true;
				tell(item === "bare" ? "Gear removed" : "Gear equipped");
				effects.emit("add", pos);
				return;
			}
			if (tool === "copy") {
				const bot = ["head", "torso", "leg", "arm"].includes(part.kind);
				const kind = bot ? "bot" : part.kind;
				select(kind, part.floor);
				placementAngle = bot ? 0 : part.body.rotation();
				tell(`Tap to place copies · ${el(kind).getAttribute("aria-label")}`);
				return;
			}
			active = true;
			tell(game.useTool(tool, part, pos));
			effects.emit("add", pos);
			return;
		}
		if (!part && ["grab", "erase", "link"].includes(tool)) return;
		active = true;
		if (tool === "grab") {
			if (!part) return;
			if (game.held?.id === part.id) game.release();
			wake(part);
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
			const target = game.placement(tool, align(pos), placementAngle);
			if (game.spawn(tool, target.x, target.y, placementAngle, copiedFloor ?? selectedFloor)) effects.emit("add", target);
			else tell("Chamber full · Erase some parts");
		}
	};
	canvas.onpointermove = (e) => {
		if (!game.drag || !e.isPrimary) return;
		game.move(align(point(e)), paused);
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
		beforeBlast = snapshot(game, speed);
		rewind.disabled = false;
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
			if (
				held ||
				dialog.open ||
				workshop.open ||
				plans.open ||
				e.repeat ||
				e.composedPath()[0] instanceof HTMLButtonElement ||
				host.closest("[inert]")
			)
				return;
			effects.unlock();
			if (e.code === "Space") pause();
			if (e.code === "KeyD") fire();
			if (e.code === "KeyR" && !e.ctrlKey && !e.metaKey && !e.altKey) undoBlast();
			if (e.code === "Escape") select("grab");
		},
		{ signal },
	);
	let frozen = false,
		held = false;
	if (inspecting) {
		Object.assign(window, {
			__THREE_GAME_TEST_HOOKS__: {
				setBuild(raw: string) {
					const data = parseBuild(raw);
					if (!data) throw Error("Invalid test build");
					loadChamber(data);
					frozen = true;
				},
				advance(steps: number) {
					if (!frozen) throw Error("Freeze before stepping");
					for (let i = 0; i < steps; i++) {
						game.step();
						effects.update(game.world.timestep);
					}
					game.sync(0);
				},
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
		const delta = paused || dialog.open || workshop.open || plans.open || frozen || held ? 0 : dt * speed;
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
						actors: [...game.parts.values()].flatMap((p) =>
							p.life
								? [
										{
											kind: p.kind,
											gearError: p.kind === "windigo" ? gearError(p.mesh) : undefined,
											angle: p.body.rotation(),
											...p.life,
											...p.body.translation(),
										},
									]
								: [],
						),
						rabbitY: [...game.parts.values()].find((p) => p.kind === "rabbit")?.body.translation().y,
						ballY: [...game.parts.values()].find((p) => p.kind === "ball")?.body.translation().y,
						beamY: [...game.parts.values()].find((p) => p.kind === "beam")?.body.translation().y,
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
		setMuted(m) {
			effects.muted = m;
		},
		hold(h) {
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
			workshop.close();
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
