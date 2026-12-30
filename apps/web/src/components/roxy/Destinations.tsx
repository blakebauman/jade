import "./travel.css";
import { SKY_INFO, SKY_PLACES, type SkyPlaceId } from "@jade/core/roxy";
import { Link } from "@tanstack/react-router";
import { Images, MapPinned, Shirt } from "lucide-react";
import { useRef } from "react";
import { useCharacterName } from "#/lib/roxy.ts";
import * as sound from "./sound.ts";

/** Where the character is now: the studio, or a place in the city (home is the loft). */
export type Here = "studio" | SkyPlaceId;

/**
 * "Go to…": every place in Jade's world from wherever the character is, so a kid can hop from the park to the pet shop without
 * going back through the map. The one they're in is marked "here".
 */
export function Destinations({ childId, here }: { childId: string; here: Here }) {
	const dialog = useRef<HTMLDialogElement>(null);
	const name = useCharacterName(childId);
	const close = () => dialog.current?.close();
	/** Off somewhere else: a whoosh, unless it's where they already are. */
	const go = (to: Here) => () => {
		if (to !== here) sound.travel();
		close();
	};
	const row = "travel-link";
	const mark = (id: Here) =>
		id === here ? (
			<span className="travel-here" aria-hidden>
				· here
			</span>
		) : null;
	return (
		<>
			<button
				type="button"
				className="orb glass"
				aria-label="Go to…"
				title="Go to…"
				aria-haspopup="dialog"
				onClick={() => dialog.current?.showModal()}
			>
				<MapPinned aria-hidden />
			</button>
			{/* biome-ignore lint/a11y/useKeyWithClickEvents: only a tap on the backdrop; the keyboard closes it with Esc or Cancel. */}
			<dialog
				ref={dialog}
				aria-labelledby="destinations-title"
				className="travel-menu"
				onClick={(e) => {
					// A tap on the backdrop (outside the card) closes it.
					if (e.target === e.currentTarget) close();
				}}
			>
				<div className="travel-inner">
					<h2 id="destinations-title" className="mb-4 font-display text-xl font-semibold">
						Where to?
					</h2>
					<nav aria-label={`Places in ${name}’s world`} className="travel-grid">
						<Link
							to="/play/$childId/games/roxy"
							params={{ childId }}
							activeOptions={{ exact: true }}
							className={row}
							aria-current={here === "studio" ? "page" : undefined}
							onClick={go("studio")}
						>
							<Shirt aria-hidden />
							<span>Studio</span> {mark("studio")}
						</Link>
						<Link
							to="/play/$childId/games/roxy/looks"
							params={{ childId }}
							className={row}
							onClick={() => {
								sound.travel();
								close();
							}}
						>
							<Images aria-hidden />
							<span>My looks</span>
						</Link>
						{SKY_PLACES.map((p) => (
							<Link
								key={p}
								to="/play/$childId/games/roxy/place/$placeId"
								params={{ childId, placeId: p }}
								activeOptions={{ exact: true }}
								className={row}
								aria-current={here === p ? "page" : undefined}
								onClick={go(p)}
							>
								<img src={`/sky/${p}-512.webp`} alt="" loading="lazy" draggable={false} />
								<span>{SKY_INFO[p].label}</span> {mark(p)}
							</Link>
						))}
					</nav>
					<button type="button" className="travel-cancel" onClick={close}>
						Cancel
					</button>
				</div>
			</dialog>
		</>
	);
}
