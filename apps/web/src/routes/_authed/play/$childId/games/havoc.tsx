import "#/components/play/game-hud.css";
import { HAVOC_GOALS } from "@jade/core";
import type { LabControls } from "@jade/lab";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Menu as MenuIcon, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { PauseMenu } from "#/components/play/PauseMenu.tsx";
import { SoundOrb } from "#/components/play/SoundOrb.tsx";
import { GameLoading } from "#/components/roxy/GameLoading.tsx";
import { GameScreen } from "#/components/roxy/GameScreen.tsx";
import { useMuted } from "#/lib/gameSound.ts";
import { pointsToday, scoredChaos } from "#/lib/havoc.ts";
import { useGamesFree, usePlayClockValue } from "#/lib/play.ts";
import { newsOf } from "#/lib/records.ts";
import { orReload } from "#/lib/recover.ts";

export const Route = createFileRoute("/_authed/play/$childId/games/havoc")({ component: Havoc });

/** How often what was scored is counted: a chain lands many hits a second. */
const COUNT_MS = 500;

function Havoc() {
	const { childId } = Route.useParams();
	const { up } = usePlayClockValue();
	const free = useGamesFree(childId);
	const [muted] = useMuted();
	const host = useRef<HTMLDivElement>(null);
	const [controls, setControls] = useState<LabControls>();
	const [failed, setFailed] = useState(false);
	const [menu, setMenu] = useState(false);
	const [{ score, combo }, setScore] = useState({ score: 0, combo: 0 });
	const [firstBuild, setFirstBuild] = useState(() => {
		try {
			return !localStorage.getItem(`jade.havoc.build.${childId}`) && !localStorage.getItem(`jade.havoc.best.${childId}`);
		} catch {
			return true;
		}
	});
	const [today, setToday] = useState(() => pointsToday(childId));
	const next = free.current ? undefined : HAVOC_GOALS.find((goal) => goal.points > today);
	const [message, setMessage] = useState<string | null>(null);

	useEffect(() => {
		const node = host.current;
		if (!node || up) return;
		const controller = new AbortController();
		setFailed(false);
		setControls(undefined);
		setMenu(false);
		// What's been scored since it was last counted. A build put back starts from the score it was left at.
		let last: number | null = null;
		let points = 0;
		let chain = 0;
		const count = () => {
			if (points === 0) return;
			const { tickets, ...finished } = scoredChaos(childId, points, chain, free.current);
			setToday(pointsToday(childId));
			points = chain = 0;
			const news = [newsOf(finished), ...(tickets > 0 ? [`${tickets} tickets for today’s chaos!`] : [])];
			if (news.some(Boolean)) setMessage(news.filter(Boolean).join(" "));
		};
		const timer = setInterval(count, COUNT_MS);
		void orReload(import("@jade/lab"))
			.then(({ mountLab }) =>
				mountLab(node, controller.signal, {
					buildKey: `jade.havoc.build.${childId}`,
					bestKey: `jade.havoc.best.${childId}`,
					onScore: (score, combo) => {
						if (last !== null && score > last) {
							points += score - last;
							chain = Math.max(chain, combo);
						}
						last = score;
						setScore({ score, combo });
					},
					onReady: setControls,
				}),
			)
			.catch(() => {
				if (!controller.signal.aborted) setFailed(true);
			});
		return () => {
			clearInterval(timer);
			count();
			controller.abort();
		};
	}, [childId, up, free]);

	useEffect(() => controls?.setMuted(muted), [controls, muted]);
	useEffect(() => controls?.hold(menu), [controls, menu]);
	useEffect(() => {
		if (!message) return;
		const t = setTimeout(() => setMessage(null), 4000);
		return () => clearTimeout(t);
	}, [message]);
	// P opens the menu, as in every game; Space stays the lab's own pause, for building.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.code !== "KeyP" || e.repeat || e.defaultPrevented || !controls) return;
			const t = e.composedPath()[0];
			if (t instanceof Element && t.closest("dialog, [role='dialog']")) return;
			setMenu(true);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [controls]);

	return (
		<GameScreen
			title="Havoc Lab"
			logo={<GameLogo id="havoc" />}
			eyebrow="Games"
			panelLabel="Lab manual"
			menu={
				menu && (
					<PauseMenu
						game="havoc"
						childId={childId}
						onResume={() => setMenu(false)}
						onRestart={() => {
							controls?.reset();
							setMenu(false);
						}}
						restartNote="This clears the chamber and its score. Your blueprints and best score stay."
						how={
							<>
								<ul>
									{next && (
										<li>
											Today’s chaos: {today.toLocaleString()} of {next.points.toLocaleString()} for {next.tickets} tickets.
										</li>
									)}
									<li>Pick a part and tap the chamber to build. Grab a part to drag or fling it.</li>
									<li>Launches, crashes and blasts score chaos. Keep them coming for a bigger chain.</li>
									<li>Detonate sets off every barrel and bomb. Undo takes you back before the blast.</li>
									<li>Open Tools for toys and wallpapers. The folder holds experiments and four blueprints.</li>
									{!free.current && (
										<li>
											Chaos pays tickets at{" "}
											{HAVOC_GOALS.map((g) => g.points.toLocaleString())
												.join(", ")
												.replace(/, ([^ ]+)$/, " and $1")}{" "}
											points each day.
										</li>
									)}
								</ul>
								<button
									type="button"
									className="key mt-3 w-full"
									onClick={() => {
										setMenu(false);
										// Once the menu has gone: nothing behind it can open while it's up.
										setTimeout(() => controls?.help());
									}}
								>
									<BookOpen className="size-5" aria-hidden /> Lab manual
								</button>
							</>
						}
					/>
				)
			}
			back={
				<Link to="/play/$childId/games" params={{ childId }} className="orb glass" aria-label="Back to Games" title="Back to Games">
					<ArrowLeft aria-hidden />
				</Link>
			}
			orbs={
				<>
					<div
						className="lab-score hud-panel"
						title={
							next
								? `Today’s chaos: ${today.toLocaleString()} of ${next.points.toLocaleString()} for ${next.tickets} tickets`
								: "Chaos score"
						}
					>
						<Zap className="size-4 fill-current" aria-hidden />
						<span className="lab-score-title">
							Chaos<span className="sr-only"> score</span>
						</span>
						<strong className="font-display">{score.toLocaleString()}</strong>
						{combo > 1 && <span className="lab-chain">×{combo}</span>}
						{next && (
							<span
								role="progressbar"
								aria-label="Daily chaos goal"
								aria-valuemin={0}
								aria-valuemax={next.points}
								aria-valuenow={today}
								aria-valuetext={`${today} of ${next.points} chaos for ${next.tickets} tickets`}
								className="clock-track"
							>
								<span style={{ transform: `scaleX(${today / next.points})` }} />
							</span>
						)}
					</div>
					<SoundOrb disabled={!controls} />
					{/* Not a pause key: the lab has its own, for building with everything still. */}
					<button type="button" className="orb glass" disabled={!controls} aria-label="Menu" title="Menu" onClick={() => setMenu(true)}>
						<MenuIcon aria-hidden />
					</button>
				</>
			}
			scene={
				<>
					<div
						className="absolute inset-0"
						ref={host}
						onPointerDownCapture={() => setFirstBuild(false)}
						onKeyDownCapture={() => setFirstBuild(false)}
					/>
					{controls && firstBuild && score === 0 && !menu && (
						<div className="lab-brief hud-panel">
							<strong>Start a chain reaction</strong>
							<p>Tap Detonate to blast the barrels. Tap Undo to try again.</p>
							{next && (
								<span>
									{(next.points - today).toLocaleString()} more chaos for {next.tickets} tickets
								</span>
							)}
						</div>
					)}
					<div className="pointer-events-none absolute inset-x-0 top-[calc(max(0.75rem,var(--safe-top))+8rem)] flex justify-center px-3">
						<p role="status" className={message ? "glass glass-pill text-center text-sm font-medium" : "sr-only"}>
							{message ?? ""}
						</p>
					</div>
					{failed ? (
						<div role="alert" className="glass absolute inset-x-6 top-1/3 mx-auto max-w-md rounded-3xl p-6 text-center">
							The lab needs WebGL 2. Try another browser or device.
						</div>
					) : (
						!controls && <GameLoading game="havoc" label="Setting up the lab…" />
					)}
				</>
			}
		/>
	);
}
