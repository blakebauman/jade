import type { LabControls } from "@jade/lab";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CircleHelp, Volume2, VolumeX, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { GameLoading } from "#/components/roxy/GameLoading.tsx";
import { GameScreen } from "#/components/roxy/GameScreen.tsx";
import { usePlayClockValue } from "#/lib/play.ts";

export const Route = createFileRoute("/_authed/play/$childId/games/havoc")({ component: Havoc });

function Havoc() {
	const { childId } = Route.useParams();
	const { up } = usePlayClockValue();
	const host = useRef<HTMLDivElement>(null);
	const [controls, setControls] = useState<LabControls>();
	const [muted, setMuted] = useState(false);
	const [failed, setFailed] = useState(false);
	const [{ score, combo }, setScore] = useState({ score: 0, combo: 0 });
	useEffect(() => {
		const node = host.current;
		if (!node || up) return;
		const controller = new AbortController();
		setFailed(false);
		setControls(undefined);
		setMuted(false);
		void import("@jade/lab")
			.then(({ mountLab }) =>
				mountLab(node, controller.signal, {
					buildKey: `jade.havoc.build.${childId}`,
					bestKey: `jade.havoc.best.${childId}`,
					onScore: (score, combo) => setScore({ score, combo }),
					onReady: setControls,
				}),
			)
			.catch(() => {
				if (!controller.signal.aborted) setFailed(true);
			});
		return () => controller.abort();
	}, [childId, up]);
	return (
		<GameScreen
			title="Havoc Lab"
			logo={<GameLogo id="havoc" />}
			eyebrow="Games"
			panelLabel="Lab manual"
			back={
				<Link to="/play/$childId/games" params={{ childId }} className="orb glass" aria-label="Back to Games" title="Back to Games">
					<ArrowLeft aria-hidden />
				</Link>
			}
			orbs={
				<>
					<div
						className="glass glass-pill tabular-nums max-[1050px]:short:fixed max-[1050px]:short:top-[4.8rem] max-[1050px]:short:right-[max(1rem,var(--safe-right))]"
						title="Chaos score"
					>
						<Zap className="size-5 max-sm:hidden" aria-hidden />
						<span className="sr-only">Chaos score</span>
						<strong className="font-display text-lg">{score.toLocaleString()}</strong>
						{combo > 1 && <span className="font-display text-sm text-roxy">×{combo}</span>}
					</div>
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
						aria-label="Lab manual"
						title="Lab manual"
						onClick={() => controls?.help()}
					>
						<CircleHelp aria-hidden />
					</button>
				</>
			}
			scene={
				<>
					<div className="absolute inset-0" ref={host} />
					{failed ? (
						<div role="alert" className="glass absolute inset-x-6 top-1/3 mx-auto max-w-md rounded-3xl p-6 text-center">
							The lab needs WebGL 2. Try another browser or device.
						</div>
					) : (
						!controls && <GameLoading label="Setting up the lab…" />
					)}
				</>
			}
		/>
	);
}
