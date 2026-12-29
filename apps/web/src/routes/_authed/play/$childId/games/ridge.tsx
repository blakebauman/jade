import { useRidgeline } from "@jade/ridge";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useCallback } from "react";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { GameLoading } from "#/components/roxy/GameLoading.tsx";
import { GameScreen } from "#/components/roxy/GameScreen.tsx";
import { earnTickets, useGamesFree, usePlayClockValue } from "#/lib/play.ts";
import { record } from "#/lib/records.ts";

export const Route = createFileRoute("/_authed/play/$childId/games/ridge")({ component: Ridgeline });
function Ridgeline() {
	const { childId } = Route.useParams();
	const { up } = usePlayClockValue(),
		free = useGamesFree(childId);
	const bestKey = `jade.ridge.best.${childId}`;
	const onFinish = useCallback(
		(score: number) => {
			record(childId, { "ridge.goes": 1, "ridge.best": score });
			if (!free.current) void earnTickets(childId, `ridge:${crypto.randomUUID()}`, Math.min(30, 5 + Math.floor(score / 100)));
		},
		[childId, free],
	);
	const game = useRidgeline({ bestKey, blocked: up, onFinish, loading: <GameLoading game="ridge" label="Building the trail…" /> });
	return (
		<GameScreen
			{...game}
			title="Ridgeline"
			logo={<GameLogo id="ridge" />}
			eyebrow="Games"
			panelLabel="Ride"
			back={
				<Link to="/play/$childId/games" params={{ childId }} className="orb glass" aria-label="Back to Games">
					<ArrowLeft />
				</Link>
			}
		/>
	);
}
