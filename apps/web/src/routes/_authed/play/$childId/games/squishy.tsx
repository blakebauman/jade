import type { StudioControls } from "@jade/squishy";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, RotateCcw, Undo2, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { GameLoading } from "#/components/roxy/GameLoading.tsx";
import { GameScreen } from "#/components/roxy/GameScreen.tsx";
import { usePlayClockValue } from "#/lib/play.ts";

export const Route = createFileRoute("/_authed/play/$childId/games/squishy")({ component: Squishy });

function Squishy() {
	const { childId } = Route.useParams();
	const { up } = usePlayClockValue();
	const host = useRef<HTMLDivElement>(null);
	const [controls, setControls] = useState<StudioControls>();
	const [canUndo, setCanUndo] = useState(false);
	const [muted, setMuted] = useState(false);
	const [failed, setFailed] = useState(false);
	useEffect(() => {
		const node = host.current;
		if (!node || up) return;
		const controller = new AbortController();
		const { signal } = controller;
		setControls(undefined);
		setMuted(false);
		setFailed(false);
		void import("@jade/squishy")
			.then(({ mountStudio }) => {
				if (!signal.aborted) setControls(mountStudio(node, signal, `jade.squishy.recipe.${childId}`, setCanUndo));
			})
			.catch(() => {
				if (!signal.aborted) {
					controller.abort();
					setFailed(true);
				}
			});
		return () => controller.abort();
	}, [childId, up]);
	return (
		<GameScreen
			title="Squishy Studio"
			logo={<GameLogo id="squishy" />}
			eyebrow="Games"
			panelLabel="Recipe"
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
					<button
						type="button"
						className="orb glass"
						disabled={!controls}
						aria-label={muted ? "Sound on" : "Sound off"}
						title={muted ? "Sound on" : "Sound off"}
						onClick={() => controls && setMuted(controls.toggleSound())}
					>
						{muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
					</button>
					<button
						type="button"
						className="orb glass"
						disabled={!controls}
						aria-label="Start over"
						title="Start over"
						onClick={() => controls?.reset()}
					>
						<RotateCcw aria-hidden />
					</button>
				</>
			}
			scene={
				<>
					<div className="absolute inset-0" ref={host} />
					{failed ? (
						<div role="alert" className="glass absolute inset-x-6 top-1/3 mx-auto max-w-md rounded-3xl p-6 text-center">
							Squishy Studio couldn’t open. Check your connection and try a browser with WebGL 2.
						</div>
					) : (
						!controls && <GameLoading label="Setting up the studio…" />
					)}
				</>
			}
		/>
	);
}
