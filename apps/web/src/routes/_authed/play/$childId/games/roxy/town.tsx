import { characterName, FINDS, PLACE_INFO, PLACES } from "@jade/core/roxy";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Search } from "lucide-react";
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

/** Roxy's town: the places she can go, and how much is still hidden in each. */
function Town() {
	useArrive();
	const child = useChild();
	const { data } = useSuspenseQuery(roxyQuery(child.id));
	const name = characterName(shownLook(child.id, data));
	useSendFinds(child.id);
	const found = new Set([...data.finds, ...pendingFinds(child.id)]);
	const collected = FINDS.filter((f) => found.has(f.id)).length;
	return (
		<main className="town-page">
			<div className="mx-auto flex min-h-dvh max-w-7xl flex-col px-safe-5 py-safe-6 md:px-safe-10">
				<header className="town-heading">
					<Link to="/play/$childId/games" params={{ childId: child.id }} className="key" data-variant="felt">
						<ArrowLeft className="size-5" aria-hidden /> Games
					</Link>
					<h1 className="town-logo">
						<span className="sr-only">Town</span>
						<GameLogo text={`${name}’s Sky City`} />
					</h1>
					<SoundOrb scene="town" />
				</header>
				<p className="town-total">
					<Search size={18} aria-hidden /> {collected === FINDS.length ? "Everything found!" : `${collected} of ${FINDS.length} found`}
				</p>
				<ul className="town-map">
					{PLACES.map((id) => {
						const place = PLACE_INFO[id];
						const finds = FINDS.filter((f) => f.place === id);

						return (
							<li key={id}>
								<Link
									to="/play/$childId/games/roxy/place/$placeId"
									params={{ childId: child.id, placeId: id }}
									className="town-place"
									onClick={sound.travel}
								>
									<span className="game-tile">
										<img
											src={`/tiles/place-${id}-512.webp`}
											srcSet={`/tiles/place-${id}-512.webp 512w, /tiles/place-${id}.webp 1024w`}
											sizes="(max-width: 48rem) 92vw, 30vw"
											alt=""
											decoding="async"
											className="absolute inset-0 size-full object-cover"
											draggable={false}
										/>
										<PlaceLettering text={place.label} />
									</span>
									<span className="sr-only">{place.label}. </span>
									<span className="town-note">{place.note}</span>
									<TownFinds finds={finds} found={found} />
								</Link>
							</li>
						);
					})}
				</ul>
			</div>
		</main>
	);
}
