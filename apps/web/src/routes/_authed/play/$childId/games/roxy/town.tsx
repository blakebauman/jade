import "#/components/roxy/sky/sky.css";
import "#/components/roxy/sky/map.css";
import { characterName, FINDS, SKY_INFO, SKY_PLACES } from "@jade/core/roxy";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Search } from "lucide-react";
import type { CSSProperties } from "react";
import { GameLogo, PlaceLettering } from "#/components/home/GameLogo.tsx";
import { SoundOrb } from "#/components/roxy/SoundOrb.tsx";
import * as sound from "#/components/roxy/sound.ts";
import { TownFinds } from "#/components/roxy/TownFinds.tsx";
import { useChild } from "#/lib/child.ts";
import { useArrive } from "#/lib/curtain.ts";
import { pendingFinds, roxyQuery, shownLook, useSendFinds } from "#/lib/roxy.ts";

export const Route = createFileRoute("/_authed/play/$childId/games/roxy/town")({
	loader: ({ context, params }) => context.queryClient.ensureQueryData(roxyQuery(params.childId)),
	component: Town,
});

/** The sky city's map: an island for each place, and how much is still hidden in those that hide things. */
function Town() {
	useArrive();
	const child = useChild();
	const { data } = useSuspenseQuery(roxyQuery(child.id));
	const name = characterName(shownLook(child.id, data));
	useSendFinds(child.id);
	const found = new Set([...data.finds, ...pendingFinds(child.id)]);
	const collected = FINDS.filter((f) => found.has(f.id)).length;
	return (
		<main className="sky-map-page">
			<div className="sky-air" aria-hidden />
			<div className="sky-map-in px-safe-4 py-safe-4 md:px-safe-8">
				<header className="sky-map-head">
					<Link to="/play/$childId/games" params={{ childId: child.id }} className="key">
						<ArrowLeft className="size-5" aria-hidden /> Games
					</Link>
					<div>
						<h1>
							<span className="sr-only">{name}’s Sky City</span>
							<GameLogo text={`${name}’s Sky City`} />
						</h1>
						<p className="town-total">
							<Search size={18} aria-hidden /> {collected === FINDS.length ? "Everything found!" : `${collected} of ${FINDS.length} found`}
						</p>
					</div>
					<SoundOrb scene="town" />
				</header>
				<ul className="sky-map">
					{SKY_PLACES.map((id, n) => {
						const place = SKY_INFO[id];
						const finds = FINDS.filter((f) => f.place === id);
						return (
							<li key={id}>
								<Link
									to="/play/$childId/games/roxy/place/$placeId"
									params={{ childId: child.id, placeId: id }}
									className="sky-isle"
									onClick={sound.travel}
								>
									<span className="sky-isle-art" style={{ "--n": n } as CSSProperties}>
										<img
											src={`/sky/${id}-512.webp`}
											srcSet={`/sky/${id}-512.webp 512w, /sky/${id}.webp 1024w`}
											sizes="(max-width: 56rem) 48vw, 30vw"
											alt=""
											decoding="async"
											draggable={false}
										/>
									</span>
									<span className="sky-isle-name">
										<PlaceLettering text={place.label} />
									</span>
									<span className="sr-only">{place.label}. </span>
									<span className="sky-isle-note">{place.note}</span>
									{finds.length > 0 && <TownFinds finds={finds} found={found} />}
								</Link>
							</li>
						);
					})}
				</ul>
			</div>
		</main>
	);
}
