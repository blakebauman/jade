export const timing = { perfect: 45, edge: 110, approach: 1800, retry: 1300, inputGrace: 24 };
export const judge = (ms: number) =>
	Math.abs(ms) <= timing.perfect ? "Perfect" : Math.abs(ms) > timing.edge ? "Miss" : ms < 0 ? "Early" : "Late";
export const eventTime = (contextSeconds: number, now: number, stamp: number) => contextSeconds * 1000 + stamp - now;
export const position = (at: number, time: number) => 1 - (at - time) / timing.approach;
export class Clock {
	origin = 0;
	frozen: number | null = null;
	read(now: number) {
		return this.frozen ?? now - this.origin;
	}
	seek(now: number, time: number) {
		this.origin = now - time;
		this.frozen = null;
	}
	pause(now: number) {
		this.frozen = this.read(now);
	}
	resume(now: number) {
		this.seek(now, this.read(now));
	}
}
export type Note = { at: number; mask: number; length: number };
export const factor = (streak: number) => Math.min(6, 1 + Math.floor(streak / 4));
export const retryLimit = 10;
export const firstStarPercent = 35;
export const missReasons = ["beat", "pad", "pair", "release"] as const;
export type MissReason = (typeof missReasons)[number];
export class Run {
	index = 0;
	score = 0;
	streak = 0;
	best = 0;
	clean = 0;
	perfects = 0;
	precision = 0;
	bestPrecision = 0;
	misses = 0;
	lastMiss: MissReason | null = null;
	readonly reasons: Record<MissReason, number> = { beat: 0, pad: 0, pair: 0, release: 0 };
	get focus() {
		return missReasons.reduce((best, reason) => (this.reasons[reason] > this.reasons[best] ? reason : best));
	}
	held = 0;
	error = 0;
	feedback = "";
	histogram = new Uint16Array(11);
	max = 0;
	constructor(readonly notes: Note[]) {
		for (let i = 0; i < notes.length; i++) this.max += 100 * factor(i);
	}
	get current() {
		return this.notes[this.index];
	}
	get failed() {
		return this.misses >= retryLimit;
	}
	get stars() {
		const p = this.failed ? 0 : this.score / this.max;
		return p >= 0.95 ? 3 : p >= 0.7 ? 2 : p >= firstStarPercent / 100 ? 1 : 0;
	}
	press(lane: number, t: number) {
		const n = this.current,
			bit = 1 << lane;
		if (!n || this.failed || this.held & bit || Math.abs(t - n.at) > timing.edge) return;
		if (!(n.mask & bit)) {
			this.miss("pad");
			return;
		}
		const diff = t - n.at;
		if (Math.abs(diff) > Math.abs(this.error)) this.error = diff;
		this.held |= bit;
		this.check(t);
	}
	release(lane: number, t: number) {
		if (!(this.held & (1 << lane))) return;
		this.check(t);
		if (this.held) this.miss(this.held === this.current?.mask ? "release" : "pair");
	}
	check(t: number) {
		const n = this.current;
		if (!n || this.failed) return;
		if (this.held !== n.mask) {
			if (t > n.at + timing.edge) this.miss(this.held ? "pair" : "beat");
			return;
		}
		if (n.length && t < n.at + n.length) return;
		this.lastMiss = null;
		this.feedback = judge(this.error);
		const bin = Math.round(this.error / 22) + 5;
		this.histogram[bin] = (this.histogram[bin] ?? 0) + 1;
		this.score += (this.feedback === "Perfect" ? 100 : 55) * factor(this.streak++);
		this.best = Math.max(this.best, ++this.clean);
		if (this.feedback === "Perfect") {
			this.perfects++;
			this.bestPrecision = Math.max(this.bestPrecision, ++this.precision);
		} else this.precision = 0;
		this.index++;
		this.held = this.error = 0;
	}
	// Only commit a group after all heads and tails succeed. A retry has no partial credit.
	private miss(reason: MissReason) {
		this.lastMiss = reason;
		this.reasons[reason]++;
		this.feedback = "Miss";
		this.misses++;
		this.clean = 0;
		this.precision = 0;
		this.held = this.error = 0;
	}
}
