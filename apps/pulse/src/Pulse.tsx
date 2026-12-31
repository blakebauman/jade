import type { PulseQA } from "./vite-env.d.ts";
import "@fontsource-variable/lexend";
import "./pulse.css";
import "./menus.css";
import "./career.css";
import {
	ArrowLeft,
	Disc3,
	Gift,
	GraduationCap,
	Grid2X2,
	Headphones,
	LockKeyhole,
	Play,
	Settings,
	SlidersHorizontal,
	Star,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AudioKit } from "./audio.ts";
import { Board } from "./Board.tsx";
import { Calibration, offsets } from "./Calibration.tsx";
import type { Playable } from "./challenge.ts";
import { firstStarPercent, type MissReason, missReasons, type Run } from "./engine.ts";
import { compile, drills, lessons, packs, songs, type Track } from "./music.ts";
import { PackReward } from "./PackReward.tsx";
import { qualityHints, qualityModes, readQuality } from "./quality.ts";
import { type Custom, Editor, Studio } from "./Studio.tsx";
import { Session } from "./session.ts";
import { createStage } from "./stage.ts";

type Props = {
	storageKey: string;
	logoSrc?: string;
	onExit?: () => void;
	onFinish?: (score: number, stars: number, streak: number) => void;
	muted?: boolean;
};
type Save = { stars: Record<string, number>; custom?: Custom; keys: string[]; motion: boolean; flash: boolean };
type Screen =
	"Career" | "Lessons" | "Free Play" | "Custom Pack" | "Sound packs" | "Settings" | "Calibration" | "Playing" | "Paused" | "Results";
const advice: Record<MissReason, [string, string]> = {
	beat: ["Missed beat", "Tap when the note touches the white line."],
	pad: ["Wrong pad", "Match the shape on the note to the shape on the pad."],
	pair: ["Split pair", "Press both ends of the link at the same time."],
	release: ["Let go early", "Keep pressing until the striped tail disappears."],
};
const starGoal = `Finish with ${firstStarPercent}% or more to earn a star.`;
function Feedback({ run, practice }: { run: Run; practice: boolean }) {
	return (
		<>
			{run.misses > 0 && (
				<div className="pf-recap">
					<ul>
						{missReasons
							.filter((reason) => run.reasons[reason])
							.map((reason) => (
								<li key={reason}>
									{advice[reason][0]} <b>×{run.reasons[reason]}</b>
								</li>
							))}
					</ul>
					{(!practice || run.failed) && <p>{advice[run.focus][1]}</p>}
				</div>
			)}
			{practice && !run.failed && <p>{run.misses ? "You got it on the retry!" : "Every note on the first try!"} Try it in the song.</p>}
			{run.index > 0 && (
				<>
					<b className="pf-hit-title">Timing of notes you hit</b>
					<div className="pf-hist" role="img" aria-label={`Hits from early to late, ${Array.from(run.histogram).join(", ")}`}>
						{Array.from(run.histogram, (count, i) => (
							<i key={i} style={{ height: 4 + (72 * count) / Math.max(1, ...run.histogram) }}>
								<span>{count || ""}</span>
							</i>
						))}
					</div>
					<div className="pf-row">
						Early <span>On beat</span> Late
					</div>
				</>
			)}
		</>
	);
}
function Stars({ value }: { value: number }) {
	return (
		<span className="pf-stars" role="img" aria-label={value + " stars"}>
			{[1, 2, 3].map((i) => (
				<Star key={i} fill={i <= value ? "currentColor" : "none"} />
			))}
		</span>
	);
}
export function Pulse({ storageKey, logoSrc, onExit, onFinish, muted = false }: Props) {
	const host = useRef<HTMLDivElement>(null);
	const [quality, setQuality] = useState(() => readQuality(localStorage.getItem("pulse.graphics.v1")));
	const resolution = useRef("");
	const readout = useRef<HTMLSpanElement>(null);
	const [save, setSave] = useState<Save>(
		() =>
			JSON.parse(localStorage.getItem(storageKey) ?? "null") ?? {
				stars: {},
				keys: ["D", "F", "J", "K"],
				motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
				flash: true,
			},
	);
	const [screen, show] = useState<Screen>("Career");
	const [selected, select] = useState(() => {
		const next = songs.findIndex((song) => !save.stars[song.name]);
		return next < 0 ? songs.length - 1 : next;
	});
	const [reward, setReward] = useState<number | null>(null);
	const [newTrack, reveal] = useState(-1);
	const [resumeAfter, setResumeAfter] = useState(false);
	const [device, changed] = useState(false);
	const [binding, bind] = useState(-1);
	const [practiceOrigin, setPracticeOrigin] = useState<Track | null>(null);
	const game = useRef<Session | null>(null);
	const audio = useRef<AudioKit | null>(null);
	const stage = useRef<ReturnType<typeof createStage> | null>(null);
	const persist = (patch: Partial<Save>) => {
		const next = { ...save, ...patch };
		setSave(next);
		localStorage.setItem(storageKey, JSON.stringify(next));
	};
	const kit = () => {
		if (!audio.current) {
			audio.current = new AudioKit();
			audio.current.setMuted(muted);
		}
		return audio.current;
	};
	const go = (s: Screen) => {
		audio.current?.stop();
		if (s === "Career") {
			if (game.current?.song.challenge) game.current = null;
			setPracticeOrigin(null);
			if (screen === "Results" && newTrack >= 0) select(newTrack);
		} else reveal(-1);
		bind(-1);
		show(s);
	};
	const start = async (song: Playable, lesson = false) => {
		const a = kit();
		await a.unlock();
		if (!host.current) return;
		setReward(null);
		reveal(-1);
		game.current = new Session(a, song, lesson, offsets().audio);
		show("Playing");
	};
	const g = game.current;
	const current = songs[selected]!;
	const run = g?.run;
	const own = g?.song.challenge;
	const won = (s: Track) => save.stars[s.name] ?? 0;
	const earned = songs.reduce((total, song) => total + won(song), 0);
	const unlocked = 1 + Number(!!won(songs[1]!)) + Number(!!won(songs[3]!));
	const pause = () => {
		if (game.current && !game.current.done) {
			game.current.pause();
			show("Paused");
		}
	};
	const finish = () => {
		if (!g || !run) return;
		if (!g.song.challenge && !run.failed && !practiceOrigin) {
			if (!g.lesson && run.stars && !won(g.song)) {
				const next = songs.indexOf(g.song) + 1;
				if (songs[next]) {
					reveal(next);
					if (songs[next].pack !== g.song.pack) setReward(songs[next].pack);
				}
			}
			persist({ stars: { ...save.stars, [g.song.name]: Math.max(won(g.song), run.stars) } });
			onFinish?.(run.score, run.stars, run.best);
		}
		show("Results");
	};
	useEffect(() => {
		stage.current = createStage(host.current!, (label) => {
			resolution.current = label;
			if (readout.current) readout.current.textContent = label;
		});
		const change = () => changed(true);

		navigator.mediaDevices?.addEventListener("devicechange", change);
		return () => {
			navigator.mediaDevices?.removeEventListener("devicechange", change);
			stage.current?.dispose();
			audio.current?.dispose();
			audio.current = null;
		};
	}, []);
	useEffect(() => {
		stage.current?.setQuality(quality);
	}, [quality]);
	useEffect(() => {
		audio.current?.setMuted(muted);
	}, [muted]);
	useEffect(() => {
		let id = 0,
			frame = 0;
		const playing = screen === "Playing";
		const a = audio.current;
		const interrupt = () => {
			if (playing) pause();
			else a?.stop();
		};
		const sink = () => changed(true);
		a?.ctx.addEventListener("sinkchange", sink);
		const state = () => {
			if (a?.ctx.state !== "running") interrupt();
		};
		const visibility = () => {
			if (document.hidden) interrupt();
		};
		window.addEventListener("blur", interrupt);
		document.addEventListener("visibilitychange", visibility);
		a?.ctx.addEventListener("statechange", state);
		const qa = window as unknown as PulseQA;
		const draw = () => {
			const t = playing && g ? g.time : performance.now();
			const streak = playing && g ? g.run.clean : 4;
			stage.current?.draw(
				t,
				playing && g ? g.beatAt(t) : t / 700,
				playing && g ? g.song.pack : current.pack,
				streak,
				a?.level() ?? 0,
				save.motion,
				save.flash,
				playing && g ? g.lights.read(t, g.chart, g.lit, streak) : undefined,
			);
			const renderer = stage.current?.renderer;
			if (renderer && storageKey === "pulse.standalone.v1" && qa.__THREE_GAME_TEST_HOOKS__) {
				const { render, memory } = renderer.info,
					c = renderer.domElement;
				qa.__THREE_GAME_DIAGNOSTICS__ = {
					frame: ++frame,
					elapsed: t / 1000,
					score: run?.score ?? 0,
					targetScore: run?.max ?? 0,
					complete: g?.done ?? false,
					player: { position: { x: 0, y: 0, z: 0 }, speed: 0 },
					renderer: { calls: render.calls, triangles: render.triangles, geometries: memory.geometries, textures: memory.textures },
					canvas: {
						width: c.width,
						height: c.height,
						clientWidth: c.clientWidth,
						clientHeight: c.clientHeight,
						dpr: renderer.getPixelRatio(),
						devicePixelRatio: window.devicePixelRatio,
						quality,
					},
				};
			}
			id = requestAnimationFrame(draw);
		};
		draw();
		return () => {
			cancelAnimationFrame(id);
			a?.ctx.removeEventListener("sinkchange", sink);
			window.removeEventListener("blur", interrupt);
			document.removeEventListener("visibilitychange", visibility);
			a?.ctx.removeEventListener("statechange", state);
		};
	}, [screen, g, current, save, run, quality, storageKey]);
	useEffect(() => {
		if (storageKey !== "pulse.standalone.v1") return;
		if (!new URLSearchParams(location.search).has("qa") && !import.meta.env.DEV) return;
		const qa = window as unknown as PulseQA;
		qa.__THREE_GAME_TEST_HOOKS__ = {
			seed(value) {
				select(Math.abs(value) % songs.length);
			},
			setState(state) {
				if (!["active-play", "max", "failure"].includes(state)) throw Error(state);
				const session = new Session(kit(), songs[state === "active-play" ? 1 : 5]!, false, 0);
				const r = session.run;
				while (r.index < (state === "max" ? 24 : 5)) {
					const n = r.current!;
					for (let k = 0; k < 4; k++) if (n.mask & (1 << k)) r.press(k, n.at);
					r.check(n.at + n.length);
				}
				session.seek(r.current!.at - 265);
				if (state === "failure") {
					while (!r.failed) r.check(r.current!.at + 500);
					session.done = true;
				}
				game.current = session;
				select(songs.indexOf(session.song));
				show(session.done ? "Results" : "Playing");
				return { state };
			},
			setPausedForScreenshot(p) {
				const s = game.current;
				if (s) {
					if (p) s.pause();
					else s.resume();
				}
			},
			setReducedMotion(enabled) {
				setSave((s) => ({ ...s, motion: !enabled }));
			},
			hideDebugUi() {},
		};
		Object.defineProperty(window, "pulseSession", { configurable: true, get: () => game.current });
		return () => {
			delete qa.__THREE_GAME_TEST_HOOKS__;
			delete qa.__THREE_GAME_DIAGNOSTICS__;
			Reflect.deleteProperty(window, "pulseSession");
		};
	}, []);
	const open = async (s: Screen) => {
		if (s === "Calibration") setResumeAfter(screen === "Paused");
		if (["Free Play", "Calibration", "Custom Pack", "Sound packs"].includes(s)) await kit().unlock();
		go(s);
	};
	const preview = async (i: number) => {
		const a = kit();
		await a.unlock();
		a.stop();
		const chart = compile(songs[i * 2]!);
		const base = a.ctx.currentTime + 0.02;
		for (const e of chart.events) if (e.at < chart.beat * 4) a.play(e.sound >= 36 ? e.sound : i * 12 + e.sound, base + e.at / 1000, e.gain);
		for (const n of chart.notes)
			if (n.at < chart.beat * 4) for (let k = 0; k < 4; k++) if (n.mask & (1 << k)) a.play(i * 12 + k, base + n.at / 1000);
	};
	const home = screen === "Career";
	return (
		<div className="pf" data-flash={save.flash} data-motion={save.motion} data-venue={screen === "Playing" ? g?.song.pack : current.pack}>
			<div ref={host} className="pf-stage" />
			<div className="pf-interface">
				{device && (
					<button
						type="button"
						className="pf-device"
						onClick={() => {
							changed(false);
							if (screen === "Playing") pause();
							else open("Calibration");
						}}
					>
						Audio device changed · {screen === "Playing" ? "Pause to recalibrate" : "Recalibrate"}
					</button>
				)}
				{screen === "Playing" && g ? (
					<Board game={g} keys={save.keys} visual={offsets().visual} pause={pause} finish={finish} />
				) : (
					<div className="pf-scroll" data-menu={screen} key={screen}>
						<div className={home ? "pf-home" : "pf-panel"}>
							{home ? (
								<>
									<header>
										{onExit && (
											<button type="button" aria-label="Exit" onClick={onExit}>
												<ArrowLeft />
											</button>
										)}
										{logoSrc && (
											<h1>
												<img src={logoSrc} alt="Pulse Foundry" />
											</h1>
										)}
										<button type="button" aria-label="Settings" onClick={() => go("Settings")}>
											<Settings />
										</button>
									</header>
									<div className="pf-path">
										<div className="pf-track">
											<div className="pf-readout">
												<small>
													Career · Track {selected + 1} / {songs.length}
												</small>
												<small>
													<Star fill="currentColor" /> {earned} / {songs.length * 3} stars
												</small>
											</div>
											<h2>{current.name}</h2>
											<div className="pf-readout">
												<small>{packs[current.pack]!.genre}</small>
												<div className="pf-rhythm" aria-hidden="true">
													{Array.from(current.bars.join(""), (hit, i) => (
														<i key={i} data-hit={hit} />
													))}
												</div>
												<small>{current.bpm} BPM</small>
											</div>
										</div>
										<p>
											{
												[
													"Tap a pad when its note reaches the line",
													"Follow the offbeats",
													"Hold the long notes",
													"Hit linked pairs together",
													"Mix holds and pairs",
													"Hold both pads",
												][selected]
											}
										</p>
										<fieldset className="pf-tour" aria-label="Career map">
											{["Foundry", "Warehouse", "Glacier"].map((venue, zone) => (
												<div
													className="pf-venue"
													key={venue}
													data-zone={zone}
													data-active={current.pack === zone}
													data-open={zone < unlocked}
												>
													<strong>{venue}</strong>
													<div>
														{songs.map((song, i) => {
															if (song.pack !== zone) return null;
															const locked = i > 0 && !won(songs[i - 1]!);
															const prize = songs[i + 1]?.pack === zone + 1 ? packs[zone + 1]?.name : undefined;
															return (
																<button
																	key={song.name}
																	type="button"
																	aria-label={song.name}
																	aria-description={`${venue}, track ${i + 1}. ${locked ? "Locked" : won(song) + " of 3 stars"}.${prize ? " " + prize + (won(song) ? " unlocked." : " chest.") : ""}`}
																	aria-pressed={selected === i}
																	disabled={locked}
																	data-reveal={i === newTrack}
																	onClick={() => select(i)}
																>
																	<span>{locked ? <LockKeyhole size={16} /> : i + 1}</span>
																	<Stars value={won(song)} />
																	{prize && (won(song) ? <Disc3 className="pf-prize" /> : <Gift className="pf-prize" />)}
																</button>
															);
														})}
													</div>
												</div>
											))}
										</fieldset>
										<p className="pf-goal">
											{earned === songs.length * 3
												? "All 18 stars earned!"
												: won(songs[5]!)
													? "Tour complete! Replay tracks to collect every star."
													: unlocked < packs.length
														? `Score ${firstStarPercent}% on track ${unlocked * 2} for ${packs[unlocked]!.name}.`
														: "All packs unlocked! Finish Overdrive to complete the tour."}
										</p>
										<button type="button" className="pf-action" onClick={() => start(current)}>
											<Play fill="currentColor" />
											Start
										</button>
									</div>
									<nav>
										{(
											[
												["Lessons", GraduationCap],
												["Free Play", Grid2X2],
												["Sound packs", Disc3],
												["Custom Pack", SlidersHorizontal],
											] as const
										).map(([s, Icon]) => (
											<button type="button" key={s} onClick={() => open(s)}>
												<Icon />
												{s}
											</button>
										))}
									</nav>
								</>
							) : (
								<>
									{screen !== "Free Play" && (
										<header>
											<button type="button" aria-label="Career" onClick={() => go("Career")}>
												<ArrowLeft />
											</button>
											<h2>{screen}</h2>
										</header>
									)}
									{screen === "Lessons" && (
										<>
											<p>Watch the outlines and listen. Play the solid notes when they reach the line. Each round adds a part.</p>
											{lessons.map((s) => (
												<button type="button" className="pf-listen" key={s.name} onClick={() => start(s, true)}>
													<Play />
													{s.name}
													<Stars value={won(s)} />
												</button>
											))}
										</>
									)}
									{screen === "Sound packs" && (
										<>
											{packs.map((p, i) => (
												<button type="button" className="pf-listen" key={p.name} onClick={() => preview(i)}>
													<Headphones />
													{p.name} · {p.genre}
													{i >= unlocked && <small>Win {i * 2}</small>}
												</button>
											))}
											{save.custom && (
												<button
													type="button"
													onClick={() => {
														const a = kit();
														a.stop();
														const startTime = a.ctx.currentTime;
														save.custom?.pads.forEach((n, i) => {
															a.play(n, startTime + i * 0.23);
														});
													}}
												>
													<span className="pf-cover" data-color={save.custom.cover}>
														<Disc3 />
													</span>
													{save.custom.name}
												</button>
											)}
											<button type="button" onClick={() => open("Free Play")}>
												Choose a pack in Free Play
											</button>
										</>
									)}
									{screen === "Free Play" && (
										<Studio
											perform={start}
											returnTo={own?.source}
											back={() => go("Career")}
											storageKey={storageKey + ".decks"}
											audio={kit()}
											custom={save.custom}
											unlocked={unlocked}
										/>
									)}
									{screen === "Custom Pack" && (
										<Editor
											draftKey={storageKey + ".draft"}
											unlocked={unlocked}
											initial={save.custom}
											play={(n) => kit().play(n)}
											save={(custom) => {
												persist({ custom });
												go("Sound packs");
											}}
										/>
									)}
									{screen === "Settings" && (
										<>
											<div className="pf-quality">
												<label>
													Graphics
													<select
														aria-label="Graphics quality"
														value={quality}
														disabled={!stage.current?.renderer}
														onChange={(event) => {
															const value = readQuality(event.target.value);
															setQuality(value);
															localStorage.setItem("pulse.graphics.v1", value);
														}}
													>
														{qualityModes.map((mode) => (
															<option key={mode}>{mode}</option>
														))}
													</select>
												</label>
												<span ref={readout}>{resolution.current}</span>
												{stage.current?.renderer && <p>{qualityHints[quality]}</p>}
											</div>
											<button type="button" onClick={() => open("Calibration")}>
												Calibration
											</button>
											<button type="button" aria-pressed={!save.motion} onClick={() => persist({ motion: !save.motion })}>
												Reduced motion · {save.motion ? "Off" : "On"}
											</button>
											<button type="button" aria-pressed={!save.flash} onClick={() => persist({ flash: !save.flash })}>
												Reduced flash · {save.flash ? "Off" : "On"}
											</button>
											<p>Tap a key, then press a letter to assign it.</p>
											<div className="pf-row">
												{save.keys.map((key, i) => (
													<button
														type="button"
														key={i}
														aria-pressed={binding === i}
														onClick={() => bind(i)}
														onKeyDown={(e) => {
															if (binding !== i || !/^[a-z]$/i.test(e.key)) return;
															const keys = save.keys.slice(),
																k = e.key.toUpperCase(),
																old = keys.indexOf(k);
															if (old >= 0) keys[old] = key;
															keys[i] = k;
															persist({ keys });
															bind(-1);
														}}
													>
														{key}
													</button>
												))}
											</div>
										</>
									)}
									{screen === "Calibration" && (
										<Calibration
											audio={kit()}
											close={() => {
												if (resumeAfter && g) {
													g.offset = offsets().audio;
													go("Paused");
												} else go("Settings");
											}}
										/>
									)}
									{screen === "Paused" && g && (
										<>
											<button
												className="pf-action"
												type="button"
												onClick={async () => {
													await g.audio.unlock();
													g.resume();
													show("Playing");
												}}
											>
												Resume
											</button>
											<button type="button" onClick={() => start(g.song, g.lesson)}>
												Play again from the start
											</button>
											<button type="button" onClick={() => open("Calibration")}>
												Calibration
											</button>
										</>
									)}
									{own && screen === "Paused" && (
										<button type="button" onClick={() => go("Free Play")}>
											Back to {own.source}
										</button>
									)}
									{screen === "Results" && g && run && (
										<>
											<h2>{run.failed ? "Track stopped" : g.song.name}</h2>
											<Stars value={run.stars} />
											<b>
												{run.score} / {run.max} · {Math.floor((100 * run.score) / run.max)}%
											</b>
											<p>
												Best streak {run.best} · {run.misses} {run.misses === 1 ? "miss" : "misses"}
											</p>
											{run.bestPrecision >= 8 && <p className="pf-record">Best Perfect run · {run.bestPrecision} in a row</p>}
											{run.stars === 0 && (
												<p>
													{run.failed && run.score * 100 >= firstStarPercent * run.max
														? `You reached ${firstStarPercent}%. Finish the track before your tenth miss to earn the star.`
														: starGoal}
												</p>
											)}
											{reward !== null && <PackReward name={packs[reward]!.name} preview={() => void preview(reward)} />}
											{run.stars > 0 && !g.lesson && g.song === songs.at(-1) && (
												<b>
													Tour complete · {earned} / {songs.length * 3} stars
												</b>
											)}
											{own && (
												<>
													<p>Studio challenge · Stars count for this run only.</p>
													<button type="button" className="pf-action" onClick={() => go("Free Play")}>
														Back to {own.source}
													</button>
												</>
											)}
											<Feedback run={run} practice={!!practiceOrigin} />

											{!own && run.stars > 0 && !g.lesson && songs.indexOf(g.song) < songs.length - 1 && (
												<button
													type="button"
													className="pf-action"
													onClick={() => {
														select(songs.indexOf(g.song) + 1);
														go("Career");
													}}
												>
													Next track
												</button>
											)}
											{practiceOrigin && (
												<button
													className="pf-action"
													type="button"
													onClick={() => {
														const song = practiceOrigin;
														setPracticeOrigin(null);
														void start(song, lessons.includes(song));
													}}
												>
													Back to {practiceOrigin.name}
												</button>
											)}
											<button
												className={!own && !practiceOrigin && (!run.stars || g.lesson || g.song === songs.at(-1)) ? "pf-action" : undefined}
												type="button"
												onClick={() => start(g.song, g.lesson)}
											>
												Play again from the start
											</button>
											{!own && run.misses > 0 && !practiceOrigin && (
												<button
													type="button"
													onClick={() => {
														setPracticeOrigin(g.song);
														void start(drills[run.focus], true);
													}}
												>
													<GraduationCap />
													Practice · {drills[run.focus].name}
												</button>
											)}
										</>
									)}
								</>
							)}
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
