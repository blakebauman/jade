import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Pause } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { PauseMenu } from "#/components/play/PauseMenu.tsx";
import { SoundOrb } from "#/components/play/SoundOrb.tsx";
import { GameLoading } from "#/components/roxy/GameLoading.tsx";
import { GameScreen } from "#/components/roxy/GameScreen.tsx";
import { useMuted } from "#/lib/gameSound.ts";
import { earnTickets, useGamesFree, usePlayClockValue } from "#/lib/play.ts";
import { record } from "#/lib/records.ts";
import { orReload } from "#/lib/recover.ts";

const PianoDrift = lazy(() => orReload(import("@jade/piano")).then(({ PianoDrift }) => ({ default: PianoDrift })));

export const Route = createFileRoute("/_authed/play/$childId/games/piano")({ component: Piano });

function Piano() {
	const { childId } = Route.useParams();
	const { up } = usePlayClockValue();
	const free = useGamesFree(childId);
	const [muted] = useMuted();
	const [paused, setPaused] = useState(false);
	useEffect(() => {
		if (up) return;
		function pause(e: KeyboardEvent) {
			if (e.repeat || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return;
			if (e.target instanceof Element && e.target.closest("input,textarea,[contenteditable],[role=dialog],dialog")) return;
			if (e.code === "KeyP" || (paused && e.code === "Escape")) {
				e.preventDefault();
				setPaused(!paused);
			}
		}
		window.addEventListener("keydown", pause);
		return () => window.removeEventListener("keydown", pause);
	}, [up, paused]);
	const onFinish = useCallback(
		(accuracy: number, lesson: number) => {
			record(childId, { "piano.goes": 1, "piano.accuracy": accuracy, "piano.lesson": lesson });
			if (!free.current) void earnTickets(childId, `piano:lesson-${lesson}`, 5);
		},
		[childId, free],
	);
	return (
		<GameScreen
			title="Piano Drift"
			logo={<GameLogo id="piano" />}
			eyebrow="Games"
			panelLabel="Piano"
			insetScene
			back={
				<Link to="/play/$childId/games" params={{ childId }} className="orb glass" aria-label="Back to Games">
					<ArrowLeft />
				</Link>
			}
			orbs={
				<>
					<SoundOrb />
					<button type="button" className="orb glass" onClick={() => setPaused(true)} aria-label="Pause">
						<Pause aria-hidden />
					</button>
				</>
			}
			menu={
				paused &&
				!up && (
					<PauseMenu
						game="piano"
						childId={childId}
						onResume={() => setPaused(false)}
						how={
							<ul>
								<li>Tap Listen to hear the tune.</li>
								<li>Follow waits for each note. Tap Follow to try Rhythm or loop a section.</li>
								<li>The white keys go from A to K on your keyboard. W, E, T, Y and U play the black keys.</li>
								<li>Pick My path for a daily plan or Free play to make up a tune.</li>
							</ul>
						}
					/>
				)
			}
			scene={
				!up && (
					<Suspense fallback={<GameLoading game="piano" label="Tuning the piano…" />}>
						<PianoDrift key={childId} saveKey={`jade.piano.v1.${childId}`} muted={muted} paused={paused} onFinish={onFinish} />
					</Suspense>
				)
			}
		/>
	);
}
