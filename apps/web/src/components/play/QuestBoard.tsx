import { type Quest, type QuestDay, questCollectable, questDone, questHave } from "@jade/core";
import { withName } from "@jade/core/roxy";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, ChevronRight, Clock, Ticket, Trophy } from "lucide-react";
import { useId, useState } from "react";
import { type PlayStatus, playQuery } from "#/lib/play.ts";
import { collectQuest, useQuests } from "#/lib/quests.ts";
import { useCharacterName } from "#/lib/roxy.ts";
import "./quests.css";
import { Tickets } from "./PlayBits.tsx";

/**
 * Today's three quests, in the home's Quests sheet, one row each with its game's tile art. One still to do says
 * how far along it is; a finished one is a sticker with its tickets to collect (or just "Done" while games are
 * Free). With `onGo`, a row still to do is a button that takes the kid to its game.
 */
/** `heading={false}` inside a sheet that already says "Today's quests". */
export function QuestBoard({
	childId,
	status,
	heading = true,
	onGo,
	art,
}: {
	childId: string;
	status: PlayStatus;
	heading?: boolean;
	onGo?: (quest: Quest) => void;
	/** The quest's game, as its tile on the home shows it. */
	art?: (quest: Quest) => React.ReactNode;
}) {
	const id = useId();
	const { quests, state, waiting } = useQuests(childId);
	const done = quests.filter((q) => questDone(q, state)).length;
	return (
		<section
			aria-labelledby={heading ? id : undefined}
			aria-label={heading ? undefined : "Today’s quests"}
			className={heading ? "mt-8" : ""}
		>
			{heading && (
				<h2 id={id} className="mb-4 font-display text-2xl font-semibold">
					Today’s quests
				</h2>
			)}
			<div className="quest-summary" data-complete={done === quests.length || undefined}>
				<div className="flex items-center justify-between gap-3">
					<span className="flex items-center gap-2 font-display text-lg font-semibold">
						<Trophy className="size-5" aria-hidden />
						{done} of {quests.length} done
					</span>
					{!status.settings.free && (
						<span className="flex items-center gap-2 text-sm font-semibold">
							<span className="max-sm:sr-only">Wallet</span>
							<Tickets key={status.wallet.tickets} count={status.wallet.tickets} />
						</span>
					)}
				</div>
				<div className="quest-steps flex gap-1.5" aria-hidden>
					{quests.map((q, i) => (
						<span key={q.id} data-filled={i < done || undefined} />
					))}
				</div>
			</div>
			<ul className="mt-3 grid gap-3">
				{quests.map((q) => (
					<QuestCard
						key={q.id}
						childId={childId}
						quest={q}
						state={state}
						free={status.settings.free}
						pending={waiting.includes(q.id)}
						onGo={onGo}
						art={art?.(q)}
					/>
				))}
			</ul>
		</section>
	);
}

function QuestCard({
	childId,
	quest,
	state,
	free,
	pending,
	onGo,
	art,
}: {
	childId: string;
	quest: Quest;
	state: QuestDay;
	free: boolean;
	pending: boolean;
	onGo?: (quest: Quest) => void;
	art?: React.ReactNode;
}) {
	const qc = useQueryClient();
	const [busy, setBusy] = useState(false);
	const have = questHave(quest, state);
	const collected = state.collected.includes(quest.id);
	// Quests are written about Roxy; they say whatever this kid calls their character.
	const label = withName(quest.label, useCharacterName(childId));

	const thumb = art && (
		<span className="relative size-16 shrink-0 overflow-hidden rounded-xl shadow-sm md:size-[4.5rem]" aria-hidden>
			{art}
		</span>
	);

	if (!questDone(quest, state)) {
		const body = (
			<>
				{thumb}
				<span className="grid min-w-0 flex-1 gap-1">
					<span className="font-display text-lg leading-snug font-semibold text-page-ink">{label}</span>
					<span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm font-medium text-page-muted tabular-nums">
						<span>
							{have} of {quest.need}
							<span className="sr-only"> (not yet)</span>
						</span>
						{!free && (
							<span className="inline-flex items-center gap-1.5">
								<Ticket className="size-4" aria-hidden /> {quest.tickets} tickets
							</span>
						)}
					</span>
					{quest.need > 1 && (
						<span className="quest-meter" aria-hidden>
							<span style={{ width: `${(100 * have) / quest.need}%` }} />
						</span>
					)}
				</span>
				{onGo && <ChevronRight className="size-6 shrink-0 text-page-muted" aria-hidden />}
			</>
		);
		const card = "flex w-full items-center gap-3 rounded-2xl bg-page-deep p-3 text-left";
		return onGo ? (
			<li className="flex">
				<button type="button" className={`quest-go ${card}`} onClick={() => onGo(quest)}>
					{body}
				</button>
			</li>
		) : (
			<li className={card}>{body}</li>
		);
	}

	async function collect() {
		setBusy(true);
		try {
			const s = await collectQuest(childId, quest);
			if (s) qc.setQueryData(playQuery(childId).queryKey, s);
		} finally {
			setBusy(false);
		}
	}

	const ready = !free && !pending && !collected && questCollectable(quest, state);
	return (
		<li className="quest-finish" data-ready={ready || undefined}>
			{thumb}
			<span className="quest-label font-display text-lg leading-snug font-semibold">{label}</span>
			{ready ? (
				<button type="button" className="key" data-variant="go" onClick={collect} disabled={busy}>
					Collect <Tickets count={quest.tickets} />
				</button>
			) : (
				<span role="status" className="quest-receipt">
					{pending && !collected ? (
						<>
							<Clock className="size-5 shrink-0" aria-hidden /> {busy ? "Collecting…" : "Waiting to sync"}
						</>
					) : (
						<>
							<BadgeCheck className="size-5 shrink-0" aria-hidden />
							{collected && !free ? `Done! ${quest.tickets} tickets collected` : "Done!"}
						</>
					)}
				</span>
			)}
		</li>
	);
}
