import { ArrowLeft, Library, ListMusic, Play, Square, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AudioKit } from "./audio.ts";
import { type Challenge, makeChallenge, type Perform } from "./challenge.ts";
import { downloadWav } from "./download.ts";
import { SavedSongs, type SongFiles } from "./SavedSongs.tsx";
import { SongBuilder } from "./SongBuilder.tsx";
import { countHits, type Deck, patternMask, Transport } from "./sequencer.ts";
import { encodeWav } from "./wav.ts";

type Beat = { decks: Deck[]; bpm: number; swing: number };
export type Entry = Beat & { name: string };
type Shelf = SongFiles & { beats: Entry[]; previous?: Beat };

function snapshot(beat: Beat, banks: number[][]) {
	const copy = structuredClone(beat);
	for (const [i, d] of copy.decks.entries())
		if (d.pack === 3) {
			d.pack = 4;
			d.savedPads = banks[i]!.slice();
		}
	return copy;
}

export function BeatLibrary({
	perform,
	returnTo,
	audio,
	sounds,
	storageKey,
	beat,
	banks,
	load,
	stop,
	back,
}: {
	audio: AudioKit;
	sounds: (deck: Deck) => number[];
	storageKey: string;
	perform: Perform;
	returnTo?: Challenge["source"];
	beat: Beat;
	banks: number[][];
	load: (beat: Beat) => void;
	stop: () => void;
	back: () => void;
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	const key = storageKey + ".library.v1";
	const [shelf, setShelf] = useState<Shelf>(() => JSON.parse(localStorage.getItem(key) ?? "null") ?? { beats: [] });
	const [name, setName] = useState("");
	const [remove, confirmRemove] = useState<string>();
	const [error, setError] = useState("");
	const preview = useRef<Transport | null>(null);
	const frame = useRef(0);
	const [active, setActive] = useState<Entry | null>(null);
	const [view, setView] = useState<"My beats" | "My song" | "Saved songs">("My beats");
	function navigate(next: typeof view) {
		setError("");
		setView(next);
		dialog.current?.scrollTo(0, 0);
	}
	const [visible, setVisible] = useState(false);
	useEffect(() => {
		if (!returnTo) return;
		setView(returnTo);
		setVisible(true);
		dialog.current?.showModal();
	}, [returnTo]);
	function challenge(name: string, bars: Entry[], source: Challenge["source"]) {
		const track = makeChallenge(name, bars, sounds, source);
		if (!track) {
			setError("Add an unmuted hit to play this song.");
			return;
		}
		perform(track);
	}
	const strip = useRef<HTMLSpanElement>(null);
	const lit = useRef<Element | null>(null);
	const stopPreview = useCallback(() => {
		cancelAnimationFrame(frame.current);
		preview.current?.stop();
		preview.current = null;
		setActive(null);
		lit.current?.removeAttribute("data-lit");
		lit.current = null;
	}, []);
	useEffect(() => {
		const interrupt = () => {
			if (document.hidden || audio.ctx.state !== "running") stopPreview();
		};
		window.addEventListener("blur", stopPreview);
		document.addEventListener("visibilitychange", interrupt);
		audio.ctx.addEventListener("statechange", interrupt);
		return () => {
			window.removeEventListener("blur", stopPreview);
			document.removeEventListener("visibilitychange", interrupt);
			audio.ctx.removeEventListener("statechange", interrupt);
			stopPreview();
		};
	}, [audio, stopPreview]);
	async function listen(entry: Entry) {
		stopPreview();
		if (active === entry) return;
		const player = new Transport(audio, entry.decks, entry.decks.map(sounds), 240000 / entry.bpm, entry.swing);
		preview.current = player;
		setActive(entry);
		setError("");
		try {
			await audio.unlock();
		} catch {
			if (preview.current === player) {
				stopPreview();
				setError("Couldn’t start audio. Try again.");
			}
			return;
		}
		if (preview.current !== player) return;
		if (!dialog.current?.open || document.hidden || audio.ctx.state !== "running") {
			stopPreview();
			return;
		}
		player.start(audio.ctx.currentTime * 1000);
		let last = -1;
		function tick() {
			const next = player.tick(audio.ctx.currentTime * 1000);
			// Only update the active strip as the playhead advances.
			if (next !== last && strip.current) {
				last = next;
				lit.current?.removeAttribute("data-lit");
				lit.current = strip.current.children.item(next);
				lit.current?.setAttribute("data-lit", "true");
			}
			frame.current = requestAnimationFrame(tick);
		}
		tick();
	}
	const clean = name.trim();
	const duplicate = shelf.beats.some((b) => b.name.toLowerCase() === clean.toLowerCase());
	const empty = !beat.decks.some((d) => countHits(d));
	function persist(next: Shelf) {
		try {
			localStorage.setItem(key, JSON.stringify(next));
			setShelf(next);
			setError("");
			return true;
		} catch {
			setError("Storage full. Remove a saved beat or song to make space.");
			return false;
		}
	}
	function open(target: Beat) {
		if (!empty && !persist({ ...shelf, previous: snapshot(beat, banks) })) return;
		stopPreview();
		load(structuredClone(target));
		dialog.current?.close();
	}
	return (
		<>
			<header className="pf-studio-head">
				<button type="button" aria-label="Career" onClick={back}>
					<ArrowLeft />
				</button>
				<h2>Free Play</h2>
				<button
					type="button"
					onClick={() => {
						stop();
						setName("");
						confirmRemove(undefined);
						setError("");
						setVisible(true);
						dialog.current?.showModal();
					}}
				>
					<Library /> My beats
				</button>
			</header>
			<dialog
				className="pf-library"
				ref={dialog}
				onClose={() => {
					stopPreview();
					setView("My beats");
					setVisible(false);
				}}
				aria-label={view}
			>
				<header className="pf-song-header">
					<button
						type="button"
						aria-label={view === "Saved songs" ? "Back to My song" : view === "My song" ? "Back to My beats" : "Back to Free Play"}
						onClick={() => (view === "My beats" ? dialog.current?.close() : navigate(view === "Saved songs" ? "My song" : "My beats"))}
					>
						<ArrowLeft />
					</button>
					<h2>{view}</h2>
					{view !== "Saved songs" && (
						<button
							type="button"
							onClick={() => {
								stopPreview();
								confirmRemove(undefined);
								navigate(view === "My beats" ? "My song" : "Saved songs");
							}}
						>
							{view === "My beats" ? (
								<>
									<ListMusic />
									My song
								</>
							) : (
								<>
									<Library />
									Songs
								</>
							)}
						</button>
					)}
				</header>
				{view === "Saved songs" ? (
					<>
						{error && <p role="alert">{error}</p>}
						<SavedSongs
							perform={(name, bars) => challenge(name, bars, "Saved songs")}
							files={shelf}
							save={(patch) => persist({ ...shelf, ...patch })}
							back={() => navigate("My song")}
							download={(bars, filename) => {
								try {
									const { mix } = audio.mixSong(
										bars.map(({ decks, bpm, swing }) => ({ decks, banks: decks.map(sounds), bar: 240000 / bpm, swing })),
									);
									downloadWav(encodeWav(mix, audio.ctx.sampleRate), filename);
									setError("");
								} catch {
									setError("Couldn’t export this song. Try again.");
								}
							}}
						/>
					</>
				) : view === "My song" ? (
					<>
						{error && <p role="alert">{error}</p>}
						<SongBuilder
							perform={() => challenge("My song", shelf.song ?? [], "My song")}
							audio={audio}
							sounds={sounds}
							beats={shelf.beats}
							song={shelf.song ?? []}
							save={(song) => persist({ ...shelf, song })}
						/>
					</>
				) : (
					<>
						<form
							onSubmit={(event) => {
								event.preventDefault();
								if (!clean || duplicate || empty) return;
								if (persist({ ...shelf, beats: [{ ...snapshot(beat, banks), name: clean }, ...shelf.beats] })) setName("");
							}}
						>
							<input
								aria-label="Beat name"
								placeholder="Name your beat"
								maxLength={32}
								autoComplete="off"
								autoCorrect="off"
								autoCapitalize="none"
								spellCheck={false}
								value={name}
								onChange={(event) => setName(event.target.value)}
							/>
							<button type="submit" className="pf-action" disabled={empty || duplicate || !clean}>
								Save beat
							</button>
						</form>
						<p role="status">
							{error ||
								(duplicate
									? "That name is taken. Try another."
									: empty
										? "Add a hit in Free Play to save a beat."
										: "Saved on this device. Opening a beat keeps your last mix here.")}
						</p>
						{shelf.previous && (
							<button className="pf-return" type="button" onClick={() => shelf.previous && open(shelf.previous)}>
								Restore previous mix
							</button>
						)}
						{visible &&
							shelf.beats.map((entry) => {
								const mask = patternMask(entry.decks, entry.swing);
								return (
									<div className="pf-entry" key={entry.name}>
										{remove === entry.name ? (
											<>
												<strong>Delete {entry.name}?</strong>
												<button type="button" onClick={() => confirmRemove(undefined)}>
													Keep
												</button>
												<button
													type="button"
													onClick={() => {
														if (persist({ ...shelf, beats: shelf.beats.filter((b) => b !== entry) })) confirmRemove(undefined);
													}}
												>
													Delete
												</button>
											</>
										) : (
											<>
												<button type="button" aria-label={"Open " + entry.name} onClick={() => open(entry)}>
													<span>
														{entry.name}
														<small>{mask ? `${entry.bpm} BPM · ${entry.swing}% swing` : "Muted"}</small>
														<span ref={active === entry ? strip : undefined} className="pf-meter pf-pattern" aria-hidden="true">
															{Array.from({ length: 16 }, (_, i) => (
																<i key={i} data-hit={!!(mask & (1 << i))} />
															))}
														</span>
													</span>
												</button>
												<button
													type="button"
													disabled={!mask}
													aria-label={active === entry ? `Stop preview ${entry.name}` : `Preview ${entry.name}`}
													aria-pressed={active === entry}
													onClick={() => void listen(entry)}
												>
													{active === entry ? <Square /> : <Play />}
												</button>
												<button
													type="button"
													aria-label={`Delete ${entry.name}`}
													onClick={() => {
														if (active === entry) stopPreview();
														confirmRemove(entry.name);
													}}
												>
													<Trash2 />
												</button>
											</>
										)}
									</div>
								);
							})}
					</>
				)}
			</dialog>
		</>
	);
}
