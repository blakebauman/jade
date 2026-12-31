import type { Tool } from "./advice.ts";
import type { Game } from "./game.ts";
import { CIVIC, type CivicId, SKYWAY_RANK } from "./sim/data.ts";

const ORDER: Tool[] = ["look", "road", "skyway", "homes", "shops", "works", ...(Object.keys(CIVIC) as CivicId[]), "clear"];
/** The tools a gamepad's shoulder keys step through: only what the city has earned. */
export const hand = (rank: number) =>
	ORDER.filter((t) => (t === "skyway" ? rank >= SKYWAY_RANK : t in CIVIC ? rank >= CIVIC[t as CivicId].rank : true));
const flat = (n = 0) => (Math.abs(n) < 0.18 ? 0 : (n - Math.sign(n) * 0.18) / 0.82);
const A = 0;
const B = 1;
const X = 2;
const Y = 3;
const LEFT = 4;
const RIGHT = 5;
const BACK = 8;
const START = 9;
const UP = 12;
const DOWN = 13;
const WEST = 14;
const EAST = 15;

/**
 * A gamepad, read once a frame. The left stick moves, the right one turns and zooms, and the tool works on the middle of the
 * screen. While a panel is open the cross keys walk through it and A presses.
 */
export function gamepad(root: HTMLElement, game: Game) {
	let was: boolean[] = [];
	let moved = -1;
	const panel = () => root.querySelector<HTMLElement>(".lb-over") ?? root.querySelector<HTMLElement>(".lb-photo, .lb-panel");
	const walk = (by: number) => {
		const keys = [...(panel()?.querySelectorAll<HTMLElement>("button:not(:disabled), input") ?? [])];
		const i = keys.indexOf(document.activeElement as HTMLElement);
		keys[i < 0 ? 0 : (i + by + keys.length) % keys.length]?.focus();
	};
	const slide = (by: number) => {
		const el = document.activeElement;
		if (!(el instanceof HTMLInputElement)) return walk(by);
		if (by > 0) el.stepUp();
		else el.stepDown();
		el.dispatchEvent(new Event("input", { bubbles: true }));
	};
	return (dt: number) => {
		const pad = navigator.getGamepads?.().find((p) => p?.connected && p.mapping === "standard");
		const v = game.view;
		if (!pad || !v || game.blocked) {
			was = [];
			return;
		}
		const now = pad.buttons.map((b) => b.pressed);
		const hit = (n: number) => !!now[n] && !was[n];
		const lifted = (n: number) => !now[n] && !!was[n];
		const [lx, ly, rx, ry] = [flat(pad.axes[0]), flat(pad.axes[1]), flat(pad.axes[2]), flat(pad.axes[3])];
		if (!game.pad && (now.some(Boolean) || lx || ly || rx || ry)) {
			game.pad = true;
			game.sound.unlock();
			game.tell();
		}
		if (!game.pad) return;
		const open = panel();
		if (open) {
			if (hit(UP)) walk(-1);
			if (hit(DOWN)) walk(1);
			if (hit(WEST)) slide(-1);
			if (hit(EAST)) slide(1);
			if (hit(A)) {
				if (open.contains(document.activeElement)) (document.activeElement as HTMLElement).click();
				else walk(1);
			}
			if ((hit(B) || hit(START)) && !game.city.over) game.back();
		}
		const el = v.renderer.domElement;
		const mid = { x: el.clientWidth / 2, y: el.clientHeight / 2 };
		if (!game.city.over && game.sheet !== "menu") {
			const fast = v.rig.goal.far * 0.9 * dt;
			if (lx || ly || rx || ry) v.rig.take();
			if (lx || ly) v.rig.pan(lx * fast, ly * fast);
			if (rx) v.rig.rotate(rx * 2 * dt);
			if (ry) v.rig.zoom(Math.exp(ry * 1.7 * dt));
		}
		if (!open) {
			if (hit(LEFT) || hit(RIGHT)) {
				const list = hand(game.city.rank);
				game.use(list[(list.indexOf(game.tool) + (hit(RIGHT) ? 1 : -1) + list.length) % list.length]!);
				game.sound.play("click");
				moved = -1;
			}
			if (hit(A)) {
				if (game.tool === "look") game.tap(mid.x, mid.y);
				else game.press(mid.x, mid.y);
			}
			if (lifted(A) && game.stroke) game.release();
			if (hit(B)) {
				if (game.stroke) game.cancel();
				else game.use("look");
			}
			if (hit(X)) game.undo();
			if (hit(Y)) game.turnIt();
			if (hit(BACK)) game.pose(true);
			if (hit(START)) game.open("menu");
			// The preview follows the middle of the screen as the view moves under it.
			if (game.tool !== "look" && moved !== v.rig.moved) {
				moved = v.rig.moved;
				game.point(mid.x, mid.y);
			}
		}
		was = now;
	};
}
