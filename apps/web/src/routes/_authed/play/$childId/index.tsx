import { type Quest, questCollectable, questDone, questHave, type SPELLING_MODES } from "@jade/core";
import { SKILL_LABEL, turtleName } from "@jade/core/code";
import { TOPIC_LABEL } from "@jade/core/math";
import { characterName, FINDS, withName } from "@jade/core/roxy";
import { KidTile } from "@jade/ui/components/kid-tile";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Clock, Flame, Settings2, Star, Target, Ticket, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BadgeIcon, badgeFace } from "#/components/BadgeIcon.tsx";
import "#/components/play/shelves.css";
import { Brand } from "#/components/Brand.tsx";
import { TileLogo } from "#/components/home/GameLogo.tsx";
import type { Tile } from "#/components/home/GameTile.tsx";
import { GameWall } from "#/components/home/GameWall.tsx";
import { BadgeSheet, ClosedLine, Sheet } from "#/components/home/HomeSheets.tsx";
import { LearnRow } from "#/components/home/LearnRow.tsx";
import { TileArt } from "#/components/home/TileArt.tsx";
import { MoreTime } from "#/components/play/PlayBits.tsx";
import { QuestBoard } from "#/components/play/QuestBoard.tsx";
import { listIsFor, newestFirst } from "#/lib/api.ts";
import { useChild } from "#/lib/child.ts";
import { resumableCode } from "#/lib/codeRound.ts";
import { boxesOf, raise } from "#/lib/curtain.ts";
import { GAMES, gameName, questGame } from "#/lib/games.ts";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { resumableMath } from "#/lib/mathRound.ts";
import { playQuery, useTicketSync } from "#/lib/play.ts";
import { childrenQuery, listsQuery, progressQuery } from "#/lib/queries.ts";
import { useQuests } from "#/lib/quests.ts";
import { bestLine, useRecords } from "#/lib/records.ts";
import { resumableRound } from "#/lib/round.ts";
import { roxyQuery, shownLook } from "#/lib/roxy.ts";
import { speaker } from "#/lib/speaker.ts";
import { type GameId, isGame, type LearnId, markPlayed, nextTile, type TileId, tileOrder } from "#/lib/wall.ts";

export const Route = createFileRoute("/_authed/play/$childId/")({
	loader: ({ context, params }) =>
		Promise.all([
			context.queryClient.prefetchQuery(progressQuery(params.childId)),
			context.queryClient.prefetchQuery(roxyQuery(params.childId)),
			context.queryClient.prefetchQuery({ ...playQuery(params.childId), staleTime: 0 }),
			context.queryClient.prefetchQuery(listsQuery),
			context.queryClient.prefetchQuery(childrenQuery),
		]),
	component: Home,
});

type SpellingMode = (typeof SPELLING_MODES)[number];

/** The arrows, Home and End move between tiles as they lie on the page, games and Learn alike. */
function useTileKeys(page: React.RefObject<HTMLElement | null>) {
	useEffect(() => {
		function onKey(e: KeyboardEvent) {
			if (e.altKey || e.ctrlKey || e.metaKey || !/^(Arrow(Up|Down|Left|Right)|Home|End)$/.test(e.key)) return;
			if (document.querySelector("dialog[open]")) return;
			const tiles = [...(page.current?.querySelectorAll<HTMLElement>("[data-home-tile]") ?? [])];
			const from = tiles.indexOf(document.activeElement as HTMLElement);
			if (from < 0) {
				// Nothing picked yet: left or right picks the first tile, and the rest still scroll the page.
				if (document.activeElement !== document.body || !/^Arrow(Left|Right)$/.test(e.key)) return;
				e.preventDefault();
				tiles[0]?.focus();
				return;
			}
			e.preventDefault();
			tiles[
				nextTile(
					tiles.map((t) => t.getBoundingClientRect()),
					from,
					e.key,
				)
			]?.focus();
		}
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [page]);
}

function Home() {
	const child = useChild();
	useTicketSync(child.id);
	const navigate = useNavigate();
	const { data: progress } = useQuery(progressQuery(child.id));
	const { data: roxy } = useQuery(roxyQuery(child.id));
	const { data: play } = useQuery(playQuery(child.id));
	const { data: lists } = useQuery(listsQuery);
	const { data: kids } = useQuery(childrenQuery);
	const look = roxy && shownLook(child.id, roxy);
	const roxyName = characterName(look);
	const locked = !!play && !play.open;
	const params = { childId: child.id };

	const { records, fresh, freshRewards, level } = useRecords(child.id);
	const news = fresh.length + freshRewards.length;
	const [order] = useState(() => tileOrder(child.id));

	const holiday = roxy?.holidays[0];
	const games: Record<GameId, Omit<Tile, "id">> = {
		squishy: {
			name: GAMES.squishy.name,
			line: "Make, dress and care for your own squishy!",
			go: () => navigate({ to: GAMES.squishy.to, params }),
		},
		bloom: {
			name: GAMES.bloom.name,
			line: "Color a picture and watch it pop off the page!",
			stat: bestLine("bloom", records),
			go: () => navigate({ to: GAMES.bloom.to, params }),
		},
		pulse: {
			name: GAMES.pulse.name,
			line: "Tap the pads to light up the stage or record your own beat!",
			stat: bestLine("pulse", records),
			go: () => navigate({ to: GAMES.pulse.to, params }),
		},
		piano: {
			name: GAMES.piano.name,
			line: "Listen to a tune and play it back on the piano!",
			stat: bestLine("piano", records),
			go: () => navigate({ to: GAMES.piano.to, params }),
		},
		lumen: {
			name: GAMES.lumen.name,
			line: "Grow a city by the sea and light the tower, ring by ring!",
			stat: bestLine("lumen", records),
			go: () => navigate({ to: GAMES.lumen.to, params }),
		},
		ridge: {
			name: GAMES.ridge.name,
			line: "Race downhill, jump logs and land a 360!",
			stat: bestLine("ridge", records),
			go: () => navigate({ to: GAMES.ridge.to, params }),
		},
		havoc: {
			name: GAMES.havoc.name,
			line: "Build a machine, fling a bot and set off a chain reaction!",
			stat: bestLine("havoc", records),
			go: () => navigate({ to: GAMES.havoc.to, params }),
		},
		roxy: {
			name: roxyName,
			line: "Style your own character, then turn them into an animal with a magic gem.",
			stat: holiday && `${holiday.label} collection`,
			go: () => navigate({ to: GAMES.roxy.to, params }),
		},
		town: {
			name: gameName("town", roxyName),
			line: `Take ${roxyName} and your pet to the park, the pet shop and school, and find what’s hidden.`,
			stat: roxy && `${roxy.finds.length} of ${FINDS.length} found`,
			go: () => navigate({ to: GAMES.town.to, params }),
		},
		gobble: {
			name: GAMES.gobble.name,
			line: "Be a hungry hole! Gobble flowers, then cars, then whole houses, and be the biggest in town.",
			stat: bestLine("gobble", records),
			go: () => navigate({ to: GAMES.gobble.to, params }),
		},
		jelly: {
			name: GAMES.jelly.name,
			line: "Turn and drop wobbly jelly blocks to fill whole rows. Fill a row and it pops!",
			stat: bestLine("jelly", records),
			go: () => navigate({ to: GAMES.jelly.to, params }),
		},
		woods: {
			name: GAMES.woods.name,
			line: "Dig and build on your island, keep the campfire burning all night, and bring lost animals home.",
			stat: bestLine("woods", records),
			go: () => navigate({ to: GAMES.woods.to, params }),
		},
		phoenix: {
			name: GAMES.phoenix.name,
			line: "DJ the rooftop party! Tap to the beat to get everyone dancing, and make the Phoenix rise.",
			stat: bestLine("phoenix", records),
			go: () => navigate({ to: GAMES.phoenix.to, params }),
		},
	};

	const spellingLeft = resumableRound(child.id);
	const mathLeft = resumableMath(child.id);
	const codeLeft = resumableCode(child.id);
	const spellingDue = progress?.reviewDue.length ?? 0;
	const factsDue = progress?.math.factsDue.length ?? 0;
	const puzzlesDue = progress?.code?.due.length ?? 0;
	const newest = lists && newestFirst(lists.filter((l) => listIsFor(l, child.id)))[0];
	const played = newest?.perChild.find((p) => p.childId === child.id && p.lastPlayedAt);
	// A round to finish shows how far it has come; with none, the count says what's waiting.
	const learn: Record<LearnId, Omit<Tile, "id">> = {
		spelling: {
			name: "Spelling",
			line: spellingLeft
				? `Finish ${spellingLeft.listId ? spellingLeft.name : "your review words"}: ${spellingLeft.done} of ${spellingLeft.total} done.`
				: spellingDue > 0
					? `${spellingDue} ${spellingDue === 1 ? "word wants" : "words want"} another go.`
					: newest
						? played
							? `${newest.name}: ${played.mastered} of ${newest.wordCount} mastered.`
							: `${newest.name}: ${newest.wordCount} new ${newest.wordCount === 1 ? "word" : "words"}.`
						: "Hear the word, then spell it, like a real bee.",
			count: spellingLeft ? undefined : spellingDue || (newest && !played ? newest.wordCount : undefined),
			progress: spellingLeft ? spellingLeft.done / spellingLeft.total : undefined,
			go: () =>
				spellingLeft
					? navigate({
							to: "/play/$childId/round/$listId/$mode",
							params: { ...params, listId: spellingLeft.listId ?? "review", mode: spellingLeft.mode as SpellingMode },
							search: { resume: true },
						})
					: navigate({ to: "/play/$childId/spelling", params }),
		},
		math: {
			name: "Math",
			line: mathLeft
				? `Finish your ${mathLeft.mode === "mathreview" ? "facts review" : TOPIC_LABEL[mathLeft.mode].toLowerCase()}: ${mathLeft.done} of ${mathLeft.total} done.`
				: factsDue > 0
					? `${factsDue} ${factsDue === 1 ? "fact wants" : "facts want"} another go.`
					: "Times tables, fractions and story problems.",
			count: mathLeft ? undefined : factsDue || undefined,
			progress: mathLeft ? mathLeft.done / mathLeft.total : undefined,
			go: () =>
				mathLeft
					? navigate({ to: "/play/$childId/math/$topic", params: { ...params, topic: mathLeft.mode }, search: { resume: true } })
					: navigate({ to: "/play/$childId/math", params }),
		},
		code: {
			name: "Code",
			line: codeLeft
				? `Finish your ${codeLeft.mode === "codereview" ? "code review" : SKILL_LABEL[codeLeft.mode].toLowerCase()} puzzles: ${codeLeft.done} of ${codeLeft.total} done.`
				: puzzlesDue > 0
					? `${puzzlesDue} ${puzzlesDue === 1 ? "puzzle wants" : "puzzles want"} another go.`
					: `Steer ${turtleName(child.settings)} the turtle with real Python.`,
			count: codeLeft ? undefined : puzzlesDue || undefined,
			progress: codeLeft ? codeLeft.done / codeLeft.total : undefined,
			go: () =>
				codeLeft
					? navigate({ to: "/play/$childId/code/$topic", params: { ...params, topic: codeLeft.mode }, search: { resume: true } })
					: navigate({ to: "/play/$childId/code", params }),
		},
	};

	const { quests: today, state: questState, waiting } = useQuests(child.id);
	const questIn = new Map(today.filter((q) => !questDone(q, questState)).map((q) => [questGame(q), q]));
	const open = (id: TileId, go: () => void) => (from?: Element) => {
		markPlayed(child.id, id);
		if (isGame(id)) raise(id, from && boxesOf(from));
		speaker.unlock();
		go();
	};
	const wall = order.filter(isGame).map((id): Tile => {
		const g = games[id];
		const q = locked ? undefined : questIn.get(id);
		return {
			...g,
			id,
			quest: q && `${withName(q.label, roxyName)}, ${questHave(q, questState)} of ${q.need}`,
			locked: locked ? (play?.shut ? "opens after practice" : "out of time") : undefined,
			go: open(id, g.go),
		};
	});
	// Learn keeps its order, so each subject is always in the same place.
	const subjects = (Object.keys(learn) as LearnId[]).map((id): Tile => ({ ...learn[id], id, go: open(id, learn[id].go) }));

	const page = useRef<HTMLElement>(null);
	useTileKeys(page);
	const badges = useRef<HTMLDialogElement>(null);
	const quests = useRef<HTMLDialogElement>(null);
	const time = useRef<HTMLDialogElement>(null);
	const shutLine = useRef<HTMLDivElement>(null);

	const stars = progress?.stats.totalStars ?? 0;
	const streak = progress?.stats.currentStreak ?? 0;
	const earned = progress?.badges.filter((b) => b.earned).length ?? 0;
	const ready = play && !play.settings.free ? today.filter((q) => !waiting.includes(q.id) && questCollectable(q, questState)).length : 0;
	const timeCosts = !!play?.settings.timeCosts && !play.settings.free;
	const minutesLeft = play ? Math.ceil(play.time.secondsLeft / 60) : 0;
	// A quest card goes straight to its game, remembered as a tile press would be.
	const goQuest = (q: Quest) => {
		quests.current?.close();
		wall.find((t) => t.id === questGame(q))?.go();
	};
	// Practice opens the games where the kid left off: a round to finish, else Spelling.
	const practice =
		subjects.find((t) => t.progress !== undefined) ?? subjects.find((t) => t.id === (newest || spellingDue ? "spelling" : "math"))!;

	const learnRow = (
		<LearnRow tiles={subjects}>
			{progress && progress.badges.length > 0 && (
				<button type="button" className="badge-case" onClick={() => badges.current?.showModal()}>
					<span className="flex items-baseline justify-between gap-3">
						<span className="font-display text-xl font-semibold">Badges</span>
						<span className="text-sm font-medium text-page-muted tabular-nums">
							{earned} of {progress.badges.length}
						</span>
					</span>
					<span className="badge-case-row" aria-hidden>
						{/* What's earned first, then the next ones to get. */}
						{[...progress.badges]
							.sort((a, b) => Number(b.earned) - Number(a.earned))
							.map((b) =>
								b.earned ? (
									<span
										key={b.id}
										className={`sticker grid aspect-square place-items-center !rounded-xl ${badgeFace(b.icon) === "foil" ? "foil" : ""}`}
										data-place={badgeFace(b.icon) === "foil" ? undefined : badgeFace(b.icon)}
									>
										<BadgeIcon icon={b.icon} className="size-1/2" />
									</span>
								) : (
									<span key={b.id} className="grid aspect-square place-items-center rounded-xl bg-page-deep text-page-muted">
										<BadgeIcon icon={b.icon} className="size-1/2" />
									</span>
								),
							)}
					</span>
					<span className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium tabular-nums">
						<span className="inline-flex items-center gap-1.5">
							<Star className="size-4.5 fill-silver text-silver-edge" aria-hidden /> {stars} {stars === 1 ? "star" : "stars"}
						</span>
						{streak > 0 && (
							<span className="inline-flex items-center gap-1.5">
								<Flame className="size-4.5" aria-hidden /> {streak} {streak === 1 ? "day" : "days in a row"}
							</span>
						)}
					</span>
				</button>
			)}
		</LearnRow>
	);

	return (
		<main ref={page} className="home play-home">
			<h1 className="sr-only">{child.name}’s games</h1>

			{/* Who's playing, and what they have to spend. */}
			<header className="play-banner" data-metered={timeCosts || undefined}>
				<Link
					to="/play/$childId/profile"
					params={params}
					className="home-kid"
					aria-label={`${child.name}, level ${level.level}: your page and trophies${news ? `, ${news} new` : ""}`}
				>
					<span aria-hidden className="relative shrink-0">
						<KidTile name={child.name} avatar={child.avatar} frame={child.frame} size={44} />
						{news > 0 && <span className="key-count z-10">{news}</span>}
					</span>
					<span className="min-w-0 leading-tight">
						<span className="block truncate font-display text-2xl font-semibold">{child.name}</span>
						<span className="block truncate text-sm font-medium text-page-muted tabular-nums">Level {level.level}</span>
					</span>
					<ChevronRight className="size-5 shrink-0 text-page-muted" aria-hidden />
				</Link>
				<span className="play-logo">
					<Brand width={210} />
				</span>
				<div className="play-actions">
					{timeCosts && (
						<button type="button" className="key whitespace-nowrap tabular-nums" onClick={() => time.current?.showModal()}>
							<Clock className="size-5" aria-hidden />
							<span>
								{minutesLeft} min<span className="sr-only"> of play time left. Get more time</span>
							</span>
						</button>
					)}
					{play && !play.settings.free && (
						<p className="play-wallet flex items-center gap-2 font-display text-2xl font-semibold tabular-nums">
							<Ticket className="size-6 text-[var(--tone-ticket)]" aria-hidden />
							{play.wallet.tickets}
							<span className="sr-only"> {play.wallet.tickets === 1 ? "ticket" : "tickets"}</span>
						</p>
					)}
					{play && (
						<button
							type="button"
							className="key quest-key relative"
							onClick={() => quests.current?.showModal()}
							aria-label={ready ? `Quests, ${ready} to collect` : undefined}
						>
							<Target className="size-5" aria-hidden />
							<span>Quests</span>
							{ready > 0 && (
								<span className="key-count" aria-hidden>
									{ready}
								</span>
							)}
						</button>
					)}
				</div>
			</header>

			{/* With games shut, what opens them comes first, and Learn before the wall. */}
			{locked && play && (
				<div ref={shutLine} className="scroll-mt-6">
					<ClosedLine
						play={play}
						onTime={() => time.current?.showModal()}
						go={
							<button type="button" className="key" data-variant="go" onClick={() => practice.go()}>
								Go to {practice.name}
							</button>
						}
					/>
				</div>
			)}
			{locked && learnRow}
			<GameWall
				tiles={wall}
				look={look}
				characterName={roxyName}
				onShut={() => shutLine.current?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" })}
			/>
			{!locked && learnRow}

			<footer className="flex items-center justify-between gap-4 pt-2">
				{/* The way to the parent area is on the kid picker; a family with one kid has no picker, so it's here. */}
				{kids?.length === 1 ? (
					<Link to="/parent" className="key">
						<Settings2 className="size-5" aria-hidden /> Parents
					</Link>
				) : (
					<Link to="/profiles" className="key" aria-label={`Who’s playing? Now ${child.name}`}>
						<Users className="size-5" aria-hidden /> Who’s playing?
					</Link>
				)}
				<span className="play-footer-logo">
					<Brand width={136} />
				</span>
			</footer>

			{progress && progress.badges.length > 0 && (
				<Sheet
					sheetRef={badges}
					title={
						<>
							Your badges{" "}
							<span className="text-base font-normal text-page-muted tabular-nums">
								· {earned} of {progress.badges.length}
							</span>
						</>
					}
				>
					{/* Their record of practice: every star ever earned (games never take from it) and the days in a row. */}
					{stars > 0 ? (
						<div className="mb-6 flex flex-wrap gap-2.5">
							<span className="foil inline-flex items-center gap-2 px-4 py-2">
								<Star className="size-5 fill-current" aria-hidden />
								<span className="font-display text-xl font-semibold tabular-nums">{stars}</span>
								<span className="text-sm font-medium">{stars === 1 ? "star" : "stars"}</span>
							</span>
							{streak > 0 && (
								<span className="foil inline-flex items-center gap-2 px-4 py-2">
									<Flame className="size-5" aria-hidden />
									<span className="font-display text-xl font-semibold tabular-nums">{streak}</span>
									<span className="text-sm font-medium">{streak === 1 ? "day" : "days in a row"}</span>
								</span>
							)}
						</div>
					) : (
						<p className="mb-6 text-page-muted">Your first round starts your stars and your streak.</p>
					)}
					<BadgeSheet badges={progress.badges} />
				</Sheet>
			)}
			{play && (
				<Sheet sheetRef={quests} title="Today’s quests">
					{locked && (
						<p className="mb-5 text-page-muted">
							{play.shut ? "Games open after practice, then these are waiting." : "Out of play time. These are waiting for next time."}
						</p>
					)}
					<QuestBoard
						childId={child.id}
						status={play}
						heading={false}
						onGo={locked ? undefined : goQuest}
						art={(q) => (
							<>
								<TileArt id={questGame(q)} look={look} sizes="5rem" />
								<TileLogo id={questGame(q)} name={roxyName} />
							</>
						)}
					/>
				</Sheet>
			)}
			{timeCosts && play && (
				<Sheet sheetRef={time} title="More play time">
					<MoreTime
						childId={child.id}
						status={play}
						practice={practice.name}
						onPractice={() => {
							time.current?.close();
							practice.go();
						}}
					>
						<TileArt id={wall[0]?.id ?? "woods"} look={look} sizes="36rem" />
					</MoreTime>
				</Sheet>
			)}
		</main>
	);
}
