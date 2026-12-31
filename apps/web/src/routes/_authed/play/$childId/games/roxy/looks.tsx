import "#/components/roxy/gallery.css";
import { characterName, MAX_SAVED_LOOKS, starterChoices } from "@jade/core/roxy";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, House, Pencil, Shirt, Star, Ticket, Trash2 } from "lucide-react";
import { useState } from "react";
import { Confirm } from "#/components/Confirm.tsx";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { RoxyFigure } from "#/components/roxy/RoxyFigure.tsx";
import { SoundOrb } from "#/components/roxy/SoundOrb.tsx";
import * as sound from "#/components/roxy/sound.ts";
import { useChild } from "#/lib/child.ts";
import { useOnline } from "#/lib/hooks.ts";
import { progressQuery } from "#/lib/queries.ts";
import { roxyApi, roxyQuery, type SavedLook, shownLook } from "#/lib/roxy.ts";

export const Route = createFileRoute("/_authed/play/$childId/games/roxy/looks")({
	loader: ({ context, params }) => context.queryClient.ensureQueryData(roxyQuery(params.childId)),
	component: MyLooks,
});

/** The child's profile, for their family only: their Roxy and pet, a few numbers, and every look they've saved. */
function MyLooks() {
	const child = useChild();
	const qc = useQueryClient();
	const navigate = useNavigate();
	const online = useOnline();
	const { data } = useSuspenseQuery(roxyQuery(child.id));
	const { data: progress } = useQuery(progressQuery(child.id));
	const stickers = progress?.badges.filter((b) => b.earned).length ?? 0;
	const look = shownLook(child.id, data);
	const [busy, setBusy] = useState(false);
	const [deleting, setDeleting] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const refresh = () => qc.invalidateQueries({ queryKey: roxyQuery(child.id).queryKey });

	async function act(fn: () => Promise<unknown>, then: () => void) {
		if (!online || busy) return;
		setBusy(true);
		setError(null);
		try {
			await fn();
			await refresh();
			then();
		} catch {
			setError("Couldn’t do that. Check the connection and try again.");
		} finally {
			setBusy(false);
		}
	}

	const wearAndEdit = (look: SavedLook) =>
		act(
			async () => {
				await roxyApi.wear(child.id, look.id);
				// Only wearing a saved look replaces an unfinished studio draft.
				localStorage.removeItem(`jade.roxy.${child.id}`);
			},
			() => {
				sound.tryOn();
				void navigate({ to: "/play/$childId/games/roxy", params: { childId: child.id } });
			},
		);

	return (
		<main className="look-gallery">
			<div className="mx-auto min-h-dvh max-w-7xl px-safe-4 py-safe-5 md:px-safe-10">
				<header className="look-heading">
					<Link
						to="/play/$childId/games/roxy"
						params={{ childId: child.id }}
						className="key"
						aria-label={`Back to ${characterName(look)}’s studio`}
					>
						<ArrowLeft size={20} aria-hidden />
						<span>Studio</span>
					</Link>
					<h1>
						<span className="sr-only">{child.name}’s looks</span>
						<GameLogo text={`${child.name}’s looks`} />
					</h1>
					<SoundOrb scene="gallery" />
				</header>
				<div className="look-layout">
					<section aria-label={`${child.name}’s profile`} className="look-profile">
						<div className="look-preview">
							<RoxyFigure look={look} title={`${child.name}’s ${characterName(look)}`} className="block h-auto w-full" />
						</div>
						<div className="look-info">
							<p className="font-display text-2xl font-semibold">{characterName(look)}</p>
							{look.slots.pet && look.petName && <p>with {look.petName}</p>}
							<dl>
								{!data.wallet.free && (
									<div>
										<dt className="text-sm">Tickets</dt>
										<dd className="flex items-center gap-1.5 font-display text-2xl font-semibold tabular-nums">
											<Ticket className="size-5" aria-hidden /> {data.wallet.tickets}
										</dd>
									</div>
								)}
								{!data.wallet.free && data.wallet.stars !== null && (
									<div>
										<dt className="text-sm">Stars to spend</dt>
										<dd className="flex items-center gap-1.5 font-display text-2xl font-semibold tabular-nums">
											<Star className="size-5 fill-current" aria-hidden /> {data.wallet.stars}
										</dd>
									</div>
								)}
								<div>
									<dt className="text-sm">Saved looks</dt>
									<dd className="font-display text-2xl font-semibold tabular-nums">
										{data.looks.length} of {MAX_SAVED_LOOKS}
									</dd>
								</div>
								<div>
									<dt className="text-sm">Badges</dt>
									<dd className="font-display text-2xl font-semibold tabular-nums">{stickers}</dd>
								</div>
							</dl>
						</div>
						<div className="look-links">
							<Link to="/play/$childId/games/roxy" params={{ childId: child.id }} className="key">
								<Shirt className="size-5" aria-hidden /> Style
							</Link>
							<Link to="/play/$childId/games/roxy/home" params={{ childId: child.id }} className="key">
								<House className="size-5" aria-hidden /> Visit home
							</Link>
						</div>
					</section>

					<div className="min-w-0">
						{error && (
							<p role="alert" className="mt-6 font-medium">
								{error}
							</p>
						)}
						{!online && <p className="mt-6 text-page-muted">You’re offline. You can view your looks here. Reconnect to make changes.</p>}

						{data.looks.length === 0 ? (
							<section className="look-empty">
								<div className="look-samples" aria-hidden>
									{starterChoices(child.id, child.settings.gender)
										.slice(1)
										.map((example, i) => (
											<RoxyFigure key={i} look={example} />
										))}
								</div>
								<div>
									<h2 className="text-2xl font-semibold">No saved looks yet</h2>
									<p className="text-page-muted">Style {characterName(look)}, then tap Save look to keep it here.</p>
								</div>
								<Link to="/play/$childId/games/roxy" params={{ childId: child.id }} className="key" data-variant="go">
									<Shirt className="size-5" aria-hidden /> Style {characterName(look)}
								</Link>
							</section>
						) : (
							<ul className="look-shelf">
								{[...data.looks].reverse().map((look) => {
									const wearing = look.id === data.wornLookId;
									return (
										<li key={look.id} className="look-print" data-wearing={wearing || undefined}>
											<div className="look-picture">
												<RoxyFigure look={look.look} title={look.name} className="block h-auto w-full" />
												{wearing && <span className="look-onstage">On stage</span>}
											</div>
											<h2>
												{look.name}
												{look.look.petName && <span> and {look.look.petName}</span>}
											</h2>
											{deleting === look.id ? (
												<Confirm
													className="look-confirm"
													busy={busy || !online}
													message={`Delete ${look.name}?`}
													confirmLabel="Delete"
													onConfirm={() =>
														void act(
															() => roxyApi.remove(child.id, look.id),
															() => {
																sound.putAway();
																setDeleting(null);
															},
														)
													}
													onCancel={() => setDeleting(null)}
												/>
											) : (
												<div className="look-actions">
													<button type="button" className="key" disabled={!online || busy} onClick={() => void wearAndEdit(look)}>
														{wearing ? <Pencil size={16} aria-hidden /> : <Shirt size={16} aria-hidden />} {wearing ? "Edit" : "Wear"}
													</button>
													<button
														type="button"
														className="key"
														disabled={!online || busy}
														aria-label={`Delete ${look.name}`}
														onClick={() => setDeleting(look.id)}
													>
														<Trash2 className="size-4" aria-hidden />
													</button>
												</div>
											)}
										</li>
									);
								})}
							</ul>
						)}
					</div>
				</div>
			</div>
		</main>
	);
}
