import { ArrowDown, ArrowUp, Download, Gamepad2, Play, Plus, Square, Undo2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AudioKit } from "./audio.ts";
import type { Entry } from "./BeatLibrary.tsx";
import { downloadWav } from "./download.ts";
import { type Deck, patternMask } from "./sequencer.ts";
import { encodeWav } from "./wav.ts";

export function SongBuilder({
	perform,
	audio,
	sounds,
	beats,
	song,
	save,
}: {
	audio: AudioKit;
	sounds: (deck: Deck) => number[];
	beats: Entry[];
	song: Entry[];
	save: (next: Entry[]) => boolean;
	perform: () => void;
}) {
	const choices = beats.filter((entry) => patternMask(entry.decks, entry.swing));
	const history = useRef<Entry[][]>([]);
	const list = useRef<HTMLOListElement>(null);
	function edit(next: Entry[]) {
		if (save(next)) {
			history.current.push(song);
			if (history.current.length > 32) history.current.shift();
		}
	}
	const [pick, select] = useState(0);
	const [current, mark] = useState(-1);
	const [error, setError] = useState("");
	const request = useRef(0);
	const frame = useRef(0);
	const playing = current >= 0;
	useEffect(() => {
		const node = list.current;
		if (!node || current < 0) return;
		const row = node.children.item(current);
		if (!row) return;
		const bounds = node.getBoundingClientRect(),
			item = row.getBoundingClientRect();
		if (item.top < bounds.top || item.bottom > bounds.bottom) row.scrollIntoView({ block: "nearest" });
	}, [current]);
	const seconds = song.reduce((sum, entry) => sum + 240 / entry.bpm, 0);
	const stop = useCallback(() => {
		request.current++;
		cancelAnimationFrame(frame.current);
		audio.stop();
		mark(-1);
	}, [audio]);
	useEffect(() => {
		function interrupt() {
			if (document.hidden || audio.ctx.state !== "running") stop();
		}
		window.addEventListener("blur", stop);
		document.addEventListener("visibilitychange", interrupt);
		audio.ctx.addEventListener("statechange", interrupt);
		return () => {
			window.removeEventListener("blur", stop);
			document.removeEventListener("visibilitychange", interrupt);
			audio.ctx.removeEventListener("statechange", interrupt);
			stop();
		};
	}, [audio, stop]);
	function mix() {
		return audio.mixSong(song.map(({ decks, bpm, swing }) => ({ decks, banks: decks.map(sounds), bar: 240000 / bpm, swing })));
	}
	async function play() {
		const id = ++request.current;
		setError("");
		mark(0);
		try {
			await audio.unlock();
			if (request.current !== id) return;
			if (document.hidden || audio.ctx.state !== "running") {
				stop();
				return;
			}
			const barAt = audio.playSong(mix());
			let last = 0;
			function tick() {
				const next = barAt();
				if (next !== last) {
					mark(next);
					last = next;
				}
				frame.current = requestAnimationFrame(tick);
			}
			tick();
		} catch {
			if (request.current === id) {
				stop();
				setError("Couldn’t play this song. Try fewer bars.");
			}
		}
	}
	function move(index: number, to: number) {
		const next = song.slice();
		next.splice(to, 0, ...next.splice(index, 1));
		edit(next);
	}
	return (
		<div className="pf-arrange">
			<p>{choices.length ? "Choose a beat. Tap Add bar again to repeat it." : "Save a beat with an unmuted hit in My beats first."}</p>
			<div className="pf-add">
				<select aria-label="Saved beat" disabled={!choices.length} value={pick} onChange={(e) => select(Number(e.target.value))}>
					{!choices.length && <option value={0}>No beats yet</option>}
					{choices.map((entry, i) => (
						<option key={entry.name} value={i}>
							{entry.name}
						</option>
					))}
				</select>
				<button type="button" disabled={playing || !choices.length || song.length >= 16} onClick={() => edit([...song, choices[pick]!])}>
					<Plus />
					Add bar
				</button>
			</div>
			<div className="pf-song-summary">
				<strong>{playing ? `Bar ${current + 1} of ${song.length}` : `${song.length} / 16 bars`}</strong>
				<span>{seconds.toFixed(1)} s</span>
				<button
					type="button"
					disabled={playing || !history.current.length}
					onClick={() => {
						const previous = history.current.at(-1);
						if (previous && save(previous)) history.current.pop();
					}}
				>
					<Undo2 />
					Undo
				</button>
			</div>
			<div className="pf-row">
				<button type="button" className="pf-action" disabled={!song.length} onClick={() => (playing ? stop() : void play())}>
					{playing ? (
						<>
							<Square />
							Stop song
						</>
					) : (
						<>
							<Play />
							Play song
						</>
					)}
				</button>
				<button
					type="button"
					disabled={!song.length}
					onClick={() => {
						try {
							downloadWav(encodeWav(mix().mix, audio.ctx.sampleRate), "pulse-foundry-song.wav");
							setError("");
						} catch {
							setError("Couldn’t export this song. Try fewer bars.");
						}
					}}
				>
					<Download />
					Song WAV
				</button>
			</div>
			<button
				type="button"
				disabled={!song.length}
				className="pf-perform"
				onClick={() => {
					stop();
					perform();
				}}
			>
				<Gamepad2 />
				Play on pads
			</button>
			{error && <p role="alert">{error}</p>}
			<ol ref={list} aria-label="Song bars">
				{song.map((entry, i) => (
					<li key={i} aria-current={current === i ? "step" : undefined}>
						<b>{i + 1}</b>
						<span>
							{entry.name}
							<small>{entry.bpm} BPM</small>
						</span>
						<button type="button" aria-label={`Move bar ${i + 1} up`} disabled={playing || i === 0} onClick={() => move(i, i - 1)}>
							<ArrowUp />
						</button>
						<button
							type="button"
							aria-label={`Move bar ${i + 1} down`}
							disabled={playing || i === song.length - 1}
							onClick={() => move(i, i + 1)}
						>
							<ArrowDown />
						</button>
						<button
							type="button"
							aria-label={`Remove bar ${i + 1}`}
							disabled={playing}
							onClick={() => edit(song.filter((_, n) => n !== i))}
						>
							<X />
						</button>
					</li>
				))}
			</ol>
			<p>Saved on this device. Each bar keeps its own tempo and sounds.</p>
		</div>
	);
}
