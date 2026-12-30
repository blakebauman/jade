import { extendBlocks } from "./blocks.ts";
import type { Engine } from "./engine.ts";
import type { Stroke } from "./paint.ts";
import type { StudioSound } from "./sound.ts";
export type Options = {
	blockHeight?: number;
	symmetry?: Stroke["symmetry"];
	tool: string;
	lock: boolean;
	size: number;
	color: string;
	end?: string;
};
export function bind(g: Engine, sound: StudioSound, opts: () => Options, save: (draft?: Stroke) => void, pick: (color: string) => void) {
	const c = g.r.domElement,
		contacts = new Map<number, PointerEvent>();
	let blockPoint: number[] | undefined;
	const idAt = (x: number, y: number) => g.id(x, y);
	function extend(p: number[]) {
		if (active?.cells && blockPoint) extendBlocks(active, blockPoint, p, idAt);
		blockPoint = p;
	}
	let active: Stroke | undefined,
		pen = false,
		zoom = 1,
		x = 0,
		y = 0,
		previous = 0,
		frame = 0;
	function transform(factor = 1, dx = 0, dy = 0, focusX = 0, focusY = 0) {
		const next = Math.min(5, Math.max(1, zoom * factor));
		// Hold the paper point under the old pinch midpoint as the fingers move.
		x = focusX + ((x - focusX) * next) / zoom;
		y = focusY + ((y - focusY) * next) / zoom;
		zoom = next;
		const limit = ((zoom - 1) * c.clientWidth) / 2;
		x = Math.max(-limit, Math.min(limit, x + dx));
		y = Math.max(-limit, Math.min(limit, y + dy));
		c.style.transform = `translate(${x}px,${y}px) scale(${zoom})`;
		c.closest<HTMLElement>(".pb-paper")?.style.setProperty("--pb-guide-transform", c.style.transform);
	}
	function point(e: PointerEvent): [number, number, number] {
		const box = c.getBoundingClientRect();
		return [
			Math.round(((e.clientX - box.left) * 1000) / box.width),
			Math.round(((e.clientY - box.top) * 1000) / box.height),
			e.pointerType === "pen" ? Math.max(0.2, e.pressure * 1.5) : 1,
		];
	}
	function distance() {
		const [a, b] = [...contacts.values()];
		return a && b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
	}
	function cancel() {
		if (active) {
			active = undefined;
			sound.stop();
			g.reset();
			g.sync();
			save();
		}
	}
	c.onpointerdown = (e) => {
		if (g.paused || (pen && e.pointerType !== "pen")) return;
		if (e.pointerType === "pen") {
			cancel();
			contacts.clear();
			pen = true;
		}
		g.finishUnfold();
		c.setPointerCapture(e.pointerId);
		contacts.set(e.pointerId, e);
		sound.unlock();
		if (contacts.size > 1) {
			cancel();
			previous = distance();
			return;
		}
		const o = opts();
		if (g.showcase.value || o.tool === "Pan") return;
		const p = point(e),
			id = g.id(p[0], p[1]);
		if (o.tool === "Dropper") {
			const ctx = document.createElement("canvas").getContext("2d")!;
			ctx.canvas.width = ctx.canvas.height = 1000;
			ctx.drawImage(c, 0, 0, 1000, 1000);
			const rgb = ctx.getImageData(p[0], p[1], 1, 1).data;
			pick(`#${[...rgb.slice(0, 3)].map((n) => n.toString(16).padStart(2, "0")).join("")}`);
			return;
		}
		if (!id && (o.blockHeight !== undefined || (o.lock && o.tool !== "Fill"))) return;
		active = { ...o, id, points: [p] };
		if (o.blockHeight !== undefined) {
			active.cells = [id];
			blockPoint = p;
		}
		sound.start(o.tool);
		g.paint(active);
		g.draw();
		save(active);
	};
	c.onpointermove = (e) => {
		const old = contacts.get(e.pointerId);
		if (!old) return;
		contacts.set(e.pointerId, e);
		const dx = e.clientX - old.clientX,
			dy = e.clientY - old.clientY;
		if (g.showcase.value) {
			g.board.rotation.y += dx * 0.009;
			g.board.rotation.x = Math.max(-1.4, Math.min(1.4, g.board.rotation.x + dy * 0.009));
			g.draw();
			return;
		}
		if (contacts.size > 1) {
			const d = distance(),
				other = [...contacts.values()].find((p) => p.pointerId !== e.pointerId)!;
			const sheet = c.parentElement!.getBoundingClientRect();
			transform(
				previous ? d / previous : 1,
				dx * 0.5,
				dy * 0.5,
				(old.clientX + other.clientX - sheet.left - sheet.right) / 2,
				(old.clientY + other.clientY - sheet.top - sheet.bottom) / 2,
			);
			previous = d;
			return;
		}
		if (opts().tool === "Pan") {
			transform(1, dx, dy);
			return;
		}
		if (!active || (active.tool === "Fill" && !active.cells)) return;
		const start = active.points.length,
			events = e.getCoalescedEvents?.();
		for (const sample of events?.length ? events : [e]) {
			if (active.cells) extend(point(sample));
			else active.points.push(point(sample));
		}
		if (active.points.length === start) return;
		g.paint(active, start);
		if (!frame)
			frame = requestAnimationFrame(() => {
				frame = 0;
				g.draw();
				if (active) save(active);
			});
	};
	c.onpointerup = (e) => {
		if (!contacts.delete(e.pointerId)) return;
		if (e.pointerType === "pen") pen = false;
		if (!active) return;
		sound.stop();
		if (active.cells) {
			const start = active.points.length;
			extend(point(e));
			if (start < active.points.length) g.paint(active, start);
		}
		const before = new Set(g.raised);
		g.commit(active);
		const pop = active.up?.find((id) => !before.has(id));
		active = undefined;
		g.sync();
		if (pop) {
			sound.pop();
			g.pop(pop);
		}
		save();
	};
	c.onlostpointercapture = c.onpointercancel = (e) => {
		if (contacts.delete(e.pointerId)) {
			pen = false;
			cancel();
		}
	};
	c.onwheel = (e) => {
		e.preventDefault();
		if (g.showcase.value) return;
		const sheet = c.parentElement!.getBoundingClientRect();
		transform(Math.exp(-e.deltaY * 0.001), 0, 0, e.clientX - (sheet.left + sheet.right) / 2, e.clientY - (sheet.top + sheet.bottom) / 2);
	};
	const flush = () => {
		if (active) save(active);
	};
	window.addEventListener("pagehide", flush);
	return {
		transform,
		dispose() {
			window.removeEventListener("pagehide", flush);
			c.closest<HTMLElement>(".pb-paper")?.style.removeProperty("--pb-guide-transform");
			cancelAnimationFrame(frame);
			c.onlostpointercapture = null;
			c.onwheel = c.onpointerdown = c.onpointermove = c.onpointerup = c.onpointercancel = null;
		},
	};
}
