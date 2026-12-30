export type Deck = {
	pack: number;
	savedPads?: number[];
	rows: number[];
	accents?: number[];
	muted?: boolean;
	hits: { phase: number; sound: number }[];
};
export const fresh = (): Deck => ({ pack: 0, rows: Array(12).fill(0), hits: [] });

// Each pair of sixteenths keeps its full length. Only the second hit moves.
const split = (swing: number) => (Number.isFinite(swing) ? Math.min(70, Math.max(50, swing)) : 50) / 100;

export function stepAt(phase: number, swing = 50) {
	const pairs = phase * 8;
	const pair = Math.floor(pairs);
	return (pair * 2 + Number(pairs >= pair + split(swing))) & 15;
}

export function recordHit(deck: Deck, row: number, sound: number, elapsed: number, bar: number, snap: boolean, swing = 50) {
	const phase = (((elapsed % bar) + bar) % bar) / bar;
	// Snapped overdubs share the same cells as hand-entered steps.
	if (!snap) {
		deck.hits.push({ sound, phase });
		return;
	}
	// Pick the nearer onset, including the first step of the next bar.
	const pairs = phase * 8;
	const pair = Math.floor(pairs);
	const midpoint = pair + split(swing) / 2;
	const step = pair * 2 + Number(pairs >= midpoint) + Number(pairs >= midpoint + 0.5);
	deck.rows[row] = deck.rows[row]! | (1 << (step % 16));
}

// Unsnapped taps light the step that contains them, without moving their onset.
export function patternMask(decks: Deck[], swing: number) {
	let mask = 0;
	for (const deck of decks) {
		if (deck.muted) continue;
		for (const row of deck.rows) mask |= row;
		for (const hit of deck.hits) mask |= 1 << stepAt(hit.phase, swing);
	}
	return mask;
}

export function countHits(deck: Deck) {
	let count = deck.hits.length;
	for (const row of deck.rows) for (let bits = row; bits; bits &= bits - 1) count++;
	return count;
}

type Play = (sound: number, when: number, gain?: number) => void;
// Half-open scheduling windows keep wrap-around and frame boundaries exact.
export function schedule(
	decks: Deck[],
	banks: number[][],
	origin: number,
	bar: number,
	from: number,
	until: number,
	play: Play,
	swing = 50,
) {
	const offbeat = split(swing);
	for (let cycle = Math.floor(from / bar); cycle * bar < until; cycle++) {
		for (let i = 0; i < decks.length; i++) {
			const deck = decks[i]!;
			if (deck.muted) continue;
			for (let k = 0; k < 16; k++) {
				const at = ((cycle * 8 + (k >> 1) + (k % 2) * offbeat) * bar) / 8;
				if (at < from || at >= until) continue;
				const mask = 1 << k;
				for (let row = 0; row < 12; row++) {
					if (deck.rows[row]! & mask) play(banks[i]![row]!, (origin + at) / 1000, (deck.accents?.[row] ?? 0) & mask ? 1.4 : 1);
				}
			}
			for (const hit of deck.hits) {
				const at = (cycle + hit.phase) * bar;
				if (at >= from && at < until) play(hit.sound, (origin + at) / 1000, 1);
			}
		}
	}
}

type Output = { play: Play; cancelFrom: (when: number) => void; stop: () => void };

// Both decks share this clock. All methods take absolute AudioContext milliseconds.
export class Transport {
	private startTime = 0;
	private cursor = 0;
	private frozen = 0;
	private appliedSwing: number;
	private previousSwing = 50;
	private switchAt = 0;
	state: "stopped" | "paused" | "playing" = "stopped";
	constructor(
		private output: Output,
		readonly decks: Deck[],
		readonly banks: number[][],
		public bar: number,
		public swing = 50,
	) {
		this.appliedSwing = swing;
	}
	swingAt(elapsed: number) {
		return elapsed < this.switchAt ? this.previousSwing : this.appliedSwing;
	}
	private play: Play = (sound, when, gain) => this.output.play(sound, when, gain);
	elapsed(now: number) {
		// The audio scheduler gets a lead-in. The playhead and recorded taps
		// stay at the saved position until the first resumed sample.
		return this.state === "playing" ? Math.max(this.frozen, now - this.startTime) : this.frozen;
	}
	start(now: number) {
		if (this.state === "playing") return;
		this.appliedSwing = this.swing;
		this.startTime = now + 40 - this.frozen;
		this.cursor = this.frozen;
		this.state = "playing";
		this.tick(now);
	}
	pause(now: number) {
		if (this.state !== "playing") return;
		const elapsed = this.elapsed(now);
		this.frozen = elapsed % this.bar;
		this.switchAt = Math.max(0, this.switchAt - (elapsed - this.frozen));
		this.state = "paused";
		this.output.stop();
	}
	stop() {
		this.frozen = this.switchAt = 0;
		this.state = "stopped";
		this.output.stop();
	}
	edit(now: number, bar = this.bar) {
		// Leave a short guard for commands already reaching the output device.
		const boundary = Math.max(now + 8, this.startTime + this.frozen);
		const elapsed = this.elapsed(boundary);
		if (this.swing !== this.appliedSwing) {
			// Moving a hit across the guard would replay or drop it. Finish that
			// pair on its old grid and apply the change to the next pair.
			const pair = Math.floor((elapsed * 8) / this.bar);
			this.previousSwing = this.swingAt(elapsed);
			const oldAt = ((pair + split(this.previousSwing)) * this.bar) / 8;
			const newAt = ((pair + split(this.swing)) * this.bar) / 8;
			const crossesGuard = Math.min(oldAt, newAt) < elapsed && Math.max(oldAt, newAt) >= elapsed;
			this.switchAt = crossesGuard ? ((pair + 1) * this.bar) / 8 : 0;
			this.appliedSwing = this.swing;
		}
		if (this.state === "playing") {
			this.output.cancelFrom(boundary / 1000);
			this.startTime = boundary - (elapsed * bar) / this.bar;
			this.cursor = Math.max(0, boundary - this.startTime);
		}
		this.switchAt = (this.switchAt * bar) / this.bar;
		this.frozen = (this.frozen * bar) / this.bar;
		this.bar = bar;
		this.tick(now);
	}
	tick(now: number) {
		if (this.state === "stopped") return -1;
		const elapsed = this.elapsed(now);
		if (this.state === "playing") {
			const until = now - this.startTime + 130;
			const from = Math.max(this.cursor, elapsed - 50);
			if (from < this.switchAt)
				schedule(this.decks, this.banks, this.startTime, this.bar, from, Math.min(until, this.switchAt), this.play, this.previousSwing);
			if (until > this.switchAt)
				schedule(this.decks, this.banks, this.startTime, this.bar, Math.max(from, this.switchAt), until, this.play, this.appliedSwing);
			this.cursor = until;
		}
		return stepAt(elapsed / this.bar, this.swingAt(elapsed));
	}
}
