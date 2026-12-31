import {
	AudioLines,
	Check,
	ChevronDown,
	ChevronsUp,
	ChevronUp,
	Circle,
	Disc3,
	Download,
	Grid3X3,
	Play,
	Shuffle,
	Square,
	Trash2,
	Undo2,
	Volume2,
	VolumeX,
} from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { type AudioKit, names } from "./audio.ts";
import { BeatLibrary } from "./BeatLibrary.tsx";
import type { Challenge, Perform } from "./challenge.ts";
import { downloadWav } from "./download.ts";
import { eventTime } from "./engine.ts";
import { packs } from "./music.ts";
import { countHits, type Deck, fresh, recordHit, Transport } from "./sequencer.ts";
import { createSeededRandom } from "./utils/random.ts";

export type Custom = { name: string; cover: number; pads: number[] };
export const bank = (pack: number) => Array.from({ length: 12 }, (_, i) => pack * 12 + i);
const shortcuts = "1234567890-=";
type Draft = { current: Custom; undo: Custom[] };
function readDraft(key: string, initial: Custom | undefined, unlocked: number): Draft {
	const valid = (d: Custom) =>
		typeof d?.name === "string" &&
		d.name.length <= 24 &&
		Number.isInteger(d.cover) &&
		d.cover >= 0 &&
		d.cover < 4 &&
		Array.isArray(d.pads) &&
		d.pads.length === 12 &&
		d.pads.every((n) => Number.isInteger(n) && n >= -1 && n < unlocked * 12);
	try {
		const draft: Draft = JSON.parse(sessionStorage.getItem(key) ?? "null");
		if (valid(draft?.current) && Array.isArray(draft.undo) && draft.undo.length <= 32 && draft.undo.every(valid)) return draft;
	} catch {
		// Keep editing in memory when this tab can't read storage.
	}
	return { current: initial ?? { pads: bank(0), name: "My mix", cover: 0 }, undo: [] };
}
export function Editor({
	draftKey,
	unlocked,
	initial,
	play,
	save,
}: {
	draftKey: string;
	unlocked: number;
	initial?: Custom;
	play: (sound: number) => void;
	save: (item: Custom) => void;
}) {
	const [{ current, undo }, setDraft] = useState(() => readDraft(draftKey, initial, unlocked));
	const { pads, name, cover } = current;
	const apply = (next: Draft) => {
		setDraft(next);
		try {
			sessionStorage.setItem(draftKey, JSON.stringify(next));
		} catch {
			// Blocked storage still allows undo until leaving the editor.
		}
	};
	const edit = (patch: Partial<Custom>) => apply({ current: { ...current, ...patch }, undo: [...undo.slice(-31), current] });
	const commit = () => {
		save({ name: name.trim(), cover, pads });
		try {
			sessionStorage.removeItem(draftKey);
		} catch {
			// Saving the pack can succeed even if session storage is unavailable.
		}
	};
	const [slot, select] = useState(0);
	const [pack, choose] = useState(0);
	return (
		<>
			<div className="pf-row">
				<button
					type="button"
					aria-label="Change cover"
					className="pf-cover"
					data-color={cover}
					onClick={() => edit({ cover: (cover + 1) % 4 })}
				>
					<Disc3 />
				</button>
				<input
					autoCorrect="off"
					autoCapitalize="none"
					spellCheck={false}
					aria-label="Pack name"
					value={name}
					maxLength={24}
					onChange={(e) => edit({ name: e.target.value })}
				/>
				<button type="button" className="pf-action" disabled={!name.trim() || pads.includes(-1)} onClick={commit}>
					<Check />
					Save
				</button>
			</div>
			<div className="pf-row">
				<button
					type="button"
					onClick={() => {
						const rng = createSeededRandom(Date.now());
						edit({ pads: pads.map(() => Math.floor(rng() * 12 * unlocked)) });
					}}
				>
					<Shuffle />
					Random
				</button>
				<button type="button" onClick={() => edit({ pads: pads.map(() => -1) })}>
					<Trash2 />
					Clear
				</button>
				<button
					type="button"
					disabled={!undo.length}
					onClick={() => {
						const previous = undo.at(-1);
						if (previous) apply({ current: previous, undo: undo.slice(0, -1) });
					}}
				>
					<Undo2 /> Undo
				</button>
			</div>
			<div className="pf-bank pf-assign">
				{pads.map((p, i) => (
					<button
						type="button"
						key={i}
						aria-pressed={slot === i}
						onPointerDown={() => {
							select(i);
							if (p >= 0) play(p);
						}}
						onClick={(e) => {
							if (e.detail === 0) {
								select(i);
								if (p >= 0) play(p);
							}
						}}
					>
						{i + 1} · {names[p % 12] ?? "—"}
					</button>
				))}
			</div>
			<p>Choose a sound for pad {slot + 1}. Tap the record to change the cover.</p>
			<div className="pf-row">
				{packs.slice(0, unlocked).map((p, i) => (
					<button type="button" key={p.name} aria-pressed={pack === i} onClick={() => choose(i)}>
						{p.genre}
					</button>
				))}
			</div>
			<div className="pf-bank pf-sounds">
				{names.map((n, i) => (
					<button
						type="button"
						data-assigned={pads[slot] === pack * 12 + i}
						key={n}
						onPointerDown={() => play(pack * 12 + i)}
						onClick={(e) => {
							const sound = pack * 12 + i;
							if (e.detail === 0) play(sound);
							if (pads[slot] !== sound) edit({ pads: pads.with(slot, sound) });
						}}
					>
						{n}
					</button>
				))}
			</div>
		</>
	);
}
export function Studio({
	perform,
	returnTo,
	back,
	audio,
	custom,
	unlocked,
	storageKey,
}: {
	audio: AudioKit;
	custom?: Custom;
	unlocked: number;
	storageKey: string;
	perform: Perform;
	returnTo?: Challenge["source"];
	back: () => void;
}) {
	const [{ decks }, refresh] = useState<{ decks: Deck[] }>(() => ({
		decks: JSON.parse(localStorage.getItem(storageKey) ?? "null") ?? [fresh(), fresh()],
	}));
	const [side, switchDeck] = useState(0);
	const [seq, toggle] = useState(false);
	const [first, flip] = useState(0);
	const grid = useRef<HTMLDivElement>(null);
	const [columns, resize] = useState(4);
	const rows = useRef<HTMLDivElement>(null);
	const [overflow, setOverflow] = useState({ above: false, below: false });
	useEffect(() => {
		const node = rows.current;
		if (!node) return;
		const measure = () => {
			const above = node.scrollTop > 1;
			const below = node.scrollHeight - node.clientHeight - node.scrollTop > 1;
			setOverflow((old) => (old.above === above && old.below === below ? old : { above, below }));
		};
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		node.addEventListener("scroll", measure);
		return () => {
			observer.disconnect();
			node.removeEventListener("scroll", measure);
		};
	}, [seq, columns]);
	const history = useRef<[Deck[], Deck[]]>([[], []]);
	const edits = history.current[side]!;
	const remember = () => {
		if (edits.length >= 32) edits.shift();
		edits.push(structuredClone(deck));
	};
	useEffect(() => {
		const node = grid.current;
		if (!node) return;
		const observer = new ResizeObserver(([entry]) => {
			if (!entry) return;
			const width = entry.contentRect.width;
			const size = width >= 850 ? 16 : width >= 465 ? 8 : 4;
			resize(size);
			flip((current) => Math.floor(current / size) * size);
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, [seq]);
	const [bpm, tempo] = useState(() => Number(localStorage.getItem(storageKey + ".bpm")) || 108);
	const [accent, setAccent] = useState(false);
	const [swing, setSwing] = useState(() => Math.min(70, Math.max(50, Number(localStorage.getItem(storageKey + ".swing")) || 50)));
	const [snap, quantize] = useState(true);
	const [step, head] = useState(-1);
	const [record, arm] = useState(false);
	const deck = decks[side]!;
	const sounds = (d: Deck) => (d.pack === 4 && d.savedPads ? d.savedPads : d.pack === 3 && custom ? custom.pads : bank(d.pack));
	const [transport] = useState(() => new Transport(audio, decks, decks.map(sounds), 240000 / bpm, swing));
	const [paused, setPaused] = useState(false);
	const now = () => audio.ctx.currentTime * 1000;
	const save = (liveTap = false) => {
		if (!liveTap) transport.edit(now());
		refresh({ decks });
		localStorage.setItem(storageKey, JSON.stringify(decks));
	};
	const stop = () => {
		pending.current++;
		transport.stop();
		head(-1);
		setPaused(false);
		arm(false);
	};
	const pending = useRef(0);
	useEffect(() => {
		let id = 0,
			last = -1;
		const loop = () => {
			const current = transport.tick(now());
			if (current !== last) {
				last = current;
				head(current);
			}
			id = requestAnimationFrame(loop);
		};
		loop();
		const pause = () => {
			pending.current++;
			if (transport.state !== "playing") return;
			transport.pause(now());
			setPaused(true);
			arm(false);
		};
		const interrupt = () => {
			if (document.hidden || audio.ctx.state !== "running") pause();
		};
		document.addEventListener("visibilitychange", interrupt);
		audio.ctx.addEventListener("statechange", interrupt);
		window.addEventListener("blur", pause);
		return () => {
			pending.current++;
			cancelAnimationFrame(id);
			document.removeEventListener("visibilitychange", interrupt);
			audio.ctx.removeEventListener("statechange", interrupt);
			window.removeEventListener("blur", pause);
			transport.stop();
		};
	}, [audio, transport]);
	async function start(rec: boolean) {
		const request = ++pending.current;
		await audio.unlock();
		if (request !== pending.current || document.hidden || audio.ctx.state !== "running") return;
		transport.start(now());
		head(transport.tick(now()));
		setPaused(false);
		arm(rec);
	}
	const playing = step >= 0 && !paused;
	const strike = (row: number, stamp: number) => {
		if (audio.ctx.state !== "running") void audio.unlock();
		const sound = transport.banks[side]![row]!;
		audio.play(sound);
		if (!record || transport.state !== "playing") return;
		const t = transport.elapsed(eventTime(audio.ctx.currentTime, performance.now(), stamp));
		remember();
		recordHit(deck, row, sound, t, transport.bar, snap, transport.swingAt(t));
		save(true);
	};
	const keydown = useEffectEvent((event: KeyboardEvent) => {
		if (event.target instanceof Element && event.target.closest(".pf-library")) return;
		if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.defaultPrevented) return;
		if (event.target instanceof HTMLElement && (event.target.matches("input,select,textarea") || event.target.isContentEditable)) return;
		const index = shortcuts.indexOf(event.key);
		if (index < 0 || event.key.length !== 1) return;
		event.preventDefault();
		strike(index, event.timeStamp);
	});
	useEffect(() => {
		if (seq) return;
		window.addEventListener("keydown", keydown);
		return () => window.removeEventListener("keydown", keydown);
	}, [seq]);
	const total = countHits(deck);
	const occupied = deck.rows.reduce((mask, row) => mask | row, 0);
	const active = deck.muted || step < 0 ? 0 : 1 << step;
	return (
		<>
			<BeatLibrary
				perform={perform}
				returnTo={returnTo}
				audio={audio}
				sounds={sounds}
				back={back}
				stop={stop}
				storageKey={storageKey}
				banks={transport.banks}
				beat={{ decks, bpm, swing }}
				load={(next) => {
					stop();
					for (const [i, d] of next.decks.entries()) {
						decks[i] = d;
						transport.banks[i] = sounds(d);
					}
					history.current = [[], []];
					transport.swing = next.swing;
					transport.edit(now(), 240000 / next.bpm);
					tempo(next.bpm);
					setSwing(next.swing);
					switchDeck(0);
					flip(0);
					setAccent(false);
					localStorage.setItem(storageKey + ".bpm", String(next.bpm));
					localStorage.setItem(storageKey + ".swing", String(next.swing));
					save(true);
				}}
			/>
			<div className="pf-transport">
				{paused && (
					<div className="pf-row pf-interrupted">
						<span>Paused at step {step + 1}</span>
						<button type="button" onClick={stop}>
							Reset playhead
						</button>
					</div>
				)}
				<div className="pf-row pf-decks">
					{["A", "B"].map((s, i) => (
						<button
							type="button"
							key={s}
							aria-label={`Deck ${s}`}
							aria-description={decks[i]?.muted ? "Muted" : undefined}
							aria-pressed={i === side}
							onClick={() => switchDeck(i)}
						>
							{decks[i]?.muted ? <VolumeX size={16} /> : <span>Deck</span>} {s}
						</button>
					))}
					<select
						aria-label="Deck pack"
						value={deck.pack}
						onChange={(e) => {
							remember();
							deck.pack = Number(e.target.value);
							transport.banks[side] = sounds(deck);
							save();
						}}
					>
						{packs.slice(0, unlocked).map((p, i) => (
							<option key={p.name} value={i}>
								{p.name}
							</option>
						))}
						{deck.savedPads && <option value="4">Saved kit</option>}
						{custom && <option value="3">{custom.name}</option>}
					</select>
					<button
						className="pf-mute"
						type="button"
						aria-label={`Mute deck ${side ? "B" : "A"}`}
						aria-pressed={!!deck.muted}
						onClick={() => {
							deck.muted = !deck.muted;
							save();
						}}
					>
						{deck.muted ? <VolumeX /> : <Volume2 />}
					</button>
				</div>
				<div className="pf-row pf-controls">
					<button type="button" aria-pressed={record} onClick={() => (record ? arm(false) : start(true))}>
						<Circle />
						Rec
					</button>
					<button type="button" className="pf-action" onClick={() => (playing ? stop() : start(false))}>
						{playing ? (
							<>
								<Square />
								Stop
							</>
						) : (
							<>
								<Play />
								{paused ? "Resume" : "Play"}
							</>
						)}
					</button>
					<button
						type="button"
						aria-label="Clear deck"
						onClick={() => {
							remember();
							deck.rows.fill(0);
							deck.accents?.fill(0);
							deck.hits = [];
							save();
						}}
					>
						<Trash2 />
					</button>
					<button type="button" aria-pressed={snap} onClick={() => quantize(!snap)}>
						Quantize
					</button>
				</div>
				<div className="pf-row pf-tempo">
					<label>
						{bpm} BPM
						<input
							aria-label="Tempo"
							type="range"
							min={65}
							max={160}
							value={bpm}
							onChange={(e) => {
								tempo(+e.target.value);
								transport.edit(now(), 240000 / +e.target.value);
								localStorage.setItem(storageKey + ".bpm", e.target.value);
							}}
						/>
					</label>
					<label>
						Swing {swing}%
						<input
							aria-label="Swing"
							type="range"
							min={50}
							max={70}
							value={swing}
							aria-valuetext={swing === 50 ? "50%, straight" : swing + "%"}
							onChange={(e) => {
								transport.swing = +e.target.value;
								setSwing(transport.swing);
								transport.edit(now());
								localStorage.setItem(storageKey + ".swing", e.target.value);
							}}
						/>
					</label>
				</div>
				<div className="pf-meter pf-pattern">
					{Array.from({ length: 16 }, (_, i) => (
						<i key={i} data-hit={!!(occupied & (1 << i))} data-lit={i === step} />
					))}
				</div>
				<div className="pf-row">
					<button type="button" onClick={() => toggle(!seq)}>
						{seq ? (
							<>
								<AudioLines />
								Pads
							</>
						) : (
							<>
								<Grid3X3 />
								Step sequencer
							</>
						)}
					</button>
					{seq && (
						<button className="pf-accent" type="button" aria-pressed={accent} onClick={() => setAccent(!accent)}>
							<ChevronsUp />
							Accent
						</button>
					)}
					<button
						type="button"
						disabled={!edits.length}
						onClick={() => {
							const previous = edits.pop();
							if (!previous) return;
							deck.pack = previous.pack;
							deck.savedPads = previous.savedPads;
							transport.banks[side] = sounds(deck);
							deck.rows = previous.rows;
							deck.accents = previous.accents;
							deck.hits = previous.hits;
							save();
						}}
					>
						<Undo2 />
						Undo
					</button>
				</div>
			</div>
			{!seq && (
				<p className="pf-guide">
					{deck.muted
						? "This deck is muted. Tap the speaker to hear the loop."
						: record
							? "Recording · Tap pads to add sounds. Tap Rec again to keep listening."
							: decks.every((d) => !countHits(d))
								? "Tap Rec, play a few pads, then tap Rec again to hear your loop."
								: "Quantize snaps taps to steps. Turn up Swing for a bouncy beat."}
				</p>
			)}
			{seq ? (
				<div ref={grid} className="pf-sequence">
					{columns < 16 && (
						<div className="pf-pages">
							{Array.from({ length: 16 / columns }, (_, j) => {
								const start = j * columns;
								return (
									<button
										key={j}
										type="button"
										aria-pressed={first === start}
										aria-label={`Steps ${start + 1}–${start + columns}`}
										data-playing={step >= start && step < start + columns}
										onClick={() => flip(start)}
									>
										{start + 1}–{start + columns}
									</button>
								);
							})}
						</div>
					)}
					<div ref={rows} className="pf-steps" data-columns={columns}>
						<div className="pf-step-head" aria-hidden="true">
							<span>
								Pads {overflow.above && <ChevronUp />}
								{overflow.below && <ChevronDown />}
							</span>
							{Array.from({ length: columns }, (_, i) => (
								<span key={i} data-lit={step === first + i}>
									{first + i + 1}
								</span>
							))}
						</div>
						{sounds(deck).map((sound, row) => (
							<div key={row}>
								<button
									type="button"
									data-sounding={!!(active & deck.rows[row]!)}
									onPointerDown={() => audio.play(sound)}
									onClick={(e) => {
										if (e.detail === 0) audio.play(sound);
									}}
								>
									{names[sound % 12]}
								</button>
								{Array.from({ length: columns }, (_, j) => {
									const k = first + j,
										bit = 1 << k;
									const loud = !!((deck.accents?.[row] ?? 0) & bit);
									return (
										<button
											type="button"
											key={k}
											aria-label={`Pad ${row + 1} step ${k + 1}`}
											data-lit={step === k}
											aria-pressed={!!(deck.rows[row]! & bit)}
											aria-description={loud ? "Accented" : undefined}
											data-accent={loud}
											onClick={() => {
												remember();
												if (accent) {
													deck.rows[row] = deck.rows[row]! | bit;
													deck.accents ??= Array(12).fill(0);
													deck.accents[row] = deck.accents[row]! ^ bit;
												} else {
													deck.rows[row] = deck.rows[row]! ^ bit;
													if (deck.accents) deck.accents[row] = deck.accents[row]! & ~bit;
												}
												save();
											}}
										>
											{loud && <ChevronsUp aria-hidden="true" />}
										</button>
									);
								})}
							</div>
						))}
					</div>
				</div>
			) : (
				<div className="pf-bank pf-drums">
					{sounds(deck).map((sound, i) => (
						<button
							type="button"
							key={i}
							data-sounding={!!(active & deck.rows[i]!)}
							aria-keyshortcuts={shortcuts[i]}
							onPointerDown={(e) => strike(i, e.timeStamp)}
							onKeyDown={(e) => {
								if (e.key !== "Enter" && e.key !== " ") return;
								e.preventDefault();
								if (!e.repeat) strike(i, e.timeStamp);
							}}
							onClick={(e) => {
								if (e.detail === 0) strike(i, e.timeStamp);
							}}
						>
							<small>{shortcuts[i]}</small>
							{names[sound % 12]}
						</button>
					))}
				</div>
			)}
			<div className="pf-export">
				<p>
					{total} {total === 1 ? "hit" : "hits"} on deck {side ? "B" : "A"}.{" "}
					{seq &&
						(deck.muted
							? "Muted. Tap the speaker to hear this deck."
							: accent
								? "Tap a step to make it louder. Tap again to soften it."
								: overflow.below
									? "Scroll for more pads. Tap a step to edit."
									: "Tap a step to add or remove a hit.")}
				</p>
				<button
					type="button"
					onClick={() => downloadWav(audio.exportLoop(transport), `pulse-foundry-${bpm}bpm.wav`)}
					disabled={!decks.some((d) => !d.muted && countHits(d) > 0)}
					title="Download one bar from all unmuted decks"
				>
					<Download size={18} /> Export WAV
				</button>
			</div>
		</>
	);
}
