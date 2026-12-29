import { FRAMES, type FrameId, type Level, type Reward, rewardsBetween, TITLES, type TitleId } from "@jade/core";
import { KidTile } from "@jade/ui/components/kid-tile";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { api, type Child } from "#/lib/api.ts";
import { childrenQuery } from "#/lib/queries.ts";
import type { Finished } from "#/lib/records.ts";

/** The level and how far it is to the next one. */
export function LevelBar({ level }: { level: Level }) {
	return (
		<div>
			<p className="flex items-baseline justify-between gap-3">
				<span className="font-display text-xl font-semibold tabular-nums">Level {level.level}</span>
				<span className="text-sm text-page-muted tabular-nums">
					{(level.need - level.into).toLocaleString()} to level {level.level + 1}
				</span>
			</p>
			<Bar level={level} />
		</div>
	);
}

function Bar({ level }: { level: Level }) {
	return (
		<span className="level-bar" aria-hidden>
			<span style={{ width: `${(level.into / level.need) * 100}%` }} />
		</span>
	);
}

/** On a game's results: the level filling from where it was, and what a new one opened. */
export function LevelGain({ gain }: { gain: Finished["level"] }) {
	const [shown, setShown] = useState(gain?.was);
	useEffect(() => {
		if (!gain) return;
		setShown(gain.was);
		// Drawn once where it was, so there's somewhere to fill from.
		const t = setTimeout(() => setShown(gain.now), 350);
		return () => clearTimeout(t);
	}, [gain]);
	if (!gain || !shown || gain.points === 0) return null;
	const up = gain.now.level > gain.was.level;
	const got = rewardsBetween(gain.was.level, gain.now.level);
	return (
		<div className="mt-3 text-left">
			<p className="flex items-baseline justify-between gap-3 text-sm">
				<span className="font-semibold tabular-nums">Level {gain.now.level}</span>
				<span className="text-page-muted tabular-nums">+{gain.points.toLocaleString()} points</span>
			</p>
			{/* A new level starts its own bar, rather than running the old one backwards. */}
			<Bar key={shown.level} level={shown} />
			{up && (
				<p className="mt-2 flex items-center justify-center gap-1.5 text-sm font-semibold">
					<ArrowUp className="size-4 shrink-0" aria-hidden />
					<span>
						Level up!
						{got.length > 0 && ` You can wear ${got.map(named).join(" and ")}.`}
					</span>
				</p>
			)}
		</div>
	);
}

const named = (r: Reward) => (r.kind === "frame" ? `the ${r.label} frame` : `the title ${r.label}`);

/** What the kid wears round their sticker and under their name. Shown at once, and put back if it can't be saved. */
function useWear(child: Child) {
	const qc = useQueryClient();
	return useMutation({
		// Told at once that there's no connection, rather than waiting for one.
		networkMode: "always",
		mutationFn: (wear: { frame?: FrameId | null; title?: TitleId | null }) =>
			api<Child>(`/api/children/${child.id}`, { method: "PATCH", json: wear }),
		onMutate: async (wear) => {
			await qc.cancelQueries({ queryKey: childrenQuery.queryKey });
			const was = qc.getQueryData(childrenQuery.queryKey);
			qc.setQueryData(childrenQuery.queryKey, (kids) => kids?.map((k) => (k.id === child.id ? { ...k, ...wear } : k)));
			return { was };
		},
		onError: (_e, _wear, saved) => qc.setQueryData(childrenQuery.queryKey, saved?.was),
	});
}

/** Every frame and title: the ones the kid's level has opened to pick from, and the level that opens each of the rest. */
export function WearPicker({ child, level, fresh }: { child: Child; level: number; fresh: ReadonlySet<string> }) {
	const wear = useWear(child);
	return (
		<div className="grid gap-7">
			{wear.isError && (
				<p role="alert" className="font-medium">
					That couldn’t be saved. Check your connection and try again.
				</p>
			)}
			<section aria-labelledby="frames">
				<h3 id="frames" className="mb-3 font-display text-lg font-semibold">
					Frames
				</h3>
				<ul className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-2">
					{[{ id: null, label: "No frame", level: 1 }, ...FRAMES].map((f) => (
						<li key={f.id}>
							<button
								type="button"
								className="wear"
								disabled={f.level > level}
								aria-pressed={(child.frame ?? null) === f.id}
								onClick={() => wear.mutate({ frame: f.id })}
							>
								<span aria-hidden className="grid h-20 place-items-center">
									<KidTile name={child.name} avatar={child.avatar} frame={f.id} size={56} />
								</span>
								<span className="font-medium">{f.label}</span>
								<Opens at={f.level} level={level} fresh={fresh.has(`frame:${f.id}`)} />
							</button>
						</li>
					))}
				</ul>
			</section>
			<section aria-labelledby="titles">
				<h3 id="titles" className="mb-3 font-display text-lg font-semibold">
					Titles
				</h3>
				<ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
					{[{ id: null, label: "No title", level: 1 }, ...TITLES].map((t) => (
						<li key={t.id}>
							<button
								type="button"
								className="wear"
								disabled={t.level > level}
								aria-pressed={(child.title ?? null) === t.id}
								onClick={() => wear.mutate({ title: t.id })}
							>
								<span className="font-display text-lg font-semibold">{t.label}</span>
								<Opens at={t.level} level={level} fresh={fresh.has(`title:${t.id}`)} />
							</button>
						</li>
					))}
				</ul>
			</section>
		</div>
	);
}

function Opens({ at, level, fresh }: { at: number; level: number; fresh: boolean }) {
	if (at > level)
		return (
			<span className="inline-flex items-center gap-1 text-xs text-page-muted">
				<Lock className="size-3.5" aria-hidden /> Level {at}
			</span>
		);
	return fresh ? <span className="foil px-2 py-0.5 text-xs font-semibold">New</span> : null;
}

export const titleOf = (id?: string | null) => TITLES.find((t) => t.id === id)?.label;
