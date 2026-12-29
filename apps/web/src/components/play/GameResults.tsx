import { questDone } from "@jade/core";
import { characterName, withName } from "@jade/core/roxy";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, LayoutGrid, RotateCcw, Trophy } from "lucide-react";
import { type ReactNode, useState } from "react";
import { TileLogo } from "#/components/home/GameLogo.tsx";
import { TileArt } from "#/components/home/TileArt.tsx";
import { boxesOf, raise } from "#/lib/curtain.ts";
import { GAMES, gameName, nextUp } from "#/lib/games.ts";
import { useQuests } from "#/lib/quests.ts";
import type { Finished } from "#/lib/records.ts";
import { roxyQuery, shownLook } from "#/lib/roxy.ts";
import { type GameId, markPlayed } from "#/lib/wall.ts";
import { LevelGain } from "./Level.tsx";
import { Tickets } from "./PlayBits.tsx";
import { QuestsDone } from "./QuestsDone.tsx";
import { TrophyIcon } from "./Trophies.tsx";

/** How a go ended, the same in every game with rounds: the score and best, what it paid, and another game to try. */
export function GameResults({
	childId,
	game,
	headline,
	score,
	unit,
	best,
	newBest,
	earned,
	finished,
	children,
	more,
}: {
	childId: string;
	game: GameId;
	headline: string;
	score: number;
	/** What the score counts, after it ("gobbled"). */
	unit?: string;
	best: number;
	newBest: boolean;
	/** Tickets this go paid. */
	earned: number;
	/** Daily quests and trophies this go finished. */
	finished: Finished;
	/** What happened, in a line or two. */
	children: ReactNode;
	/** Anything only this game shows, such as a leaderboard. */
	more?: ReactNode;
}) {
	return (
		<section aria-label="Results" className="game-results glass">
			<div className="result-score">
				<h2 className="font-display text-2xl font-semibold text-balance">{headline}</h2>
				<p className="result-total">
					{score.toLocaleString()}
					{unit ? <span className="text-xl"> {unit}</span> : <span className="sr-only"> points</span>}
				</p>
				<p className={`inline-flex items-center gap-1.5 text-sm font-medium ${newBest ? "foil px-3 py-1" : ""}`}>
					<Trophy className="size-4" aria-hidden />
					{newBest ? (
						"A new best!"
					) : (
						<span>
							Your best: <span className="tabular-nums">{best.toLocaleString()}</span>
						</span>
					)}
				</p>
				<div className="mt-2 text-sm empty:hidden">{children}</div>
				{more}
			</div>
			<div className="result-rewards">
				{earned > 0 && (
					<p className="result-tickets">
						<Tickets count={earned} /> <span aria-hidden>{earned === 1 ? "ticket earned" : "tickets earned"}</span>
					</p>
				)}
				{finished.trophies.map((t) => (
					<p key={t.id} className="mx-auto flex w-fit items-center gap-2 foil px-3 py-1.5 text-sm font-semibold">
						<TrophyIcon id={t.id} className="size-4 shrink-0" /> New trophy: {t.label}
					</p>
				))}
				<LevelGain gain={finished.level} />
				<QuestsDone quests={finished.quests} />
				<NextGame childId={childId} from={game} />
			</div>
		</section>
	);
}

/** Another game, with its picture, and the quest waiting there if there is one. */
function NextGame({ childId, from }: { childId: string; from: GameId }) {
	const { quests, state } = useQuests(childId);
	const { data: roxy } = useQuery(roxyQuery(childId));
	const look = roxy && shownLook(childId, roxy);
	const name = characterName(look);
	// Picked as the results open, so it never changes under a finger.
	const [next] = useState(() =>
		nextUp(
			childId,
			from,
			quests.filter((q) => !questDone(q, state)),
		),
	);
	return (
		<Link
			to={GAMES[next.id].to}
			params={{ childId }}
			className="next-game"
			onClick={(e) => {
				if (e.metaKey || e.ctrlKey || e.shiftKey) return;
				markPlayed(childId, next.id);
				raise(next.id, boxesOf(e.currentTarget.firstElementChild!));
			}}
		>
			<span className="next-art" aria-hidden>
				<TileArt id={next.id} look={look} sizes="4.5rem" />
				<TileLogo id={next.id} name={name} />
			</span>
			<span className="min-w-0 flex-1 text-left">
				<span className="block font-semibold">Try {gameName(next.id, name)}</span>
				{next.quest && <span className="block text-sm text-page-muted">Quest: {withName(next.quest.label, name)}</span>}
			</span>
			<ArrowRight className="size-5 shrink-0" aria-hidden />
		</Link>
	);
}

/** Under the results: another go, or back to the games. */
export function ResultsActions({ childId, onAgain }: { childId: string; onAgain: () => void }) {
	return (
		<>
			<button type="button" className="key result-replay" data-variant="go" onClick={onAgain}>
				<RotateCcw className="size-5" aria-hidden /> Play again
			</button>
			<Link to="/play/$childId/games" params={{ childId }} className="key" data-variant="felt">
				<LayoutGrid className="size-5" aria-hidden /> All games
			</Link>
		</>
	);
}
