import type { AudioKit } from "./audio.ts";
import type { Playable } from "./challenge.ts";
import { Clock, eventTime, Run, timing } from "./engine.ts";
import { compile } from "./music.ts";
import { PerformanceLights } from "./performance.ts";
import { sampleDuration } from "./samples.ts";

export class Session {
	clock = new Clock();
	chart: ReturnType<typeof compile>;
	run: Run;
	cursor = 0;
	cue = 0;
	impact = -Infinity;
	readonly lights = new PerformanceLights();

	lit = new Float64Array(4).fill(-Infinity);
	done = false;
	constructor(
		readonly audio: AudioKit,
		readonly song: Playable,
		readonly lesson: boolean,
		public offset: number,
	) {
		this.chart = song.challenge?.chart ?? compile(song, lesson);
		this.run = new Run(this.chart.notes);
		this.seek(-Math.max(2000, this.chart.beat * 3));
	}
	beatAt(t: number) {
		const beats = this.song.challenge?.beats;
		if (!beats || t < 0) return t / this.chart.beat;
		let i = 0;
		while (i < beats.length - 2 && beats[i + 1]! <= t) i++;
		return i + (t - beats[i]!) / (beats[i + 1]! - beats[i]!);
	}
	beatTime(index: number) {
		const beats = this.song.challenge?.beats;
		return beats ? (beats[index] ?? Infinity) : index * this.chart.beat;
	}
	get now() {
		return this.audio.ctx.currentTime * 1000;
	}
	get time() {
		return this.clock.read(this.now);
	}
	seek(t: number) {
		this.audio.stop();
		this.clock.seek(this.now, t);
		this.cursor = 0;
		this.lit.fill(-Infinity);
		this.lights.reset();
		// Re-enter backing voices at their original sample positions on a seek.
		while (this.cursor < this.chart.events.length) {
			const event = this.chart.events[this.cursor]!;
			if (event.at >= t) break;
			if (event.at + sampleDuration(event.sound) * 1000 > t) this.schedule(event);
			this.cursor++;
		}

		this.cue = Math.ceil(t / this.chart.beat);
	}
	pause() {
		this.clock.pause(this.now);
		this.audio.stop();
	}
	resume() {
		if (this.run.held) {
			this.run.held = this.run.error = 0;
			this.seek(this.run.current!.at - timing.retry);
		} else this.seek(this.time);
	}
	hit(lane: number, stamp: number, down: boolean) {
		if (this.done || this.clock.frozen !== null) return;
		const now = performance.now();
		const t = this.clock.read(eventTime(this.audio.ctx.currentTime, now, stamp)) - this.offset;
		if (down) {
			const part = this.song.challenge?.parts[this.run.index]?.[lane];
			this.audio.play(part?.sound ?? this.song.pack * 12 + lane, undefined, part?.gain ?? 1);
			this.lit[lane] = this.time;
		}
		this.update(t, lane, down);
	}
	update(t: number, lane = -1, down = false) {
		const r = this.run,
			misses = r.misses,
			index = r.index;
		if (lane === -1) r.check(t);
		else if (down) r.press(lane, t);
		else r.release(lane, t);
		if (index !== r.index || misses !== r.misses) this.impact = this.now;
		if (index !== r.index) {
			const note = this.chart.notes[index]!;
			const milestone = r.precision > 0 && r.precision % 8 === 0;
			this.lights.commit(this.time, note, milestone, r.clean);
			// One quiet response per completed group, even for a two-thumb chord.
			if (!this.song.challenge && (note.length || milestone))
				this.audio.play(this.song.pack * 12 + (milestone ? 10 : 11), undefined, milestone ? 0.36 : 0.32);
		}
		if (misses !== r.misses) {
			if (!r.failed) this.seek(r.current!.at - timing.retry);
		}
		if (r.failed || (!r.current && t >= this.chart.duration)) {
			this.done = true;
			this.audio.stop();
		}
	}
	private schedule(e: Session["chart"]["events"][number]) {
		this.audio.play(
			this.song.challenge || e.sound >= 36 ? e.sound : this.song.pack * 12 + e.sound,
			(this.clock.origin + e.at) / 1000,
			e.gain,
		);
	}
	tick() {
		if (this.done || this.clock.frozen !== null) return;
		// Let timestamped presses and releases arrive before committing either edge.
		this.update(this.time - this.offset - timing.inputGrace);
		if (this.done) return;
		const t = this.time,
			{ events, beat } = this.chart;
		while (this.cue < 0 && this.cue * beat < t + 160)
			this.audio.play(this.song.pack * 12 + 9, (this.clock.origin + this.cue++ * beat) / 1000, 0.55);
		while (this.cursor < events.length && events[this.cursor]!.at < t + 160) {
			const e = events[this.cursor++]!;
			if (e.at + sampleDuration(e.sound) * 1000 > t) this.schedule(e);
		}
	}
}
