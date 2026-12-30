import { AudioLines, Check, Eye, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { AudioKit } from "./audio.ts";
import { eventTime } from "./engine.ts";

const key = "pulse.calibration.v1";
const period = 750;
const taps = 6;
const clamp = (ms: number) => (Number.isFinite(ms) ? Math.max(-300, Math.min(300, Math.round(ms))) : 0);

export function offsets(): { audio: number; visual: number } {
	try {
		const data = JSON.parse(localStorage.getItem(key) ?? "{}");
		return { audio: clamp(data.audio), visual: clamp(data.visual) };
	} catch {
		return { audio: 0, visual: 0 };
	}
}

type Mode = "audio" | "visual";
type Test = { mode: Mode; start: number; last: number; errors: number[] };

export function Calibration({ audio, close }: { audio: AudioKit; close: () => void }) {
	const [value, setValue] = useState(offsets);
	const [test, setTest] = useState<Test | null>(null);
	const [count, setCount] = useState(0);
	const [notice, setNotice] = useState("Start with sound, then match the light.");
	const light = useRef<HTMLSpanElement>(null);
	const pad = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (!test) return;
		let frame = 0,
			beat = 0;
		const draw = () => {
			const now = audio.ctx.currentTime * 1000;
			if (test.mode === "audio") {
				while (test.start + beat * period < now + 160) {
					const at = test.start + beat++ * period;
					if (at >= now) audio.play(9, at / 1000, 0.85);
				}
			} else if (light.current) {
				const elapsed = now - test.start;
				light.current.style.opacity = elapsed >= 0 && elapsed % period < 150 ? "1" : ".12";
			}
			frame = requestAnimationFrame(draw);
		};
		const interrupt = () => {
			if (document.hidden || audio.ctx.state !== "running") {
				setTest(null);
				setNotice("Test paused. Start again when you’re ready.");
			}
		};
		pad.current?.focus({ preventScroll: true });
		draw();
		document.addEventListener("visibilitychange", interrupt);
		audio.ctx.addEventListener("statechange", interrupt);
		return () => {
			cancelAnimationFrame(frame);
			document.removeEventListener("visibilitychange", interrupt);
			audio.ctx.removeEventListener("statechange", interrupt);
			audio.stop();
		};
	}, [test, audio]);

	async function start(mode: Mode) {
		await audio.unlock();
		setCount(0);
		setTest({ mode, start: audio.ctx.currentTime * 1000 + 500, last: -1, errors: [] });
	}

	function tap(stamp: number) {
		if (!test) return;
		const elapsed = eventTime(audio.ctx.currentTime, performance.now(), stamp) - test.start;
		const beat = Math.round(elapsed / period);
		if (beat <= test.last) return;
		test.last = beat;
		test.errors.push(elapsed - beat * period);
		setCount(test.errors.length);
		if (test.errors.length < taps) return;
		const sorted = test.errors.sort((a, b) => a - b);
		const median = (sorted[2]! + sorted[3]!) / 2;
		// A visual tap includes both the display delay and the player's response.
		// Delay the falling notes until that tap aligns with the audio tap.
		if (test.mode === "audio") {
			setValue({ ...value, audio: clamp(median) });
			setNotice("Sound set. Now match the light.");
		} else {
			setValue({ ...value, visual: clamp(value.audio - median) });
			setNotice("Light set. Save to use these timings on this device.");
		}
		setTest(null);
	}

	if (test)
		return (
			<>
				<p>Tap with each {test.mode === "audio" ? "click" : "pulse of light"} or press Space.</p>
				<button
					type="button"
					ref={pad}
					style={{ width: "100%", minHeight: 144, touchAction: "none", fontSize: "1.25rem" }}
					onPointerDown={(event) => tap(event.timeStamp)}
					onKeyDown={(event) => {
						if (event.code === "Space" || event.key === "Enter") {
							event.preventDefault();
							if (!event.repeat) tap(event.timeStamp);
						}
					}}
				>
					{test.mode === "visual" && (
						<span
							aria-hidden="true"
							ref={light}
							style={{
								display: "inline-block",
								background: "currentColor",
								width: 38,
								height: 38,
								borderRadius: "50%",
								boxShadow: "0 0 22px currentColor",
								opacity: 0,
							}}
						/>
					)}
					Tap · {count} / {taps}
				</button>
				<div className="pf-row">
					<button type="button" onClick={() => setTest(null)}>
						Cancel test
					</button>
				</div>
			</>
		);

	return (
		<>
			<p aria-live="polite">{notice}</p>
			<div className="pf-row">
				<button type="button" onClick={() => start("audio")}>
					<AudioLines />
					Test sound
				</button>
				<button type="button" onClick={() => start("visual")}>
					<Eye />
					Test light
				</button>
			</div>
			{(["audio", "visual"] as const).map((mode) => (
				<label key={mode} className="pf-row">
					{mode === "audio" ? "Audio" : "Visual"} · {value[mode]} ms
					<input
						type="range"
						aria-label={mode === "audio" ? "Audio offset" : "Visual offset"}
						min={-300}
						max={300}
						step={1}
						value={value[mode]}
						onChange={(e) => setValue({ ...value, [mode]: Number(e.target.value) })}
					/>
				</label>
			))}
			<p>Raise Audio for late taps. Raise Visual to delay the notes.</p>
			<div className="pf-row">
				<button
					type="button"
					onClick={() => {
						setValue({ audio: 0, visual: 0 });
						setNotice("Both timings reset. Save to keep them.");
					}}
				>
					<RotateCcw />
					Reset
				</button>
				<button
					type="button"
					className="pf-action"
					onClick={() => {
						try {
							localStorage.setItem(key, JSON.stringify(value));
							close();
						} catch {
							setNotice("This device couldn’t save your timing. Check storage settings.");
						}
					}}
				>
					<Check />
					Save
				</button>
			</div>
		</>
	);
}
