import { favoriteGame, TROPHIES, trophyEarned } from "@jade/core";
import { characterName } from "@jade/core/roxy";
import { KidTile } from "@jade/ui/components/kid-tile";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Flame, Heart, Shirt, Sparkle, Star, Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BadgeSheet, Sheet } from "#/components/home/HomeSheets.tsx";
import { TileArt } from "#/components/home/TileArt.tsx";
import { LevelBar, titleOf, WearPicker } from "#/components/play/Level.tsx";
import { TrophyRow } from "#/components/play/Trophies.tsx";
import { useChild } from "#/lib/child.ts";
import { boxesOf, raise } from "#/lib/curtain.ts";
import { GAMES, gameName } from "#/lib/games.ts";
import { playQuery } from "#/lib/play.ts";
import { progressQuery } from "#/lib/queries.ts";
import { bestLine, seeTrophies, useRecords } from "#/lib/records.ts";
import { roxyQuery, shownLook } from "#/lib/roxy.ts";
import { type GameId, isGame, markPlayed, tileOrder } from "#/lib/wall.ts";

export const Route = createFileRoute("/_authed/play/$childId/profile")({
	loader: ({ context, params }) =>
		Promise.all([
			context.queryClient.prefetchQuery(roxyQuery(params.childId)),
			context.queryClient.prefetchQuery(progressQuery(params.childId)),
			context.queryClient.prefetchQuery(playQuery(params.childId)),
		]),
	component: Profile,
});

/** The kid's own page: their character, and what they've done in every game. What they've earned in Learn has its own place, last. */
function Profile() {
	const child = useChild();
	const { data: roxy } = useQuery(roxyQuery(child.id));
	const { data: progress } = useQuery(progressQuery(child.id));
	const { data: play } = useQuery(playQuery(child.id));
	const look = roxy && shownLook(child.id, roxy);
	const name = characterName(look);
	const { records, level, fresh, freshRewards } = useRecords(child.id);
	const wear = useRef<HTMLDialogElement>(null);
	// What was new on opening the page stays marked while it's open; looking at it is what makes it seen.
	const [news, setNews] = useState<ReadonlySet<string>>(new Set());
	useEffect(() => {
		if (fresh.length + freshRewards.length === 0) return;
		setNews((was) => new Set([...was, ...fresh.map((t) => t.id), ...freshRewards.map((r) => `${r.kind}:${r.id}`)]));
		seeTrophies(child.id);
	}, [fresh, freshRewards, child.id]);

	const [order] = useState(() => tileOrder(child.id).filter(isGame));
	const earned = TROPHIES.filter((t) => trophyEarned(t, records)).length;
	const newWear = [...news].filter((n) => n.includes(":")).length;
	const favorite = favoriteGame(records);
	const open = !play || play.open;
	const stars = progress?.stats.totalStars ?? 0;
	const streak = progress?.stats.currentStreak ?? 0;

	/** A game's picture and name, to play it; just the picture and name while a parent's limit has games shut. */
	const toGame = (id: GameId, inside: React.ReactNode, className: string) =>
		open ? (
			<Link
				to={GAMES[id].to}
				params={{ childId: child.id }}
				className={className}
				onClick={(e) => {
					if (e.metaKey || e.ctrlKey || e.shiftKey) return;
					markPlayed(child.id, id);
					raise(id, boxesOf(e.currentTarget.firstElementChild!));
				}}
			>
				{inside}
			</Link>
		) : (
			<div className={className}>{inside}</div>
		);

	return (
		<main className="home">
			<header className="flex items-center gap-4">
				<Link to="/play/$childId" params={{ childId: child.id }} className="key">
					<ArrowLeft className="size-5" aria-hidden /> Games
				</Link>
			</header>

			<div className="profile">
				<section className="profile-card" aria-label="About you">
					<div className="profile-stage" aria-hidden>
						<TileArt id="roxy" look={look} sizes="(max-width: 60rem) 100vw, 24rem" />
					</div>
					<div className="grid gap-4 p-5">
						<div className="flex min-w-0 items-center gap-3">
							<span aria-hidden className="shrink-0">
								<KidTile name={child.name} avatar={child.avatar} frame={child.frame} size={56} />
							</span>
							<div className="min-w-0">
								<h1 className="font-display text-3xl font-semibold break-words">{child.name}</h1>
								{titleOf(child.title) && <p className="font-medium text-page-muted">{titleOf(child.title)}</p>}
							</div>
						</div>
						<LevelBar level={level} />
						<div>
							<p className="flex items-center gap-2 font-semibold tabular-nums">
								<Trophy className="size-5 shrink-0" aria-hidden /> {earned} of {TROPHIES.length} trophies
							</p>
						</div>
						{favorite && (
							<p className="flex items-center gap-2">
								<Heart className="size-5 shrink-0" aria-hidden />
								<span>
									Favorite game: <span className="font-semibold">{gameName(favorite, name)}</span>
								</span>
							</p>
						)}
						<button
							type="button"
							className="key relative w-full"
							onClick={() => wear.current?.showModal()}
							aria-label={`Frames and titles${newWear ? `, ${newWear} new` : ""}`}
						>
							<Sparkle className="size-5" aria-hidden /> Frames and titles
							{newWear > 0 && (
								<span className="key-count" aria-hidden>
									{newWear}
								</span>
							)}
						</button>
						{open && (
							<Link to={GAMES.roxy.to} params={{ childId: child.id }} className="key w-full" onClick={() => raise("roxy")}>
								<Shirt className="size-5" aria-hidden /> Change {name}’s look
							</Link>
						)}
					</div>
				</section>

				<div className="grid min-w-0 content-start gap-[var(--gap)]">
					<h2 className="font-display text-2xl font-semibold">Trophies</h2>
					<ul className="profile-games">
						{order.map((id) => {
							const best = bestLine(id, records);
							return (
								<li key={id} className="profile-game">
									{toGame(
										id,
										<>
											<span className="relative size-16 shrink-0 overflow-hidden rounded-2xl" aria-hidden>
												<TileArt id={id} look={look} sizes="4rem" />
											</span>
											<span className="min-w-0">
												<span className="block font-display text-xl font-semibold">{gameName(id, name)}</span>
												<span className="block text-sm text-page-muted tabular-nums">{best ?? "Not played yet"}</span>
											</span>
										</>,
										"profile-game-head",
									)}
									<TrophyRow trophies={TROPHIES.filter((t) => t.game === id)} records={records} fresh={news} />
								</li>
							);
						})}
					</ul>

					{progress && progress.badges.length > 0 && (
						<section className="profile-game" aria-labelledby="learn-badges">
							<div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
								<h2 id="learn-badges" className="font-display text-2xl font-semibold">
									Badges from Learn
								</h2>
								<p className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium tabular-nums">
									<span className="inline-flex items-center gap-1.5">
										<Star className="size-4.5 fill-silver text-silver-edge" aria-hidden /> {stars} {stars === 1 ? "star" : "stars"}
									</span>
									{streak > 0 && (
										<span className="inline-flex items-center gap-1.5">
											<Flame className="size-4.5" aria-hidden /> {streak} {streak === 1 ? "day" : "days in a row"}
										</span>
									)}
								</p>
							</div>
							<BadgeSheet badges={progress.badges} wide />
						</section>
					)}
				</div>
			</div>

			<Sheet sheetRef={wear} title="Frames and titles">
				<WearPicker child={child} level={level.level} fresh={news} />
			</Sheet>
		</main>
	);
}
