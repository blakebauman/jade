import "@fontsource-variable/fredoka";
import {
	ArrowRight,
	Ban,
	Bubbles,
	Check,
	createElement,
	Hand,
	Heart,
	Pointer,
	RotateCcw,
	Sparkles,
	Star,
	Undo2,
	Volume2,
	VolumeX,
} from "lucide";
import { createAudio } from "./audio";
import { petRoom } from "./pet";
import petCss from "./pet.css?inline";
import { colours, historyFor, initial } from "./recipe";
import { createScene } from "./scene";
import shell from "./shell.html?raw";
import css from "./style.css?inline";

const images = import.meta.glob<string>("./assets/*.webp", { eager: true, query: "?url", import: "default" });
const image = (name: string) => images[`./assets/${name}.webp`]!;
/** What a kid did, as it happens: finished a squishy, put something on it, or looked after it. */
export type Did = "made" | "wears" | "care";
export interface StudioControls {
	hold: (pause: boolean, quiet: boolean) => void;
	restart: () => void;
	undo: () => void;
}
export function mountStudio(
	host: HTMLElement,
	signal: AbortSignal,
	saveKey?: string,
	onUndo?: (available: boolean) => void,
	onDid?: (did: Did) => void,
): StudioControls {
	const embedded = !!saveKey;
	const container = embedded ? (host.shadowRoot ?? host.attachShadow({ mode: "open" })) : host;
	const root = document.createElement("div");
	root.className = embedded ? "studio embedded" : "studio";
	root.innerHTML = shell.replace("__bowl__", image("bowl"));
	const style = document.createElement("style");
	style.textContent = css + petCss;
	container.appendChild(style);
	container.appendChild(root);
	signal.addEventListener(
		"abort",
		() => {
			root.remove();
			style.remove();
		},
		{ once: true },
	);
	const { render, pick } = createScene(root.querySelector("canvas")!, signal, !embedded);
	const { play, mute, unlock, music } = createAudio(signal);
	const get = (s: string) => root.querySelector<HTMLElement>(s)!;
	const dock = get("section"),
		stage = get("#stage"),
		tool = get("#tool") as HTMLImageElement;
	const dialog = root.querySelector("dialog")!;
	const steps = ["Glue", "Activator", "Stir", "Colour", "Glitter", "Toppings", "Knead"];
	const titles = [
		"Pour glue",
		"Add activator",
		"Stir the mix",
		"Pick a colour",
		"Add glitter",
		"Add toppings",
		"Knead it smooth",
		"Your squishy!",
	];
	const actions = ["Hold to pour", "Hold to add", "Drag to stir", "Next", "Next", "Next", "Rub to knead", "Make another"];
	const choices = [
		["Pink", "Purple", "Blue", "Mint", "Lemon", "Peach"],
		["None", "Silver", "Gold", "Rainbow"],
		["None", "Stars", "Hearts", "Pearls"],
	];
	const state = { ...initial, petting: false, presses: 0, held: false, x: 0, y: 0, dx: 0, dy: 0 };
	const undoButton = root.querySelector<HTMLButtonElement>("#undo")!;
	const history = historyFor(saveKey, state, (available) => {
		undoButton.disabled = !available;
		onUndo?.(available);
	});
	const room = petRoom(root, state, image, { remember: history.remember, play, burst, music, restart, did: (what) => onDid?.(what) });
	function restart() {
		history.remember();
		go(0);
	}
	function undo() {
		if (dialog.open || !history.undo()) return;
		release();
		go(state.step, true, true);
		play("tap");
	}
	let pointer = -1,
		startX = 0,
		startY = 0,
		muted = false;
	const icon = (i: typeof Hand) => createElement(i).outerHTML;
	undoButton.innerHTML = icon(Undo2);
	undoButton.onclick = undo;
	get("#reset").innerHTML = icon(RotateCcw);
	get("#sound").innerHTML = icon(Volume2);
	function toggleSound() {
		unlock();
		muted = !muted;
		mute(muted);
		play("tap");
		get("#sound").innerHTML = icon(muted ? VolumeX : Volume2);
		get("#sound").ariaLabel = muted ? "Unmute" : "Mute";
		return muted;
	}
	get("#sound").onclick = toggleSound;
	function reset() {
		unlock();
		release();
		dialog.showModal();
		play("tap");
	}
	get("#reset").onclick = reset;
	get("#cancel").onclick = () => dialog.close();
	get("#confirm").onclick = () => {
		dialog.close();
		restart();
	};
	function go(step: number, restoring = false, keepSlot = false) {
		release();
		if (!restoring) {
			if (!step) Object.assign(state, initial);
			if (step === 3) state.colour = colours[0]!;
			state.progress = 0;
		}
		state.step = step;
		if (!restoring) history.save();
		root.dataset.step = String(step);
		if (step === 7) {
			root.style.setProperty("--colour", state.colour);
			room.open(keepSlot);
			if (!restoring) {
				onDid?.("made");
				play("done");
				burst();
			}
			return;
		}
		room.close();
		tool.src = step === 2 ? image("spoon") : step === 1 ? image("i1") : image("glue");
		get("ol").innerHTML = steps
			.map(
				(s, i) =>
					`<li ${i === step ? 'aria-current="step"' : ""} class="${i < step ? "done" : i === step ? "current" : ""}"><img alt="" src="${image(`i${i}`)}">${s}${i < step ? icon(Check) : ""}</li>`,
			)
			.join("");
		const options = choices[step - 3];
		const gesture = step < 3 || step === 6;
		const actionIcon = step < 2 ? Pointer : gesture ? Hand : ArrowRight;
		dock.innerHTML = `<div class="title">
 <small>STEP ${step + 1} OF ${steps.length}</small>
 <strong>${titles[step]}</strong>
 ${gesture ? `<progress aria-label="${titles[step]}" max="1" value="${state.progress}"></progress>` : ""}
 </div>${options ? '<div id="choices"></div>' : ""}<button class="action" id="do">${icon(actionIcon)}${actions[step]}</button>`;
		options?.forEach((name, i) => {
			const b = document.createElement("button");
			b.ariaLabel = name;
			b.title = name;
			if (step === 4) b.innerHTML = icon(i === 0 ? Ban : Sparkles);
			if (step === 5) b.innerHTML = icon([Ban, Star, Heart, Bubbles][i]!);
			if (step === 3) b.style.background = colours[i]!;
			b.ariaPressed = String(i === (step === 3 ? colours.indexOf(state.colour) : step === 4 ? state.glitter : state.topping));
			b.onclick = () => {
				if (b.ariaPressed === "true") return;
				history.remember();
				for (const item of get("#choices").children) item.ariaPressed = String(b === item);
				if (step === 3) state.colour = colours[i]!;
				else if (step === 4) state.glitter = i;
				else state.topping = i;
				play("sparkle");
				burst();
			};
			get("#choices").appendChild(b);
		});
		if (options)
			get("#do").onclick = () => {
				history.remember();
				go(step + 1);
			};
		if (!restoring && step) {
			play("pop");
			burst();
		}
	}
	function burst() {
		for (let i = 0; i < 15; i++) {
			const a = i * 2.4;
			const star = document.createElement("i");
			star.textContent = i % 2 ? "✦" : "♥";
			stage.appendChild(star);
			star.animate(
				[
					{ transform: "scale(0)" },
					{ opacity: 1, offset: 0.5 },
					{ transform: `translate(${Math.cos(a) * 33}cqw,${Math.sin(a) * 26}cqw) rotate(110deg)`, opacity: 0 },
				],
				{ duration: 650 + i * 21, easing: "ease-out" },
			).onfinish = () => star.remove();
		}
	}
	// A short return stroke pets the squishy. Once a pull is long enough
	// to stretch it, dragging back to the centre remains part of that stretch.
	let travel = 0,
		canPet = false;
	function release() {
		state.petting = false;
		canPet = false;
		travel = 0;
		pointer = -1;
		state.held = false;
		state.dx = state.dy = 0;
		stage.classList.remove("held");
	}
	function advance(n: number) {
		state.progress += n;
		const progress = dock.querySelector("progress");
		if (progress) progress.value = state.progress;
		if (state.progress >= 1) go(state.step + 1);
	}
	function begin(id: number, x: number, y: number) {
		if (pointer !== -1 || dialog.open) return;
		const rect = stage.getBoundingClientRect();
		const px = (x - rect.left) / rect.width,
			py = (y - rect.top) / rect.height;
		if (state.step === 7) {
			const point = pick(px, py);
			if (!point) return;
			state.x = point.x;
			state.y = point.y;
			room.wake();
			canPet = state.action === "idle";
		} else {
			history.remember();
			state.x = px - 0.5;
			state.y = py - 0.6;
		}
		pointer = id;
		startX = x;
		startY = y;
		state.held = true;
		state.presses++;
		stage.classList.add("held");
		play(state.step === 0 ? "pour" : state.step === 1 ? "drop" : state.step === 2 ? "stir" : "squish");
		if (state.step === 6) advance(0.09);
	}
	root.addEventListener(
		"pointerdown",
		(e) => {
			unlock();
			const el = e.target as HTMLElement;
			if (
				el.closest(".ball") ||
				e.button ||
				(!stage.contains(el) && !el.closest("#do")) ||
				choices[state.step - 3] ||
				(state.step === 7 && !stage.contains(el))
			)
				return;
			begin(e.pointerId, e.clientX, e.clientY);
		},
		{ signal },
	);
	window.addEventListener(
		"pointermove",
		(e) => {
			if (e.pointerId !== pointer) return;
			const w = stage.clientWidth,
				dx = (e.clientX - startX) / w,
				dy = (e.clientY - startY) / w;
			const distance = Math.hypot(dx - state.dx, dy - state.dy);
			state.dx = dx;
			state.dy = dy;
			if (state.step === 2 || state.step === 6) {
				state.spin += distance * 7;
				play(state.step === 2 ? "stir" : "squish");
				advance(distance * 0.55);
			} else if (state.step === 7) {
				const reach = Math.hypot(dx, dy);
				if (reach > 0.205 || state.action !== "idle") {
					canPet = false;
					state.petting = false;
				}
				if (canPet && !state.petting) {
					travel += distance;
					if (travel > 0.18 && travel - reach > 0.105) {
						state.petting = true;
						room.pet();
					}
				}
				if (!state.petting && reach > 0.095 && distance > 0.005) play("stretch");
			}
		},
		{ signal },
	);
	for (const event of ["pointerup", "pointercancel"])
		window.addEventListener(
			event,
			(e) => {
				if ((e as PointerEvent).pointerId === pointer) release();
			},
			{ signal },
		);
	window.addEventListener("blur", release, { signal });
	window.addEventListener(
		"keydown",
		(e) => {
			if (paused) return;
			const target = e.composedPath()[0] as HTMLElement;
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey && !dialog.open) {
				e.preventDefault();
				undo();
				return;
			}
			unlock();
			if (
				e.code === (embedded ? "KeyT" : "KeyP") &&
				!e.metaKey &&
				!e.ctrlKey &&
				!e.altKey &&
				!e.repeat &&
				state.step === 7 &&
				state.action === "idle" &&
				!dialog.open
			)
				room.pet();
			if (
				e.code === "Space" &&
				!dialog.open &&
				!target.closest("button:not(#do),a,input,textarea") &&
				!choices[state.step - 3] &&
				!(state.step === 7 && target.closest("button"))
			) {
				e.preventDefault();
				if (!e.repeat) begin(-2, innerWidth / 2, innerHeight / 2);
			}
		},
		{ signal },
	);
	window.addEventListener(
		"keyup",
		(e) => {
			if (e.code === "Space" && pointer === -2) release();
		},
		{ signal },
	);
	if (saveKey) {
		signal.addEventListener("abort", history.save, { once: true });
		document.addEventListener(
			"visibilitychange",
			() => {
				if (document.hidden) {
					release();
					history.save();
				}
			},
			{ signal },
		);
	}
	go(state.step, true);
	let last = performance.now(),
		paused = false,
		clock = 0;
	function frame(t: number) {
		const dt = Math.min(0.05, (t - last) / 1000);
		last = t;
		if (!paused && state.held) {
			if (state.step < 2) advance(dt * 0.55);
			else if (pointer === -2 && state.step !== 7) {
				state.spin += dt * 6;
				advance(dt * 0.45);
			}
		}
		if (!paused) {
			clock += dt;
			if (!dialog.open) room.update(dt);
		}
		if (state.step === 2)
			tool.style.transform = `translate(${14 * Math.cos(state.spin)}cqw,${4 * Math.sin(state.spin)}cqw) rotate(${19 + 13 * Math.cos(state.spin)}deg)`;
		else tool.style.transform = "";
		render(state, paused ? 0 : dt, clock, room.ball, room.joy, room.affection);
		raf = requestAnimationFrame(frame);
	}
	let raf = requestAnimationFrame(frame);
	signal.addEventListener(
		"abort",
		() => {
			cancelAnimationFrame(raf);
			dialog.close();
		},
		{ once: true },
	);
	if (import.meta.env.DEV && !embedded)
		Object.assign(window, {
			__THREE_GAME_TEST_HOOKS__: {
				async setState(name: string) {
					if (name === "pour") {
						go(0);
						state.progress = 0.65;
						begin(99, 0, 0);
					} else if (name === "play" || name === "outfit") {
						if (name === "outfit") Object.assign(state, { skin: 3, clothes: 1, hat: 1, glasses: 2, arms: 2, legs: 3 });
						Object.assign(state, { colour: colours[1], glitter: 3, topping: 2 });
						go(7);
						await new Promise((resolve) => setTimeout(resolve, 1350));
					} else throw Error(name);
					return { state: name };
				},
				setPausedForScreenshot(value: boolean) {
					paused = value;
				},
			},
		});

	return {
		restart,
		undo,
		hold(pause, quiet) {
			if (pause) release();
			paused = pause;
			mute(pause || quiet);
			for (const animation of root.getAnimations({ subtree: true })) {
				if (pause) animation.pause();
				else if (animation.playState === "paused") animation.play();
			}
		},
	};
}
