import "./ridge.css";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, MountainSnow, Pause, Shuffle, Volume2, VolumeX } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import logo from "./assets/logo.webp?url";
import { dailyGoal, dailyResult, dailySeed } from "./daily.ts";
import type { mount } from "./engine.ts";
import { atTime, duration, RaceBook, type Run, split } from "./pace.ts";
import { finishResult, sectionTimes } from "./result.ts";
import { biomeSeed, biomes, type Control, course, dropBonus, finish, manualTarget, type Ride } from "./ride.ts";
import { TrailPicker } from "./TrailPicker.tsx";

/** Overhead trace with exaggerated bends so the turns read at phone size. */
function TrailPreview({ trail }: { trail: ReturnType<typeof course> }) {
	const x = (d: number) => 5 + (302 * d) / finish;
	const y = (d: number) => 21 - trail.x(d) * 1.25;
	const trace = Array.from({ length: 157 }, (_, i) => {
		const d = (finish * i) / 156;
		return `${x(d).toFixed(1)},${y(d).toFixed(1)}`;
	}).join(" ");
	return (
		<div className="ridge-preview">
			<svg viewBox="0 0 312 42" role="img" aria-label={`${trail.name} trail map, ${trail.features.length} gates`}>
				<title>{trail.name}</title>
				<polyline points={trace} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
				{trail.features.map(({ d }) => (
					<circle key={d} cx={x(d)} cy={y(d)} r="3" fill="white" stroke="#10221c" strokeWidth="1.5" />
				))}
				<circle cx="5" cy={y(0)} r="4" fill="currentColor" />
				<rect x="303" y={y(finish) - 4} width="8" height="8" fill="white" />
			</svg>
			<div>
				<span>{finish} m</span>
				<span>{Math.round(trail.y(0) - trail.y(finish))} m descent</span>
				<span>{trail.features.length} gates</span>
			</div>
		</div>
	);
}

function snapshot(r: Ride, target?: Run) {
	const { trail, time, phase, d, speed, score, ttl, notice, total, gates, tricks, falls } = r;
	const obstacle = r.next;
	const drop = r.dropApproach;
	let cue = "",
		action = "";
	if (r.recovery > 0) cue = notice;
	else if (r.air) {
		if (r.tricking) cue = r.spin === 1 ? "360° · Land it" : `${Math.round(360 * r.spin)}°`;
		else if (r.whipReady) cue = Math.abs(r.whip) < 0.2 ? "Whip · Land it" : "Whip · Release steer";
		else if (r.pending === dropBonus) cue = `Rock drop · Land +${dropBonus}`;
		else if (r.pending === 75 && r.vy > 3) {
			cue = "Spin now";
			action = "trick";
		} else if (!r.pending) cue = "Steer to whip";
	} else if (r.jumpNow) {
		cue = "Jump now";
		action = "jump";
	} else if (drop) {
		if (drop.release) {
			cue = `Release ${drop.side}`;
			action = "release";
		} else if (drop.aligned) cue = `On line · ${drop.distance} m`;
		else cue = `Drop ${drop.side} +${dropBonus} · ${drop.distance} m`;
	} else if (ttl > 0.58 && r.showLanding) cue = notice;
	else if (r.manualDistance > 0 && !obstacle)
		cue = r.manualPaid
			? "Manual · Coast"
			: r.manualDistance >= manualTarget
				? "Release manual +50"
				: `Manual · ${Math.floor(r.manualDistance)} / ${manualTarget} m`;
	else if (r.pumpReady) {
		cue = "Tap pedal to pump";
		action = "pedal";
	} else if (obstacle) {
		const left = obstacle.d + 30 - d;
		const side = obstacle.side > 0 ? "right" : "left";
		const open = obstacle.side > 0 ? "left" : "right";
		if (obstacle.obstacle === "ramp") {
			cue = r.ramp ? "Ride the lip" : left > 4.5 ? `Ramp ${side} · ${Math.ceil(left)} m` : "";
		} else {
			cue = `${obstacle.obstacle} · Pass ${open} · ${Math.ceil(left)} m`;
		}
	} else if (r.slip > 0.55) cue = "Sliding";
	const section = r.sectionName;
	return {
		rival: target ? atTime(target, time).d : null,
		delta: target ? time - split(target, d) : null,
		action,
		cue,
		section,
		trail,
		time,
		phase,
		d,
		speed,
		score,
		ttl,
		notice,
		total,
		gates,
		tricks,
		whips: r.whips,
		manuals: r.manuals,
		falls,
	};
}

interface Options {
	bestKey?: string;
	blocked?: boolean;
	onFinish?: (score: number) => void;
	loading?: ReactNode;
}
export function useRidgeline({ bestKey = "ridge.standalone.best", blocked = false, onFinish, loading }: Options = {}) {
	const book = useMemo(() => new RaceBook(bestKey), [bestKey]);
	const ghostPreference = useRef(true);
	const [showGhost, setShowGhost] = useState(true);
	const host = useRef<HTMLDivElement>(null);
	const [seed, setSeed] = useState(42);
	const [game, setGame] = useState<ReturnType<typeof mount>>();
	const [ride, setRide] = useState<ReturnType<typeof snapshot>>();
	const mutePreference = useRef(false);
	const [muted, setMuted] = useState(false);
	const [times, setTimes] = useState<ReturnType<typeof sectionTimes>>([]);
	const [showTimes, setShowTimes] = useState(false);
	const [previous, setPrevious] = useState(0);
	const [failed, setFailed] = useState(false);
	useEffect(() => {
		const node = host.current;
		if (!node || blocked) return;
		const controller = new AbortController();
		const { signal } = controller;
		setGame(undefined);

		setFailed(false);
		void import("./engine.ts")
			.then(({ mount }) => {
				if (!signal.aborted)
					setGame(
						mount(
							node,
							signal,
							seed,
							book,
							(r, target) => setRide(snapshot(r, target)),
							(r, run, target) => {
								setTimes(sectionTimes(run, target));
								setShowTimes(false);
								let prev = 0;
								try {
									prev = Number(localStorage.getItem(bestKey)) || 0;
									if (r.total > prev) localStorage.setItem(bestKey, String(r.total));
								} catch {}
								setPrevious(prev);
								onFinish?.(r.total);
							},
							mutePreference.current,
							ghostPreference.current,
						),
					);
			})
			.catch((error) => {
				console.error(error);
				controller.abort();
				setFailed(true);
			});
		return () => controller.abort();
	}, [book, bestKey, seed, blocked, onFinish]);
	const live = ride?.phase === "riding",
		done = ride?.phase === "finished",
		paused = ride?.phase === "paused";
	const [today, setToday] = useState(() => dailySeed());
	// A run started before midnight keeps its goal through the finish screen.
	const [dailyRun, setDailyRun] = useState(false);
	useEffect(() => {
		if (live) setDailyRun(seed === today);
		if (live || paused) return;
		const refresh = () => setToday(dailySeed());
		refresh();
		const timer = window.setInterval(refresh, 30000);
		document.addEventListener("visibilitychange", refresh);
		return () => {
			window.clearInterval(timer);
			document.removeEventListener("visibilitychange", refresh);
		};
	}, [live, paused, seed, today]);
	const daily = seed === today;
	const fastest = book.find(seed);
	const recent = !live && !paused && book.runs.some((run) => run.seed !== seed);
	const delta = ride?.delta ?? null;
	const result = done ? finishResult(ride.total, previous, ride.time, delta, ride.falls) : null;
	const gap = delta === null ? "" : Math.abs(delta) < 0.05 ? "Even" : `${Math.abs(delta).toFixed(1)} s ${delta < 0 ? "ahead" : "behind"}`;
	function control(key: Control, label: string) {
		return (
			<button
				type="button"
				key={key}
				aria-label={label}
				data-cue={ride?.action === key || undefined}
				onPointerDown={(e) => {
					e.currentTarget.setPointerCapture(e.pointerId);
					game?.press(key);
				}}
				onLostPointerCapture={() => game?.release(key)}
				onPointerUp={() => game?.release(key)}
				onPointerCancel={() => game?.release(key)}
			>
				{key === "left" ? <ChevronLeft /> : key === "right" ? <ChevronRight /> : label}
			</button>
		);
	}

	return {
		title: (
			<span role="img" aria-label="Ridgeline" className="ridge-logo">
				<img src={logo} alt="" />
			</span>
		),
		orbs: (
			<>
				{live && (
					<button type="button" className="orb glass" aria-label="Pause" onClick={game?.pause}>
						<Pause />
					</button>
				)}
				<button
					type="button"
					className="orb glass"
					aria-label={muted ? "Sound on" : "Sound off"}
					onClick={() => {
						if (game) {
							mutePreference.current = game.mute();
							setMuted(mutePreference.current);
						}
					}}
				>
					{muted ? <VolumeX /> : <Volume2 />}
				</button>
			</>
		),
		scene: (
			<div className="ridge">
				<div className="ridge-viewport" ref={host} />
				{failed ? (
					<p role="alert" className="ridge-message">
						Ridgeline needs WebGL 2. Try another browser or reload.
					</p>
				) : !game || !ride ? (
					(loading ?? (
						<p role="status" className="ridge-message">
							Building the trail…
						</p>
					))
				) : live ? (
					<>
						<div className="ridge-hud">
							<b>
								{Math.round(ride.speed * 3.6)} <small>km/h</small>
							</b>
							<span>
								<span className="ridge-section">{ride.section}</span>
								{Math.ceil(finish - ride.d)} m{" "}
								{delta !== null && ride.d > 5 ? (
									<span className="ridge-gap" data-ahead={delta < 0}>
										{" "}
										· {gap}
									</span>
								) : (
									<span className="ridge-time"> · {ride.time.toFixed(1)} s</span>
								)}
								<i
									role="progressbar"
									aria-label="Trail progress"
									aria-valuenow={Math.round(ride.d)}
									aria-valuemax={finish}
									aria-valuetext={`${Math.ceil(finish - ride.d)} metres left, ${ride.gates} gates cleared`}
								>
									{ride.trail.features.map(({ d }) => (
										<span key={d} className="ridge-marker" style={{ left: `${(100 * d) / finish}%` }} />
									))}
									{showGhost && ride.rival !== null && <span className="ridge-rival" style={{ left: `${(ride.rival / finish) * 100}%` }} />}
									<em style={{ width: `${(ride.d / finish) * 100}%` }} />
								</i>
							</span>
							<b>
								{ride.score} <small>pts</small>
							</b>
						</div>
						{(ride.cue || ride.ttl > 0) && (
							<strong className="ridge-pop" data-cue={!!ride.action || undefined}>
								{ride.cue || ride.notice}
							</strong>
						)}
						<div className="ridge-pad">
							<div>
								{control("manual", "Manual")}
								{control("left", "Left")}
								{control("right", "Right")}
							</div>
							<div>
								{control("brake", "Brake")}
								{control("pedal", "Pedal")}
								{control("jump", "Jump")}
								{control("trick", "Spin")}
							</div>
						</div>
						<div className="ridge-keys">A D · Steer / Whip　 W · Pedal　 S · Brake　 M · Manual　 Space · Jump　 X · Spin　 R · Retry</div>
					</>
				) : (
					<div className="ridge-menu" data-finish={done || undefined}>
						<div className="ridge-kicker">
							<MountainSnow size={20} />
							{paused ? (
								`${ride.trail.biome}　 /　Trail ${seed}`
							) : (
								<>
									{!recent && <span>{done ? ride.trail.biome : "Downhill"}</span>}
									<TrailPicker seed={seed} book={book} choose={setSeed} />
								</>
							)}
							{recent && (
								<select
									className="ridge-recent"
									aria-label="Race a saved trail"
									value=""
									onChange={(e) => {
										if (e.target.value) setSeed(Number(e.target.value));
									}}
								>
									<option value="" disabled>
										Recent trails
									</option>
									{book.runs
										.filter((run) => run.seed !== seed)
										.map((run) => {
											const trail = course(run.seed);
											return (
												<option key={run.seed} value={run.seed}>
													{trail.biome} · {trail.name} #{run.seed} · {duration(run).toFixed(2)} s
												</option>
											);
										})}
								</select>
							)}
						</div>
						<h2 className={result?.scoreRecord || result?.faster ? "ridge-record" : undefined} aria-live="polite">
							{result?.title ?? (paused ? "Paused" : ride.trail.name)}
						</h2>
						{result ? (
							<section className="ridge-result" aria-label="Ride results">
								<div className="ridge-summary" data-hidden={showTimes || undefined}>
									<div className="ridge-numbers">
										<div>
											<strong>
												{ride.total} <small>pts</small>
											</strong>
											<span data-improved={result.scoreRecord || undefined}>{result.scoreLabel}</span>
										</div>
										<div>
											<strong>
												{ride.time.toFixed(2)} <small>s</small>
											</strong>
											<span data-improved={result.faster || undefined}>{result.pace}</span>
										</div>
									</div>
									<div className="ridge-breakdown">
										{dailyRun ? dailyResult(ride.time) : `${ride.score} ride + ${ride.total - ride.score} speed`}
									</div>
									<div className="ridge-stats">
										<span>
											{ride.gates}/{ride.trail.features.length} gates
										</span>
										{ride.tricks > 0 && (
											<span>
												{ride.tricks} {ride.tricks === 1 ? "spin" : "spins"}
											</span>
										)}
										{ride.whips > 0 && (
											<span>
												{ride.whips} {ride.whips === 1 ? "whip" : "whips"}
											</span>
										)}
										{ride.manuals > 0 && (
											<span>
												{ride.manuals} {ride.manuals === 1 ? "manual" : "manuals"}
											</span>
										)}
										<span>
											{ride.falls} {ride.falls === 1 ? "fall" : "falls"}
										</span>
									</div>
								</div>
								{showTimes && (
									<table
										className="ridge-splits"
										aria-label={delta === null ? "Section times" : "Section times compared with your previous fastest ride"}
									>
										<thead>
											<tr>
												<th scope="col">Section</th>
												<th scope="col">Time</th>
												<th scope="col">{delta === null ? "Length" : `vs ${(ride.time - delta).toFixed(2)} s`}</th>
											</tr>
										</thead>
										<tbody>
											{times.map(({ name, metres, time, gain }) => (
												<tr key={name}>
													<th scope="row">{name}</th>
													<td>{(time / 100).toFixed(2)} s</td>
													<td data-improved={(gain !== null && gain > 0) || undefined}>
														{gain === null
															? `${metres} m`
															: gain === 0
																? "Even"
																: `${(Math.abs(gain) / 100).toFixed(2)} s ${gain > 0 ? "faster" : "slower"}`}
													</td>
												</tr>
											))}
										</tbody>
									</table>
								)}
							</section>
						) : (
							<p>
								{daily ? (
									<strong className="ridge-goal">Daily challenge · Finish in {dailyGoal} s</strong>
								) : (
									"Chase flags. Jump logs and rocks."
								)}
								<br />
								{paused
									? "Hold Manual for 12 m. Steer in the air, then release to land a whip."
									: daily
										? fastest
											? "Race your best time on today’s trail."
											: "Set a time, then try to beat it."
										: "Tap pedal on crests. Spin early in the air."}
							</p>
						)}
						<div className="ridge-actions">
							<button type="button" onClick={() => game.start()}>
								{done ? "Ride again" : paused ? "Resume" : "Drop in"}
								<ArrowRight />
							</button>
							{paused && (
								<button type="button" onClick={() => game.start(true)}>
									Retry
								</button>
							)}
							<button type="button" onClick={() => setSeed((s) => 1 + 4 * Math.floor(Math.random() * 2499) + (s % 4))}>
								<Shuffle size={18} />
								New trail
							</button>
						</div>
						{!paused && (
							<div className="ridge-biomes">
								<button
									className="ridge-daily"
									type="button"
									aria-label="Daily challenge"
									aria-pressed={daily}
									onClick={() => {
										const trail = dailySeed();
										setToday(trail);
										setSeed(trail);
									}}
								>
									<CalendarDays size={16} /> Daily
								</button>
								{biomes.map((name) => (
									<button
										key={name}
										type="button"
										aria-label={name}
										aria-pressed={name === ride.trail.biome}
										onClick={() => setSeed((s) => biomeSeed(s, name))}
									>
										{name}
									</button>
								))}
							</div>
						)}
						{!paused && !done && <TrailPreview trail={ride.trail} />}
						{fastest ? (
							<div className="ridge-pace">
								{done ? (
									<button className="ridge-times" type="button" onClick={() => setShowTimes((value) => !value)}>
										{showTimes ? "Ride summary" : "Section times"}
									</button>
								) : (
									<span>Trail best · {duration(fastest).toFixed(2)} s</span>
								)}
								<button
									className="ridge-ghost"
									type="button"
									aria-pressed={showGhost}
									onClick={() => {
										const next = !showGhost;
										ghostPreference.current = next;
										game.setGhost(next);
										setShowGhost(next);
									}}
								>
									Ghost {showGhost ? "on" : "off"}
								</button>
							</div>
						) : (
							(paused || done) && (
								<div className="ridge-guide">
									{finish} m　 /　{Math.round(ride.trail.y(0) - ride.trail.y(finish))} m descent　 /　{ride.trail.features.length} gates
								</div>
							)
						)}
					</div>
				)}
			</div>
		),
	};
}
