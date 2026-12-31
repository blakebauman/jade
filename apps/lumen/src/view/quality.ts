export const QUALITIES = ["auto", "performance", "high", "ultra"] as const;
export type Quality = (typeof QUALITIES)[number];

export type Budget = {
	/** The most pixels the city is drawn at. */
	pixels: number;
	ratio: number;
	bloom: boolean;
	samples: number;
	/** The shadow map's size, or 0 for no shadows. */
	shadow: number;
	cars: number;
	/** How far away buildings swap to their simpler shape. */
	near: number;
	trees: number;
	/** The most people on the pavements. */
	people: number;
};
const TABLE: Record<Exclude<Quality, "auto">, Budget> = {
	performance: { pixels: 1_800_000, ratio: 1.5, bloom: false, samples: 0, shadow: 1024, cars: 170, near: 13, trees: 1, people: 90 },
	high: { pixels: 5_000_000, ratio: 2, bloom: true, samples: 4, shadow: 2048, cars: 480, near: 27, trees: 3, people: 240 },
	ultra: { pixels: 8_300_000, ratio: 3, bloom: true, samples: 8, shadow: 4096, cars: 700, near: 36, trees: 3, people: 300 },
};

/** For a computer with no graphics chip, where the processor draws every pixel. */
const BARE: Budget = { pixels: 300_000, ratio: 1, bloom: false, samples: 0, shadow: 0, cars: 60, near: 8, trees: 1, people: 0 };

/**
 * A small touch screen starts light, and a computer with no graphics chip lighter still. Everything else starts at
 * High and gives way if it can't keep up.
 */
export const budgetFor = (q: Quality, small: boolean, software = false): Budget =>
	q !== "auto" ? TABLE[q] : software ? BARE : small ? TABLE.performance : { ...TABLE.high, pixels: 3_700_000 };

/** Whether this is the name of something that draws WebGL on the processor. */
export const drawnBySoftware = (name: string) => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);

let software: boolean | undefined;
/** Asked once, on a scratch canvas, since smoothing has to be chosen before the real one exists. */
export function softwareGl() {
	if (software !== undefined) return software;
	const gl = document.createElement("canvas").getContext("webgl2");
	const info = gl?.getExtension("WEBGL_debug_renderer_info");
	software = !!gl && !!info && drawnBySoftware(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)));
	gl?.getExtension("WEBGL_lose_context")?.loseContext();
	return software;
}

/** How many pixels to draw for each one on the page. */
export function renderRatio(w: number, h: number, device: number, b: Budget, scale: number, limit: number) {
	const fit = Math.sqrt(b.pixels / Math.max(1, w * h));
	return Math.max(0.5, Math.min(device, b.ratio, fit, limit / Math.max(w, h)) * scale);
}

/**
 * Auto's hand on the scale: draws fewer pixels when frames run late, and more again once there's room. When fewer
 * pixels don't help, something else sets the pace (a phone saving its battery holds every page to 30 frames), so it
 * puts the picture back and leaves it alone for a while.
 */
export class Pace {
	scale = 1;
	private sum = 0;
	private n = 0;
	private good = 0;
	private cap = 1;
	private rest = 0;
	/** How late frames were before the first cut, or 0. */
	private late = 0;
	private hold = 0;
	private wait = 50;
	private long = false;
	/** Takes a frame's time in seconds. True when the scale changed. */
	frame(dt: number): boolean {
		// One very long frame is a tab coming back. One after another is a slow computer.
		const before = this.long;
		this.long = dt > 0.25;
		if (this.long && !before) return false;
		this.sum += dt;
		this.n++;
		if (this.sum < 1.2) return false;
		const ms = (this.sum / this.n) * 1000;
		this.sum = this.n = 0;
		const was = this.scale;
		if (this.rest > 0 && --this.rest === 0) this.cap = 1;
		if (this.hold > 0) {
			// Much later than it was: that's a new trouble, and worth another try.
			if (ms > this.late * 1.25) this.hold = this.late = 0;
			else {
				if (--this.hold === 0 || ms < 17.6) this.hold = this.late = 0;
				return false;
			}
		}
		if (ms > 19.5) {
			this.good = 0;
			if (!this.late) this.late = ms;
			if (this.scale <= 0.5 && ms > this.late * 0.9) {
				this.scale = this.cap = 1;
				this.late = ms;
				this.hold = this.wait;
				this.wait *= 2;
			} else {
				this.cap = Math.max(0.5, this.scale * 0.95);
				this.rest = 40;
				this.scale = Math.max(0.5, this.scale * (ms > 28 ? 0.75 : 0.87));
			}
		} else {
			this.late = 0;
			if (ms < 17.6 && ++this.good >= 4) {
				this.scale = Math.min(this.cap, this.scale * 1.08);
				this.good = 0;
			}
		}
		return Math.abs(was - this.scale) > 0.01;
	}
}
