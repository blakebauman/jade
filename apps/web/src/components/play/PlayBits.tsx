import { GOAL_LABEL, goalLeft, goalProgress, minutesLeft, TIME_BLOCK } from "@jade/core";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Clock, Gamepad2, Star, Ticket } from "lucide-react";
import { useId, useState } from "react";
import { ApiError } from "#/lib/api.ts";
import { dayKey, useOnline } from "#/lib/hooks.ts";
import { type PlayStatus, playApi, playQuery, starsInPlay } from "#/lib/play.ts";
import { speaker } from "#/lib/speaker.ts";

/** The games' money: a berry ticket stub with the count after its perforation. */
export function Tickets({ count, className = "", tall }: { count: number; className?: string; tall?: boolean }) {
	return (
		// Tall: as tall as the round glass keys beside it in a game's corner.
		<span className={`ticket ${className}`} style={tall ? { minHeight: "3rem", paddingInline: "1rem" } : undefined}>
			<Ticket className="size-5" aria-hidden />
			<span className="font-display text-xl font-semibold tabular-nums">
				{count}
				<span className="sr-only"> {count === 1 ? "ticket" : "tickets"}</span>
			</span>
		</span>
	);
}

/** Stars that can be spent in games, on foil like every star. Shown only while a parent lets stars into games. */
export function SpendableStars({ count }: { count: number }) {
	return (
		<span className="foil px-3.5 py-1.5">
			<Star className="size-5 fill-current" aria-hidden />
			<span className="font-display text-xl font-semibold tabular-nums">{count}</span>
			{/* Said on the chip, not only in a tooltip: the header's foil star is every star ever earned. */}
			<span className="text-sm font-medium">to spend</span>
		</span>
	);
}

/**
 * What a kid has to spend in Play. Free games have nothing to count, so they say so instead. The hub passes
 * `stars={false}`: its header already counts every star ever earned, and a second, smaller star count beside it would
 * look like stars had gone missing.
 */
export function PlayWallet({ status, stars = true }: { status: PlayStatus; stars?: boolean }) {
	const { settings, wallet, time } = status;
	if (settings.free) return <p className="text-sm font-medium text-page-muted">Everything in games is free to use</p>;
	return (
		<div className="flex flex-wrap items-center gap-2.5">
			{/* An empty stub says nothing to a kid who's never had one; say how they come instead. */}
			{wallet.tickets > 0 ? (
				<Tickets count={wallet.tickets} />
			) : (
				<span className="text-sm font-medium text-page-muted">Find things in town or play a game to earn tickets</span>
			)}
			{stars && starsInPlay(settings) && <SpendableStars count={wallet.stars} />}
			{settings.timeCosts && (
				<span className="inline-flex items-center gap-1.5 px-1 text-sm font-medium text-page-muted tabular-nums">
					<Clock className="size-4" aria-hidden /> {minutesLeft(time.secondsLeft)} min of play time
				</span>
			)}
		</div>
	);
}

/** Remembers that today's Play page has been seen open, so the sticker is placed only the first time it opens. */
export function usePlacedToday(childId: string, status: PlayStatus | undefined) {
	const key = `jade.play.opened.${childId}`;
	const [place] = useState(() => {
		if (!status?.settings.practiceFirst || !status.open) return false;
		try {
			if (localStorage.getItem(key) === dayKey()) return false;
			localStorage.setItem(key, dayKey());
			return true;
		} catch {
			return false;
		}
	});
	return place;
}

/** Buy one block of play time with stars, and say plainly if it didn't work. */
function useBuyTime(childId: string) {
	const qc = useQueryClient();
	const [busy, setBusy] = useState(false);
	const [problem, setProblem] = useState<string | null>(null);
	async function buy() {
		setBusy(true);
		setProblem(null);
		try {
			qc.setQueryData(playQuery(childId).queryKey, await playApi.buyTime(childId));
		} catch (err) {
			setProblem(
				err instanceof ApiError && err.status === 409
					? "Not quite enough stars for that yet."
					: "Couldn’t get more time. Check the connection and try again.",
			);
		} finally {
			setBusy(false);
		}
	}
	return { buy, busy, problem };
}

/** The shelf's time sheet. Only the spendable balance counts towards the next block. */
export function MoreTime({
	childId,
	status,
	children,
	practice,
	onPractice,
}: {
	childId: string;
	status: PlayStatus;
	children: React.ReactNode;
	practice: string;
	onPractice: () => void;
}) {
	const online = useOnline();
	const { buy, busy, problem } = useBuyTime(childId);
	const minutes = minutesLeft(status.time.secondsLeft);
	const stars = status.wallet.stars;
	const missing = TIME_BLOCK.stars - stars;
	return (
		<div className="grid gap-5 short:gap-3">
			<div className="relative isolate overflow-hidden rounded-2xl bg-black px-5 py-6 text-white short:py-3">
				{children}
				<div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/70 to-transparent" />
				<p className="relative flex items-center gap-2 font-display text-xl font-semibold tabular-nums" role="status">
					<Clock className="size-6" aria-hidden />
					<span className="text-4xl">{minutes}</span> min left
				</p>
			</div>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="font-semibold tabular-nums">
					{stars} {stars === 1 ? "star" : "stars"} to spend
				</p>
				<span className="flex gap-1" aria-hidden>
					{Array.from({ length: TIME_BLOCK.stars }, (_, i) => (
						<Star key={i} className={i < stars ? "size-6 fill-current text-brand" : "size-6 text-page-muted"} />
					))}
				</span>
			</div>
			{missing > 0 ? (
				<>
					<p className="text-pretty">
						Earn {missing} more {missing === 1 ? "star" : "stars"} in Spelling, Math or Code to get {TIME_BLOCK.minutes} more minutes.
					</p>
					<button type="button" className="key" data-variant="go" onClick={onPractice}>
						Go to {practice}
					</button>
				</>
			) : (
				<button type="button" className="key" data-variant="go" disabled={busy || !online} onClick={() => void buy()}>
					{busy ? "Adding time…" : `Spend ${TIME_BLOCK.stars} stars for ${TIME_BLOCK.minutes} minutes`}
				</button>
			)}
			{(problem || !online) && (
				<p role="status" className="text-sm text-page-muted">
					{problem ?? "Adding time needs the internet."}
				</p>
			)}
		</div>
	);
}

/**
 * Play while it's shut: the games are a printed slot on the page, saying what opens them. Practice first shows how far
 * today's practice has come; out of time offers more minutes for stars, or says how to earn them.
 */
export function PlayClosed({
	childId,
	status,
	size = "large",
	level = "h3",
	next,
}: {
	childId: string;
	status: PlayStatus;
	size?: "large" | "small";
	/** Where to go from here while practice comes first; the hub passes one key to its own waiting subject. */
	next?: React.ReactNode;
	/** h2 directly under a page's h1 (the Play home); h3 under the hub's "Play". */
	level?: "h2" | "h3";
}) {
	const id = useId();
	const H = level;
	const online = useOnline();
	const { buy, busy, problem } = useBuyTime(childId);
	const { settings, today, wallet } = status;
	const progress = goalProgress(settings.goal, today);

	return (
		<section className={`slot content-center gap-3 text-center ${size === "large" ? "min-h-48 p-6 md:p-8" : "p-5"}`} aria-labelledby={id}>
			<Gamepad2 className="size-10 opacity-80" aria-hidden />
			{status.shut ? (
				<>
					<H id={id} className="font-display text-2xl font-semibold text-page-ink">
						Play opens after practice
					</H>
					{/* One line for what's left: a star goal says it as a filling strip, a round goal in words. */}
					{progress.unit === "star" ? (
						<div className="flex flex-col items-center gap-2">
							<span className="block h-2.5 w-44 overflow-hidden rounded-full bg-page-line" aria-hidden>
								<span
									className="block h-full rounded-full bg-page-ink"
									style={{ width: `${Math.min(100, (progress.have / progress.need) * 100)}%` }}
								/>
							</span>
							<p className="font-display text-lg font-medium text-page-ink tabular-nums">
								{progress.have} of {progress.need} stars today
								<span className="sr-only"> for {GOAL_LABEL[settings.goal].toLowerCase()}</span>
							</p>
						</div>
					) : (
						<p className="text-page-muted">{goalLeft(settings.goal, today)}</p>
					)}
					{/* Somewhere to go from here, not just what's missing. */}
					<div className="flex flex-wrap justify-center gap-2.5 pt-1">
						{next ?? (
							<>
								<Link to="/play/$childId/spelling" params={{ childId }} onClick={() => speaker.unlock()} className="key">
									Spelling
								</Link>
								<Link to="/play/$childId/math" params={{ childId }} onClick={() => speaker.unlock()} className="key">
									Math
								</Link>
							</>
						)}
					</div>
				</>
			) : (
				<>
					<H id={id} className="font-display text-2xl font-semibold text-page-ink">
						Out of play time
					</H>
					{wallet.stars >= TIME_BLOCK.stars ? (
						<>
							<p className="text-balance text-page-muted">You have {wallet.stars} stars.</p>
							<button type="button" className="key" data-variant="go" disabled={busy || !online} onClick={() => void buy()}>
								<Clock className="size-5" aria-hidden /> {TIME_BLOCK.minutes} more minutes · {TIME_BLOCK.stars} stars
							</button>
							{!online && <p className="text-sm text-page-muted">Getting more time needs the internet.</p>}
						</>
					) : (
						<p className="text-page-muted">
							{TIME_BLOCK.minutes} more minutes cost {TIME_BLOCK.stars} stars. Earn {TIME_BLOCK.stars - wallet.stars} more in{" "}
							<Link to="/play/$childId/spelling" params={{ childId }} className="font-medium text-page-ink underline underline-offset-4">
								Spelling
							</Link>{" "}
							or{" "}
							<Link to="/play/$childId/math" params={{ childId }} className="font-medium text-page-ink underline underline-offset-4">
								Math
							</Link>
							.
						</p>
					)}
					{problem && (
						<p role="status" className="text-sm text-page-muted">
							{problem}
						</p>
					)}
				</>
			)}
		</section>
	);
}
