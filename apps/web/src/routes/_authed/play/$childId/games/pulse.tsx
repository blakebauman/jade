import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { lazy, Suspense, useCallback } from "react";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { SoundOrb } from "#/components/play/SoundOrb.tsx";
import { GameLoading } from "#/components/roxy/GameLoading.tsx";
import { GameScreen } from "#/components/roxy/GameScreen.tsx";
import { useMuted } from "#/lib/gameSound.ts";
import { earnTickets, useGamesFree, usePlayClockValue } from "#/lib/play.ts";
import { record } from "#/lib/records.ts";
import { orReload } from "#/lib/recover.ts";

const Pulse = lazy(() => orReload(import("@jade/pulse")).then(({ Pulse }) => ({ default: Pulse })));

export const Route = createFileRoute("/_authed/play/$childId/games/pulse")({ component: PulseFoundry });

function PulseFoundry() {
	const { childId } = Route.useParams();
	const { up } = usePlayClockValue();
	const free = useGamesFree(childId);
	const [muted] = useMuted();
	const onFinish = useCallback(
		(score: number, stars: number, streak: number) => {
			record(childId, { "pulse.goes": stars > 0 ? 1 : 0, "pulse.best": score, "pulse.stars": stars, "pulse.streak": streak });
			if (stars > 0 && !free.current) void earnTickets(childId, `pulse:${crypto.randomUUID()}`, stars * 5);
		},
		[childId, free],
	);

	return (
		<GameScreen
			title="Pulse Foundry"
			logo={
				<span className="block h-14 md:mt-2">
					<GameLogo id="pulse" />
				</span>
			}
			eyebrow="Games"
			panelLabel="Pads"
			orbs={<SoundOrb />}
			back={
				<Link to="/play/$childId/games" params={{ childId }} className="orb glass" aria-label="Back to Games">
					<ArrowLeft />
				</Link>
			}
			scene={
				<div className="size-full bg-[#0c0a16] pt-[calc(max(0.75rem,var(--safe-top))+3.75rem)] md:pt-[calc(max(1.5rem,var(--safe-top))+3.75rem)]">
					{/* GameScreen already supplies the title and top inset. Keep the game's settings key on the right. */}
					<div className="size-full [--safe-top:0px] [&_.pf-home_header]:justify-end!">
						<Suspense fallback={<GameLoading game="pulse" label="Tuning the pads…" />}>
							{!up && <Pulse key={childId} storageKey={`jade.pulse.v1.${childId}`} muted={muted} onFinish={onFinish} />}
						</Suspense>
					</div>
				</div>
			}
		/>
	);
}
