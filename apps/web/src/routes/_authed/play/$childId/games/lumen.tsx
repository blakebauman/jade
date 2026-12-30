import type { Report } from "@jade/lumen";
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

const LumenBay = lazy(() => orReload(import("@jade/lumen")).then(({ LumenBay }) => ({ default: LumenBay })));

export const Route = createFileRoute("/_authed/play/$childId/games/lumen")({ component: Lumen });

function Lumen() {
	const { childId } = Route.useParams();
	const { up } = usePlayClockValue();
	const free = useGamesFree(childId);
	const [muted, toggleMuted] = useMuted();
	const onReport = useCallback(
		(r: Report) => {
			if (r.type === "fire") return void record(childId, { "lumen.fires": 1 });
			record(childId, r.type === "rank" ? { "lumen.people": r.people, "lumen.rings": r.rank } : { "lumen.people": r.people });
			// Each ring pays once for each city, however often it's opened again.
			if (r.type === "rank" && !free.current) void earnTickets(childId, `lumen:${r.city}-${r.rank}`, r.rank * 5);
		},
		[childId, free],
	);
	const loading = <GameLoading game="lumen" label="Raising the bay…" />;

	return (
		<GameScreen
			title="Lumen Bay"
			logo={
				<span className="block h-14 md:mt-2 short:mt-0 short:h-11">
					<GameLogo id="lumen" />
				</span>
			}
			eyebrow="Games"
			panelLabel="City"
			orbs={<SoundOrb />}
			back={
				<Link to="/play/$childId/games" params={{ childId }} className="orb glass" aria-label="Back to Games">
					<ArrowLeft />
				</Link>
			}
			scene={
				<Suspense fallback={loading}>
					{!up && (
						<LumenBay
							key={childId}
							hosted
							storageKey={`jade.lumen.v1.${childId}`}
							muted={muted}
							onMute={toggleMuted}
							onReport={onReport}
							loading={loading}
						/>
					)}
				</Suspense>
			}
		/>
	);
}
