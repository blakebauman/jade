import { ArrowLeft, Ban, createElement, Plus } from "lucide";

const wardrobe = {
	skin: ["Skin", "pet5", "Jelly", "Pearl", "Stripes", "Spots"],
	clothes: ["Clothes", "wear0", "None", "Overalls", "Sweater", "Party dress"],
	hat: ["Hats", "pet6", "None", "Crown", "Beanie", "Bow"],
	glasses: ["Glasses", "pet7", "None", "Round", "Hearts", "Shades"],
	arms: ["Arms", "wear8", "None", "Mittens", "Paws", "Flippers"],
	legs: ["Legs", "pet8", "None", "Boots", "Trainers", "Slippers"],
} as const;
export const slots = Object.keys(wardrobe) as (keyof typeof wardrobe)[];
export const needs = ["feed", "wash", "sleep", "play"] as const;
type Need = (typeof needs)[number];
type Action = Need | "dance" | "idle";
type Slot = (typeof slots)[number];
export const freshPet = {
	skin: 0,
	clothes: 0,
	hat: 0,
	glasses: 0,
	arms: 0,
	legs: 0,
	feed: 50,
	wash: 60,
	sleep: 56,
	play: 50,
	action: "idle" as Action,
	age: 0,
};

export interface BallPosition {
	x: number;
	y: number;
	arc: number;
	turn: number;
	squash: number;
}
const stops = [
	{ x: 0.81, y: 0.39 },
	{ x: 0.18, y: 0.47 },
	{ x: 0.76, y: 0.68 },
] as const;
export function petRoom(
	root: HTMLElement,
	state: typeof freshPet & { held: boolean },
	image: (name: string) => string,
	handlers: {
		remember: () => void;
		restart: () => void;
		burst: () => void;
		did: (what: "wears" | "care") => void;
		music: (on: boolean) => void;
		play: (name: "sparkle" | "pop" | "done" | "drop" | "squish" | "tap") => void;
	},
) {
	const stage = root.querySelector<HTMLElement>("#stage")!;
	const dock = root.querySelector("section")!;
	const care = document.createElement("aside");
	care.className = "care";
	care.ariaLabel = "Take care of your squishy";
	const effects = document.createElement("div");
	effects.className = "effects";
	stage.appendChild(effects);
	const status = document.createElement("output");
	status.className = "message";
	const bars = new Map<Need, { button: HTMLButtonElement; bar: HTMLElement; label: HTMLElement }>();
	let dance: HTMLButtonElement;
	let hits = 0;
	let active = false;
	let selected: Slot | undefined;
	let nextMeter = 0;
	function button(label: string, art: string, run: () => void) {
		const b = document.createElement("button");
		b.type = "button";
		b.innerHTML = `${art ? `<img alt="" src="${image(art)}">` : ""}<span>${label}</span>`;
		b.onclick = run;
		return b;
	}
	function refresh() {
		for (const [key, { button, bar, label }] of bars) {
			const value = Math.round(state[key]);
			button.ariaPressed = String(state.action === key);
			const text =
				state.action === key
					? { sleep: "Wake up", play: "Stop", feed: "Eating", wash: "Washing" }[key]
					: key[0]!.toUpperCase() + key.slice(1);
			if (label.textContent !== text) label.textContent = text;
			button.ariaLabel = label.textContent;
			bar.style.setProperty("--level", `${value}%`);
			bar.ariaValueNow = String(value);
		}
		if (dance) {
			dance.ariaPressed = String(state.action === "dance");
			const label = dance.querySelector("span")!;
			const title = state.action === "dance" ? "Stop dance" : "Dance";
			if (label.textContent !== title) label.textContent = title;
		}
	}
	const preview: Record<Slot, string[]> = {
		skin: [],
		clothes: ["", "wear0", "wear1", "wear2"],
		hat: ["", "pet6", "wear3", "wear4"],
		glasses: ["", "wear5", "wear6", "wear7"],
		arms: ["", "wear8", "paw0", "paw1"],
		legs: ["", "pet8", "paw2", "paw3"],
	};
	function drawDock(slot?: Slot) {
		selected = slot;
		dock.replaceChildren();
		dock.className = slot ? "closet open" : "closet";
		if (slot) {
			const back = button("Back", "", () => drawDock());
			back.insertBefore(createElement(ArrowLeft), back.firstChild);
			dock.appendChild(back);
			for (const [index, name] of wardrobe[slot].slice(2).entries()) {
				const art = preview[slot][index] ?? "";
				const pick = button(name, art, () => {
					if (state[slot] === index) return;
					handlers.remember();
					state[slot] = index;
					handlers.did("wears");
					handlers.play("sparkle");
					handlers.burst();
					for (const b of dock.querySelectorAll(".pick")) b.ariaPressed = String(b === pick);
				});
				pick.className = "pick";
				pick.ariaPressed = String(state[slot] === index);
				if (slot === "skin") {
					const sample = document.createElement("b");
					sample.className = `finish finish${index}`;
					sample.style.setProperty("--dye", root.style.getPropertyValue("--colour"));
					pick.insertBefore(sample, pick.firstChild);
				} else if (!art) pick.insertBefore(createElement(Ban), pick.firstChild);
				dock.appendChild(pick);
			}
			return;
		}
		for (const key of slots) {
			const [label, art] = wardrobe[key];
			const choice = button(label, art, () => {
				handlers.play("tap");
				drawDock(key);
			});
			choice.className = "category";
			dock.appendChild(choice);
		}
		dance = button("Dance", "pet4", () => perform("dance"));
		dance.className = "dance";
		const another = button("Make another", "", handlers.restart);
		another.id = "do";
		another.insertBefore(createElement(Plus), another.firstChild);
		dock.appendChild(dance);
		dock.appendChild(another);
		refresh();
	}
	const reduced = matchMedia("(prefers-reduced-motion: reduce)");
	const ball: BallPosition = { ...stops[0], arc: 0, turn: 0, squash: 0 };
	const from = { x: ball.x, y: ball.y, turn: 0 };
	let reward = 0;
	let affection = 0;
	let learned = false;
	function pet() {
		if (state.action !== "idle" || affection > 0) return;
		learned = true;
		handlers.remember();
		state.play = Math.min(100, state.play + 10);
		affection = 1.55;
		reward = 0;
		status.textContent = "That tickles!";
		handlers.play("sparkle");
		refresh();
	}
	function celebrate(message: string) {
		handlers.did("care");
		change("idle");
		reward = 1.65;
		status.textContent = message;
		handlers.burst();
		handlers.play("done");
	}
	// Keep one focusable button through all three passes. Its hit area and
	// the rendered mesh use the same point, including during the flight.
	const target = button("Bounce ball", "", () => {
		if (state.action !== "play") return;
		from.x = ball.x;
		from.y = ball.y;
		from.turn = ball.turn;
		hits++;
		state.age = 0;
		state.play = Math.min(100, state.play + 20);
		if (hits === stops.length) {
			celebrate("Great catch!");
			bars.get("play")!.button.focus({ preventScroll: true });
			return;
		}
		handlers.play("pop");
		moveBall();
	});
	target.className = "ball";
	target.ariaLabel = "Bounce ball";
	target.replaceChildren();
	function moveBall() {
		const end = stops[hits]!;
		const t = reduced.matches || !hits ? 1 : Math.min(1, state.age / 0.54);
		ball.arc = 4 * t * (1 - t);
		ball.x = from.x + (end.x - from.x) * t;
		ball.y = from.y + (end.y - from.y) * t - Math.min(0.21, from.y - 0.16) * ball.arc;
		ball.turn = from.turn + (hits ? t * 3 : 0) + (reduced.matches ? 0 : state.age * 0.55);
		ball.squash = reduced.matches ? 0 : 0.14 * Math.max(0, 1 - state.age * 7);
		target.style.left = `${ball.x * 100}%`;
		target.style.top = `${ball.y * 100}%`;
		if (!state.age) status.textContent = `Tap the ball!  ${hits} / ${stops.length}`;
	}
	function change(action: Action) {
		affection = 0;
		reward = 0;
		state.action = action;
		state.age = 0;
		root.dataset.action = action;
		handlers.music(action === "dance");
		effects.replaceChildren();
		status.textContent = "";
		if (action === "play") {
			hits = 0;
			Object.assign(from, stops[0], { turn: 0 });
			effects.appendChild(target);
			moveBall();
		} else if (action === "sleep" || action === "dance") {
			for (let i = 0; i < 8; i++) {
				const note = document.createElement("span");
				note.textContent = action === "sleep" ? "Z" : i % 2 ? "♫" : "♪";
				note.style.cssText = `left:${i % 2 ? 11 : 80}%;top:${40 + (i % 3) * 9}%;animation-delay:${i * 0.26}s`;
				effects.appendChild(note);
			}
		}
		refresh();
	}
	function perform(action: Need | "dance") {
		if (state.action === action) {
			change("idle");
			return;
		}
		handlers.remember();
		handlers.play(action === "feed" ? "squish" : action === "wash" ? "drop" : "sparkle");
		change(action);
	}
	function open(keepSlot = false) {
		active = true;
		root.appendChild(care);
		root.appendChild(status);
		care.replaceChildren();
		for (const [i, key] of needs.entries()) {
			const b = button(key, `pet${i}`, () => perform(key));
			const bar = document.createElement("b");
			bar.role = "meter";
			b.ariaLabel = key[0]!.toUpperCase() + key.slice(1);
			bar.ariaLabel = ["Fullness", "Cleanliness", "Energy", "Fun"][i]!;
			b.appendChild(bar);
			bars.set(key, { button: b, bar, label: b.querySelector("span")! });
			care.appendChild(b);
		}
		drawDock(keepSlot ? selected : undefined);
		change(state.action);
	}
	function close() {
		if (!active) return;
		active = false;
		change("idle");
		care.remove();
		status.remove();
		dock.className = "";
		selected = undefined;
	}
	function update(dt: number) {
		if (!active || dt <= 0) return;
		const { action, age } = state;
		state.age += dt;
		if (action === "play") moveBall();
		reward = Math.max(0, reward - dt);
		affection = Math.max(0, affection - dt);
		if (action === "feed" || action === "wash") {
			const duration = action === "feed" ? 2.4 : 3;
			if (state.age >= duration) {
				state[action] = Math.min(100, state[action] + (action === "feed" ? 40 : 70));
				celebrate(action === "feed" ? "Yum!" : "Squeaky clean!");
			} else if (age < duration * 0.5 && state.age >= duration * 0.5) handlers.play(action === "feed" ? "pop" : "drop");
		}
		if (action === "sleep") state.sleep = Math.min(100, state.sleep + dt * 8);
		else {
			for (const key of needs) state[key] = Math.max(0, state[key] - dt * (action === "dance" && key === "sleep" ? 0.6 : 0.09));
			if (action === "dance" || (state.action === "idle" && state.held)) state.play = Math.min(100, state.play + dt * 3);
		}
		nextMeter -= dt;
		if (nextMeter <= 0) {
			refresh();
			nextMeter = 0.2;
			if (state.action === "idle" && !reward && !affection) {
				const key = needs.find((key) => state[key] < 25);
				const tip = !learned && !state.held && !selected && state.age > 3 && state.age < 7 ? "Rub me gently!" : "";
				const hint = key ? { feed: "Snack time?", wash: "Bath time?", sleep: "Time for a nap?", play: "Let’s play!" }[key] : tip;
				if (status.textContent !== hint) status.textContent = hint;
			}
		}
	}
	return {
		get ball() {
			return state.action === "play" ? ball : null;
		},
		pet,
		get affection() {
			return affection;
		},
		get joy() {
			return reward;
		},
		open,
		close,
		update,
		wake: () => {
			if (state.action === "sleep") change("idle");
		},
	};
}
