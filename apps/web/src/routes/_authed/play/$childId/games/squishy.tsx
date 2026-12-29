import type { StudioControls } from "@jade/squishy";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Pause, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { PauseMenu } from "#/components/play/PauseMenu.tsx";
import { SoundOrb } from "#/components/play/SoundOrb.tsx";
import { GameLoading } from "#/components/roxy/GameLoading.tsx";
import { GameScreen } from "#/components/roxy/GameScreen.tsx";
import { useMuted } from "#/lib/gameSound.ts";
import { usePlayClockValue } from "#/lib/play.ts";
import { newsOf, record } from "#/lib/records.ts";
import { orReload } from "#/lib/recover.ts";

export const Route = createFileRoute("/_authed/play/$childId/games/squishy")({ component: Squishy });

function Squishy() {
	const { childId } = Route.useParams();
	const { up } = usePlayClockValue();
	const host = useRef<HTMLDivElement>(null);
	const [controls, setControls] = useState<StudioControls>();
	const [canUndo, setCanUndo] = useState(false);
	const [muted] = useMuted();
	const [menu, setMenu] = useState(false);
	const [failed, setFailed] = useState(false);
	const [message, setMessage] = useState<string | null>(null);
	useEffect(() => {
		const node = host.current;
		if (!node || up) return;
		const controller = new AbortController();
		const { signal } = controller;
		setControls(undefined);
		setMenu(false);
		setFailed(false);
		void orReload(import("@jade/squishy"))
			.then(({ mountStudio }) => {
				if (!signal.aborted)
					setControls(
						mountStudio(node, signal, `jade.squishy.recipe.${childId}`, setCanUndo, (did) => {
							const news = newsOf(record(childId, { [`squishy.${did}`]: 1 }));
							if (news) setMessage(news);
						}),
					);
			})
			.catch(() => {
				if (!signal.aborted) {
					controller.abort();
					setFailed(true);
				}
			});
		return () => controller.abort();
	}, [childId, up]);
	useEffect(() => {
		if (!message) return;
		const t = setTimeout(() => setMessage(null), 4000);
		return () => clearTimeout(t);
	}, [message]);
	useEffect(() => controls?.hold(menu, muted), [controls, menu, muted]);
	useEffect(() => {
		if (!controls || menu || up) return;
		function pause(e: KeyboardEvent) {
			if (e.code === "KeyP" && !e.repeat && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey) setMenu(true);
		}
		window.addEventListener("keydown", pause);
		return () => window.removeEventListener("keydown", pause);
	}, [controls, menu, up]);
	return (
		<GameScreen
			title="Squishy Studio"
			logo={<GameLogo id="squishy" />}
			eyebrow="Games"
			panelLabel="Recipe"
			menu={
				menu &&
				!up && (
					<PauseMenu
						game="squishy"
						childId={childId}
						onResume={() => setMenu(false)}
						onRestart={() => {
							controls?.restart();
							setMenu(false);
						}}
						restartNote="You’ll start a fresh batch. Undo brings your squishy back."
						how={
							<ul>
								<li>Hold to pour glue and activator. Drag to stir and knead.</li>
								<li>Choose a colour, glitter and toppings, then dress your squishy.</li>
								<li>Pull to stretch. Rub gently or press T to tickle.</li>
								<li>Feed, wash and play together. Tap Sleep for a nap.</li>
							</ul>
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
					<button
						type="button"
						className="orb glass"
						disabled={!controls || !canUndo}
						aria-label="Undo"
						title="Undo"
						onClick={() => controls?.undo()}
					>
						<Undo2 aria-hidden />
					</button>
					<SoundOrb disabled={!controls} />
					<button type="button" className="orb glass" disabled={!controls} aria-label="Pause" title="Pause" onClick={() => setMenu(true)}>
						<Pause aria-hidden />
					</button>
				</>
			}
			scene={
				<>
					<div className="absolute inset-0" ref={host} />
					<div className="pointer-events-none absolute inset-x-0 top-[calc(max(0.75rem,var(--safe-top))+4.5rem)] flex justify-center px-3">
						<p role="status" className={message ? "glass glass-pill text-center text-sm font-medium" : "sr-only"}>
							{message ?? ""}
						</p>
					</div>
					{failed ? (
						<div role="alert" className="glass absolute inset-x-6 top-1/3 mx-auto max-w-md rounded-3xl p-6 text-center">
							Squishy Studio couldn’t open. Check your connection and try a browser with WebGL 2.
						</div>
					) : (
						!controls && <GameLoading game="squishy" label="Setting up the studio…" />
					)}
				</>
			}
		/>
	);
}
