import "./instrument.css";
import { Circle, Diamond, Hexagon, Link2, Pause, Triangle } from "lucide-react";
import { useEffect, useRef } from "react";
import { factor, type MissReason, type Note, position, retryLimit, timing } from "./engine.ts";
import type { Session } from "./session.ts";

const retryHint: Record<MissReason, string> = {
	beat: "Tap on the line",
	pad: "Match shapes",
	pair: "Both together",
	release: "Hold longer",
};
const laneWidth = 25;
const noteWidth = 21;
const lanes = [Hexagon, Triangle, Circle, Diamond];
// Kick shock front, snare wires, hat ticks and split clap fans.
const strikes = [
	"M9 40 Q50 -11 91 40 M22 40 Q50 9 78 40",
	"M13 39 L24 20 L33 34 L45 7 L56 36 L65 17 L73 37 L87 23",
	"M20 34 L30 13 M39 32 L50 5 M57 32 L68 10 M74 36 L82 19",
	"M36 38 L9 19 M41 33 L27 7 M59 33 L73 7 M64 38 L91 19",
];
// Ten two-thumb groups cover approach, late judgments and both 300 ms offsets.
const slots = Array.from({ length: 20 }, (_, i) => i);
export function Board({
	game,
	keys,
	visual,
	pause,
	finish,
}: {
	game: Session;
	keys: string[];
	visual: number;
	pause: () => void;
	finish: () => void;
}) {
	const board = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const root = board.current!;
		const pads = root.querySelectorAll<HTMLElement>(".pf-pad");
		const channels = root.querySelectorAll<HTMLElement>(".pf-lane");
		const bursts = root.querySelectorAll<SVGSVGElement>(".pf-impact");
		const sparks = root.querySelectorAll<SVGSVGElement>(".pf-sparks");
		const markers = root.querySelectorAll<HTMLElement>(".pf-beat");
		const dial = root.querySelector<HTMLElement>(".pf-dial")!;
		const pool = root.querySelectorAll<HTMLElement>(".pf-note");
		const labels = root.querySelectorAll<HTMLElement>("output span");
		for (const label of labels) label.textContent = "";
		let activeLabel = 0;
		const meter = root.querySelector<HTMLElement>(".pf-progress i")!;
		const score = root.querySelector<HTMLElement>("strong")!;
		const streak = root.querySelector<HTMLElement>(".pf-chain")!;
		const retryCount = root.querySelector<HTMLElement>(".pf-retries")!;
		const lives = root.querySelectorAll<HTMLElement>(".pf-meter i");
		const keyboard = (e: KeyboardEvent) => {
			if (e.repeat) return;
			if (e.key === "Escape" && e.type === "keydown") {
				pause();
				return;
			}
			const lane = keys.indexOf(e.key.toUpperCase());
			if (lane >= 0) {
				e.preventDefault();
				game.hit(lane, e.timeStamp, e.type === "keydown");
			}
		};
		let misses = -1;
		let frame = 0,
			lastImpact = -Infinity,
			previous = "";
		const { run: r, chart } = game;
		let used = 0;
		function place(n: Note, t: number, held: number, demo: boolean) {
			const y = position(n.at, t);
			for (let k = 0; k < 4; k++)
				if (n.mask & (1 << k)) {
					const el = pool[used++]!;
					const holding = !!(held & (1 << k));
					if (el.classList.contains("pf-demo") !== demo) el.classList.toggle("pf-demo", demo);
					if (el.hidden) el.hidden = false;
					if (el.dataset.lane !== String(k)) {
						el.dataset.lane = String(k);

						el.style.left = `${k * laneWidth + (laneWidth - noteWidth) / 2}%`;
					}
					if (el.dataset.held !== String(holding)) el.dataset.held = String(holding);
					const linked = String((n.mask & (n.mask - 1)) !== 0);
					if (el.dataset.link !== linked) el.dataset.link = linked;
					// A linked pair shares one mechanical tie. Its length follows the lane mask.
					if (el.dataset.linkSpan !== String(n.mask >> (k + 1))) {
						const span = n.mask >> (k + 1);
						el.dataset.linkSpan = String(span);
						el.style.setProperty("--tie", span ? ((Math.log2(span) + 1) * 100 * laneWidth) / noteWidth + "%" : "0%");
					}
					el.style.bottom = `${holding ? 0 : Math.max(0, 1 - y) * 100}%`;
					el.style.height = `${(Math.max(0, n.length - (holding ? Math.max(0, t - n.at) : 0)) / timing.approach) * 100}%`;
				}
		}
		function draw() {
			game.tick();
			if (game.done) {
				finish();
				return;
			}
			const t = game.time - visual;
			used = 0;
			// Demonstrations use the same chart clock and pool, including after a seek.
			// Keep the scheduler's 160 ms lookahead independent of visible pad timing.
			let demoMask = 0;
			for (const n of chart.demos) {
				const age = t - n.at;
				if (age < -timing.approach) break;
				if (age >= Math.max(n.length, 160)) continue;
				if (age >= 0) demoMask |= n.mask;
				if (age < n.length) place(n, t, age >= 0 ? n.mask : 0, true);
			}
			for (let i = r.index; i < chart.notes.length; i++) {
				const n = chart.notes[i]!;
				if (n.at - t > timing.approach) break;

				place(n, t, i === r.index ? r.held : 0, false);
			}
			while (used < pool.length && !pool[used]!.hidden) pool[used++]!.hidden = true;
			const beat = game.beatAt(t);
			// Recompute short beat markers from the same absolute clock as the notes.
			for (let j = 0; j < markers.length; j++) {
				const tick = Math.floor(beat) + j + 1;
				const at = game.beatTime(tick);
				const distance = (at - t) / timing.approach;
				const marker = markers[j]!;
				if (distance >= 1 || tick < 0 || at >= chart.duration) {
					if (!marker.hidden) marker.hidden = true;
					continue;
				}
				if (marker.hidden) marker.hidden = false;
				marker.style.bottom = distance * 100 + "%";
				marker.classList.toggle("pf-downbeat", tick % 4 === 0);
			}
			// Give the player a lead-in before the first downbeat of the echo.
			const echoSoon = r.current && r.current.at - t <= chart.beat * 0.45;
			const listen = game.lesson && beat >= 0 && Math.floor(beat / 4) % 2 === 0 && !echoSoon;
			for (let k = 0; k < 4; k++) {
				const delta = t - game.lit[k]!;
				const down = !!((r.held | demoMask) & (1 << k));
				const tail = t - game.lights.releases[k]!;
				const release = tail >= 0 && tail < 420 && tail <= delta;
				const progress = release ? tail / 420 : delta / 240;
				const burst = bursts[k]!;
				const visible = progress >= 0 && progress < 1;
				if (visible) {
					burst.style.visibility = "visible";
					burst.style.opacity = String((1 - progress) ** 1.6);
					burst.style.transform = `translateY(${-progress * 34}%) scale(${0.45 + 0.65 * (1 - (1 - progress) ** 3)})`;
					burst.classList.toggle("pf-release", release);
				} else if (burst.style.visibility === "visible") burst.style.visibility = "hidden";
				const spark = sparks[k]!;
				const flight = release ? progress : delta / 370;
				if (flight >= 0 && flight < 1) {
					spark.style.visibility = "visible";
					spark.style.opacity = String((1 - flight) ** 1.35);
					spark.style.transform = `translateY(${-48 * flight * (2 - flight)}%) scale(${0.28 + 0.72 * Math.sqrt(flight)})`;
				} else if (spark.style.visibility === "visible") spark.style.visibility = "hidden";
				const next = r.current;
				const hint = game.lesson && !listen && next && next.at - t < 290 && next.mask & (1 << k);
				const channel = channels[k]!;
				const cued = !!(next && next.at - t < 225 && next.mask & (1 << k));
				channel.classList.toggle("pf-ready", cued);
				pads[k]!.classList.toggle("pf-cued", cued);
				channel.classList.toggle("pf-struck", down || (delta >= 0 && delta < 260));
				pads[k]!.classList.toggle("pf-on", !!(hint || down || (delta >= 0 && delta < 160)));
			}
			const mult = factor(r.streak);
			const until = r.current ? r.current.at - t : 0;
			const coaching = r.lastMiss && until > 190 && until <= timing.retry - 400;
			const text =
				coaching && r.lastMiss
					? retryHint[r.lastMiss]
					: game.now - game.impact < (r.lastMiss ? 400 : 500)
						? r.feedback
						: beat < 0
							? String(Math.ceil(-beat))
							: game.lesson
								? listen
									? "Listen"
									: "Your turn"
								: "";
			if (previous !== text || lastImpact !== game.impact) {
				// Alternate two pre-mounted labels so consecutive judgments restart CSS
				// animations without a synchronous layout read in the audio-clock frame.
				labels[activeLabel]!.textContent = "";
				activeLabel = 1 - activeLabel;
				const label = labels[activeLabel]!;
				label.dataset.judge = coaching ? "Coach" : text;
				const award = text === "Perfect" && r.precision > 0 && r.precision % 8 === 0;
				label.textContent = award ? `${r.precision} Perfect` : text;
				label.classList.toggle("pf-award", award);
				previous = text;
				lastImpact = game.impact;
			}
			const value = String(r.score).padStart(6, "0");
			if (score.textContent !== value || misses !== r.misses) {
				score.textContent = value;
				dial.textContent = mult === 6 ? "MAX" : "×" + mult;
				dial.style.setProperty("--charge", Math.min(100, r.streak * 5) + "%");
				root.dataset.max = String(mult === 6);
				streak.textContent = r.clean + " streak";
			}
			if (misses !== r.misses) {
				misses = r.misses;
				const left = retryLimit - misses;
				retryCount.textContent = "Retries " + left;
				retryCount.dataset.low = String(left <= 2);
				for (let i = 0; i < retryLimit; i++) lives[i]!.dataset.lit = String(i >= r.misses);
			}
			meter.style.transform = `scaleX(${Math.max(0, t / chart.duration)})`;
			frame = requestAnimationFrame(draw);
		}
		draw();
		window.addEventListener("keydown", keyboard);
		window.addEventListener("keyup", keyboard);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("keydown", keyboard);
			window.removeEventListener("keyup", keyboard);
		};
	}, [game, keys, visual, pause, finish]);
	return (
		<div ref={board} className="pf-board">
			<div className="pf-hud">
				<div>
					<small>{game.song.name}</small>
					<strong />
				</div>
				<b className="pf-dial" />
				<div>
					<b className="pf-chain" />
					<span className="pf-retries" role="status" />
					<div className="pf-meter" aria-hidden="true">
						{slots.slice(0, retryLimit).map((i) => (
							<i key={i} />
						))}
					</div>
				</div>
				<button type="button" aria-label="Pause" onClick={pause}>
					<Pause />
				</button>
			</div>
			<div className="pf-progress">
				<i />
			</div>
			<output>
				<span />
				<span />
			</output>
			<div className="pf-rails">
				{slots.slice(0, 5).map((i) => (
					<div key={i} className="pf-beat" aria-hidden="true" hidden />
				))}
				{lanes.map((Icon, i) => (
					<div className="pf-lane" key={i} data-lane={i}>
						<Icon />
						<svg className="pf-sparks" viewBox="0 0 100 54" aria-hidden="true" fill="currentColor">
							<path d="M8 10l5 7-3 2zM24 28l4 2-1 5-3-3zM81 12l5-8-2 10zM68 26l2-6 2 4-3 6zM46 2l3 8-3 2zM95 23l-4 6-2-2z" />
							<path
								fill="white"
								d="M29 3l1 5 4 1-4 1-1 5-1-5-4-1 4-1zM91 12l1 4 3 1-3 1-1 4-1-4-3-1 3-1zM13 33l3 3-2 3-3-3zM60 12l2 3-2 3-2-3z"
							/>
						</svg>
						<svg
							className="pf-impact"
							viewBox="0 0 100 48"
							fill="none"
							stroke="currentColor"
							strokeWidth="3.5"
							strokeLinecap="round"
							strokeLinejoin="round"
							aria-hidden="true"
						>
							<path d={strikes[i]} />
							<path d="M12 31 L30 23 L38 30 L50 7 L62 30 L70 23 L88 31 M25 40 H75" />
						</svg>
					</div>
				))}
				{slots.map((i) => (
					<div className="pf-note" style={{ width: noteWidth + "%" }} hidden key={i}>
						<i>
							<Link2 />
							{lanes.map((Icon, j) => (
								<Icon key={j} />
							))}
						</i>
					</div>
				))}
			</div>
			<div className="pf-pads">
				{lanes.map((Icon, i) => (
					<button
						key={i}
						type="button"
						data-lane={i}
						className="pf-pad"
						aria-label={keys[i]}
						onPointerDown={(e) => {
							e.currentTarget.setPointerCapture(e.pointerId);
							game.hit(i, e.timeStamp, true);
						}}
						onLostPointerCapture={(e) => game.hit(i, e.timeStamp, false)}
						onPointerUp={(e) => game.hit(i, e.timeStamp, false)}
					>
						<span className="pf-face" aria-hidden="true">
							<Icon />
							<b>{keys[i]}</b>
						</span>
					</button>
				))}
			</div>
		</div>
	);
}
