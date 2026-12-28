import { characterName, FINDS, PLACE_INFO, PLACES } from "@jade/core/roxy";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { GameLogo, PlaceLettering } from "#/components/home/GameLogo.tsx";
import { SoundOrb } from "#/components/roxy/SoundOrb.tsx";
import * as sound from "#/components/roxy/sound.ts";
import { useChild } from "#/lib/child.ts";
import { useArrive } from "#/lib/curtain.ts";
import { roxyQuery, shownLook } from "#/lib/roxy.ts";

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
	const found = new Set(data.finds);
	return (
		<main className="mx-auto flex min-h-dvh max-w-7xl flex-col px-safe-5 py-safe-6 md:px-safe-10">
			<header className="flex flex-wrap items-center gap-3">
				<Link to="/play/$childId/games" params={{ childId: child.id }} className="key" data-variant="felt">
					<ArrowLeft className="size-5" aria-hidden /> Games
				</Link>
				<h1 className="town-logo">
					<span className="sr-only">Town</span>
					<GameLogo text={`${name}’s town`} />
				</h1>
				<span className="foil px-3 py-1 text-sm">
					{data.finds.length} of {FINDS.length} found
				</span>
				<div className="ml-auto">
					<SoundOrb scene="town" />
				</div>
			</header>
			<ul className="town-map">
				{PLACES.map((id) => {
					const place = PLACE_INFO[id];
					const finds = FINDS.filter((f) => f.place === id);
					const got = finds.filter((f) => found.has(f.id)).length;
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
								<span className="mt-4 block font-medium">{place.note}</span>
								<span className="mt-2 flex items-center gap-2 text-sm font-medium text-page-muted">
									<span className="flex gap-1" aria-hidden>
										{finds.map((f, i) => (
											<span key={f.id} className="find-pip" data-on={i < got || undefined} />
										))}
									</span>
									{got === finds.length ? "Everything found!" : `${got} of ${finds.length} found`}
								</span>
							</Link>
						</li>
					);
				})}
			</ul>
		</main>
	);
}
