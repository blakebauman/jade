import type { Tool } from "./advice.ts";
import type { Game } from "./game.ts";
import { gamepad } from "./pad.ts";
import { KIND } from "./sim/data.ts";

const TOOL_KEYS: Record<string, Tool> = {
	Digit1: "road",
	Digit2: "homes",
	Digit3: "shops",
	Digit4: "works",
	Digit5: "wind",
	Digit6: "park",
	Digit7: "hub",
	KeyX: "clear",
};
const HELD = {
	KeyW: [0, -1],
	ArrowUp: [0, -1],
	KeyS: [0, 1],
	ArrowDown: [0, 1],
	KeyA: [-1, 0],
	ArrowLeft: [-1, 0],
	KeyD: [1, 0],
	ArrowRight: [1, 0],
} as const;

/**
 * Mouse, keys and fingers.
 * - Mouse: left uses the tool, or drags the view with none in hand. Right turns the view, middle drags it, the wheel zooms.
 *   A double click comes closer.
 * - Fingers: one uses the tool, or drags the view with none in hand, and a flick keeps it gliding. Two always move, pinch and
 *   twist. A double tap comes closer, and holding still on something already built looks into it, whatever's in hand.
 * - A gamepad: see `pad.ts`.
 */
export function listen(el: HTMLElement, game: Game) {
	const rig = () => game.view!.rig;
	const fingers = new Map<number, { x: number; y: number }>();
	let mode: "none" | "tool" | "pan" | "turn" | "two" = "none";
	let start = { x: 0, y: 0 };
	let last = { x: 0, y: 0 };
	let moved = false;
	let tapped = { x: 0, y: 0, time: -1e9 };
	/** How fast the ground is going under the finger, in tiles a second. */
	let pull = { x: 0, z: 0, time: 0 };
	let holding: ReturnType<typeof setTimeout> | undefined;
	let pair = { x: 0, y: 0, gap: 1, angle: 0 };
	const at = (e: PointerEvent | WheelEvent) => {
		const r = el.getBoundingClientRect();
		return { x: e.clientX - r.left, y: e.clientY - r.top };
	};
	const drag = (from: { x: number; y: number }, to: { x: number; y: number }) => {
		const [a, b] = [game.view!.ground(from.x, from.y), game.view!.ground(to.x, to.y)];
		if (!a || !b) return;
		const time = performance.now();
		const dt = Math.max(0.008, (time - pull.time) / 1000);
		const k = dt > 0.1 ? 1 : 0.45;
		pull = { x: pull.x + ((a.x - b.x) / dt - pull.x) * k, z: pull.z + ((a.z - b.z) / dt - pull.z) * k, time };
		const g = rig().goal;
		rig().look(g.x + a.x - b.x, g.z + a.z - b.z);
	};
	const two = () => {
		const [a, b] = [...fingers.values()] as [{ x: number; y: number }, { x: number; y: number }];
		return {
			x: (a.x + b.x) / 2,
			y: (a.y + b.y) / 2,
			gap: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)),
			angle: Math.atan2(b.y - a.y, b.x - a.x),
		};
	};

	/** A finger held still on something that's already there: it wants to know about it, not to build. */
	const peek = (p: { x: number; y: number }) => {
		const i = game.view?.thingAt(p.x, p.y) ?? null;
		if (moved || mode !== "tool" || i === null || game.city.kind[i] === KIND.empty) return;
		// Starting a street from a street, or carrying on a patch of land, is building.
		if (game.city.kind[i] === KIND.road ? game.tool === "road" : game.city.kind[i]! <= KIND.works && !game.city.level[i]) return;
		mode = "none";
		game.cancel();
		game.pick(i);
	};

	const down = (e: PointerEvent) => {
		if (!game.view || e.target !== game.view.renderer.domElement) return;
		game.sound.unlock();
		(document.activeElement as HTMLElement | null)?.blur?.();
		el.setPointerCapture(e.pointerId);
		const p = at(e);
		const touch = e.pointerType !== "mouse";
		rig().take();
		clearTimeout(holding);
		if (game.pad) {
			game.pad = false;
			game.tell();
		}
		if (touch) {
			fingers.set(e.pointerId, p);
			if (fingers.size === 2) {
				if (mode === "tool") game.cancel();
				mode = "two";
				moved = true;
				pair = two();
				return;
			}
			if (fingers.size > 2) return;
		}
		start = last = p;
		moved = false;
		if (!touch && e.button === 2) mode = "turn";
		else if (!touch && e.button === 1) mode = "pan";
		else if (game.tool === "look") mode = "pan";
		else {
			mode = "tool";
			game.press(p.x, p.y, touch);
			if (touch && game.tool !== "clear" && game.tool !== "skyway") holding = setTimeout(() => peek(p), 480);
		}
		if (e.button === 1) e.preventDefault();
	};
	const move = (e: PointerEvent) => {
		if (!game.view) return;
		const p = at(e);
		if (fingers.has(e.pointerId)) fingers.set(e.pointerId, p);
		if (mode === "two") {
			if (fingers.size < 2) return;
			const now = two();
			drag(pair, now);
			rig().zoom(pair.gap / now.gap, game.view.ground(now.x, now.y));
			let turn = now.angle - pair.angle;
			if (turn > Math.PI) turn -= Math.PI * 2;
			if (turn < -Math.PI) turn += Math.PI * 2;
			rig().rotate(turn);
			// Fingers and city move as one, with no glide behind them.
			pair = now;
			return;
		}
		if (mode === "none") {
			if (e.pointerType === "mouse" && e.target === game.view.renderer.domElement) game.point(p.x, p.y);
			return;
		}
		if (Math.hypot(p.x - start.x, p.y - start.y) > (e.pointerType === "mouse" ? 4 : 9)) moved = true;
		if (mode === "tool") game.point(p.x, p.y, e.pointerType !== "mouse");
		else if (moved && mode === "pan") drag(last, p);
		else if (moved && mode === "turn") rig().rotate(-(p.x - last.x) * 0.006, (p.y - last.y) * 0.004);
		last = p;
	};
	const up = (e: PointerEvent) => {
		if (!game.view) return;
		const had = fingers.delete(e.pointerId);
		clearTimeout(holding);
		if (mode === "two") {
			if (fingers.size === 0) mode = "none";
			return;
		}
		const p = at(e);
		if (mode === "tool") game.release(e.pointerType !== "mouse");
		else if (!moved && mode === "pan" && (had || e.button === 0)) {
			const time = performance.now();
			if (time - tapped.time < 320 && Math.hypot(p.x - tapped.x, p.y - tapped.y) < 30) {
				tapped.time = -1e9;
				game.pick(-1);
				rig().zoom(0.55, game.view.ground(p.x, p.y));
			} else {
				tapped = { ...p, time };
				if (!game.photo) game.tap(p.x, p.y);
			}
		} else if (moved && mode === "pan" && had && performance.now() - pull.time < 70) rig().fling(pull.x, pull.z);
		else if (!moved && mode === "turn") game.use("look");
		mode = "none";
	};
	const cancel = (e: PointerEvent) => {
		fingers.delete(e.pointerId);
		clearTimeout(holding);
		if (mode === "tool") game.cancel();
		if (!fingers.size) mode = "none";
	};
	const leave = (e: PointerEvent) => {
		if (e.pointerType === "mouse" && mode === "none") game.leave();
	};
	const wheel = (e: WheelEvent) => {
		if (!game.view || e.target !== game.view.renderer.domElement) return;
		e.preventDefault();
		rig().take();
		const p = at(e);
		const lines = e.deltaMode === 1 ? 24 : 1;
		if (e.shiftKey) rig().rotate((e.deltaX || e.deltaY) * lines * 0.003);
		else rig().zoom(Math.exp(Math.max(-240, Math.min(240, e.deltaY * lines)) * (e.ctrlKey ? 0.009 : 0.0016)), game.view.ground(p.x, p.y));
	};
	const menu = (e: Event) => e.preventDefault();

	const held = new Set<string>();
	const key = (e: KeyboardEvent) => {
		const t = e.target as HTMLElement;
		if (game.photo && (e.code === "Escape" || e.code === "KeyC")) return game.pose(false);
		if (!game.view || game.blocked || t.closest?.("input, select, textarea, [aria-modal=true]")) return;
		game.sound.unlock();
		if ((e.metaKey || e.ctrlKey) && e.code === "KeyZ") {
			e.preventDefault();
			return game.undo();
		}
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (e.code in HELD || e.code === "KeyQ" || e.code === "KeyE" || e.code === "Equal" || e.code === "Minus") {
			// Arrows still walk between buttons once one has the focus.
			if (e.code.startsWith("Arrow") && t.closest?.("button, [role=slider]")) return;
			held.add(e.code);
			e.preventDefault();
			return;
		}
		if (e.repeat) return;
		if (e.code === "KeyC") return game.pose(true);
		if (e.code === "Home" || e.code === "KeyF") return game.find();
		if (e.code === "Escape") return game.back();
		if (e.code === "Space" && !t.closest?.("button, a")) {
			e.preventDefault();
			return game.setSpeed(game.speed ? 0 : 1);
		}
		// A photo has no tools in it.
		if (game.photo) return;
		if (e.key === "?") return game.open("how");
		const tool = TOOL_KEYS[e.code];
		if (tool) game.use(game.tool === tool ? "look" : tool);
		else if (e.code === "KeyZ") game.undo();
		else if (e.code === "KeyR") game.turnIt();
		else if (e.code === "KeyL") game.open("lens");
		else if (e.code === "Comma") game.setSpeed(Math.max(0, game.speed - 1));
		else if (e.code === "Period") game.setSpeed(Math.min(3, game.speed + 1));
		else if (e.code === "KeyM") game.set({ map: !game.settings.map });
	};
	const keyup = (e: KeyboardEvent) => held.delete(e.code);
	const blur = () => held.clear();
	const pad = gamepad(el.parentElement ?? el, game);
	let raf = 0;
	let then = performance.now();
	const glide = (now: number) => {
		raf = requestAnimationFrame(glide);
		const dt = Math.min(0.05, (now - then) / 1000);
		then = now;
		pad(dt);
		if (!held.size || !game.view) return;
		const r = rig();
		let [x, z] = [0, 0];
		for (const k of held) {
			const d = HELD[k as keyof typeof HELD];
			if (d) [x, z] = [x + d[0], z + d[1]];
		}
		const fast = r.goal.far * 0.85 * dt;
		r.take();
		if (x || z) r.pan(x * fast, z * fast);
		if (held.has("KeyQ")) r.rotate(-1.7 * dt);
		if (held.has("KeyE")) r.rotate(1.7 * dt);
		if (held.has("Equal")) r.zoom(Math.exp(-1.6 * dt));
		if (held.has("Minus")) r.zoom(Math.exp(1.6 * dt));
	};
	raf = requestAnimationFrame(glide);

	el.addEventListener("pointerdown", down);
	el.addEventListener("pointermove", move);
	el.addEventListener("pointerup", up);
	el.addEventListener("pointercancel", cancel);
	el.addEventListener("pointerleave", leave);
	el.addEventListener("wheel", wheel, { passive: false });
	el.addEventListener("contextmenu", menu);
	addEventListener("keydown", key);
	addEventListener("keyup", keyup);
	addEventListener("blur", blur);
	return () => {
		cancelAnimationFrame(raf);
		clearTimeout(holding);
		el.removeEventListener("pointerdown", down);
		el.removeEventListener("pointermove", move);
		el.removeEventListener("pointerup", up);
		el.removeEventListener("pointercancel", cancel);
		el.removeEventListener("pointerleave", leave);
		el.removeEventListener("wheel", wheel);
		el.removeEventListener("contextmenu", menu);
		removeEventListener("keydown", key);
		removeEventListener("keyup", keyup);
		removeEventListener("blur", blur);
	};
}
