export const qualityModes = ["Auto", "Performance", "High", "Ultra"] as const;
export type Quality = (typeof qualityModes)[number];

export const qualityHints: Record<Quality, string> = {
	Auto: "Adjusts detail to aim for 60 fps.",
	Performance: "Lower resolution for smoother play.",
	High: "Sharper materials and up to 1440p.",
	Ultra: "Up to 4K with extra lighting and reflections.",
};

export function readQuality(value: string | null): Quality {
	return qualityModes.find((mode) => mode === value) ?? "Auto";
}

export function renderRatio(mode: Quality, width: number, height: number, dpr: number, limitX: number, limitY: number) {
	const area = width * height;
	const maxScale = Math.min(dpr, limitX / width, limitY / height);
	if (mode === "Performance") return Math.min(maxScale, width < 560 ? 1 : 1.5, Math.sqrt(1_800_000 / area));
	if (mode === "Ultra") return Math.min(maxScale, Math.sqrt((3840 * 2160) / area));
	// Keep Auto below 4K. The extra width accommodates 3440×1440 displays.
	return Math.min(
		maxScale,
		1440 / Math.min(width, height),
		Math.sqrt((3440 * 1440) / area),
		mode === "Auto" && width < 560 ? 1.5 : Infinity,
	);
}

// Adjust resolution in discrete steps, never camera framing or the audio clock.
export class AdaptiveScale {
	private last = 0;
	private duration = 0;
	private samples = 0;
	private fastWindows = 0;
	private ceiling = 1;
	private floor = 1;
	ratio = 1;
	reset(width: number, height: number, ceiling: number) {
		this.ceiling = ceiling;
		this.floor = Math.min(ceiling, Math.sqrt(850_000 / (width * height)), ceiling * 0.7);
		this.ratio = Math.min(ceiling, Math.sqrt((1920 * 1080) / (width * height)));
		this.last = this.duration = this.samples = this.fastWindows = 0;
	}
	observe(now: number) {
		const delta = now - this.last;
		this.last = now;
		if (delta <= 0 || delta > 250) {
			this.duration = this.samples = this.fastWindows = 0;
			return false;
		}
		this.duration += delta;
		this.samples++;
		if (this.duration < 1200) return false;
		const mean = this.duration / this.samples;
		this.duration = this.samples = 0;
		const old = this.ratio;
		this.fastWindows = mean < 17.5 ? this.fastWindows + 1 : 0;
		if (mean > 19.5) this.ratio = Math.max(this.floor, old * 0.82);
		else if (this.fastWindows >= 3) {
			this.ratio = Math.min(this.ceiling, old * 1.15);
			this.fastWindows = 0;
		}
		return this.ratio !== old;
	}
}
