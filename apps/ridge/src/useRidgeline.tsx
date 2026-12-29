import "./ridge.css";
import { ArrowRight, ChevronLeft, ChevronRight, MountainSnow, Pause, Shuffle, Volume2, VolumeX } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import logo from "./assets/logo.webp?url";
import type { mount } from "./engine.ts";
import { duration, RaceBook, type Run, split } from "./pace.ts";
import { biomes, type Control, course, finish, type Ride } from "./ride.ts";

function snapshot(r: Ride, target?: Run) {
	const { trail, time, phase, d, speed, score, ttl, notice, total, gates, tricks, falls } = r;
	const obstacle = r.next;
	let cue = "",
		action = "";
	if (r.recovery > 0) cue = notice;
	else if (r.air) {
		if (r.tricking) cue = r.spin === 1 ? "360° · Land it" : `${Math.round(360 * r.spin)}°`;
		else if (r.pending === 75 && r.vy > 3) {
			cue = "Spin now";
			action = "trick";
		}
	} else if (r.jumpNow) {
		cue = "Jump now";
		action = "jump";
	} else if (r.pumpReady) {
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
	const [record, setRecord] = useState({ best: 0, newBest: false });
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
							(r) => {
								let prev = 0;
								try {
									prev = Number(localStorage.getItem(bestKey)) || 0;
									if (r.total > prev) localStorage.setItem(bestKey, String(r.total));
								} catch {}
								setRecord({ best: Math.max(prev, r.total), newBest: r.total > prev });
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
	const fastest = book.find(seed);
	const recent = !live && !paused && book.runs.some((run) => run.seed !== seed);
	const delta = ride?.delta ?? null;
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
								<i>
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
						<div className="ridge-keys">A D · Steer　 W · Pedal　 S · Brake　 Space · Jump　 X · Spin　 R · Retry</div>
					</>
				) : (
					<div className="ridge-menu">
						<div className="ridge-kicker">
							<MountainSnow size={20} />
							{recent ? `Trail ${seed}` : `${paused || done ? ride.trail.biome : "Downhill"}　 /　Trail ${seed}`}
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
						<h2 className={done && (record.newBest || (delta !== null && delta < -0.005)) ? "ridge-record" : undefined}>
							{done
								? record.newBest
									? "New best!"
									: delta !== null && delta < -0.005
										? "Fastest!"
										: "Finish!"
								: paused
									? "Paused"
									: ride.trail.name}
						</h2>
						{done ? (
							<p>
								<strong className="ridge-result">
									{ride.total} pts · {ride.time.toFixed(2)} s
								</strong>
								<br />
								{ride.score} ride + {ride.total - ride.score} speed · Best {record.best}
								<br />
								{ride.gates} {ride.gates === 1 ? "gate" : "gates"} · {ride.tricks} {ride.tricks === 1 ? "spin" : "spins"} · {ride.falls}{" "}
								{ride.falls === 1 ? "fall" : "falls"}
							</p>
						) : (
							<p>
								Chase flags. Jump logs and rocks.
								<br />
								Tap pedal on crests. Spin early in the air.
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
								{biomes.map((name, i) => (
									<button
										key={name}
										type="button"
										aria-label={name}
										aria-pressed={name === ride.trail.biome}
										onClick={() => setSeed((s) => s - biomes.indexOf(ride.trail.biome) + i + (s < 2 ? 4 : 0))}
									>
										{name}
									</button>
								))}
							</div>
						)}
						{fastest ? (
							<div className="ridge-pace">
								<span>
									{done && delta !== null && delta < -0.005
										? `Faster by ${Math.abs(delta).toFixed(2)} s`
										: `Trail best · ${duration(fastest).toFixed(2)} s`}
								</span>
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
							<div className="ridge-guide">
								{finish} m　 /　{Math.round(ride.trail.y(0) - ride.trail.y(finish))} m descent　 /　11 gates
							</div>
						)}
					</div>
				)}
			</div>
		),
	};
}
