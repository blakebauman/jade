import { PACKS } from "@jade/core/packs";
import { KidTile } from "@jade/ui/components/kid-tile";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Archive, BookOpen, ChartNoAxesColumn, Check, ChevronDown, ChevronRight, Gamepad2, Plus, RotateCcw, UserPlus } from "lucide-react";
import { type ReactNode, useEffect, useId, useState } from "react";
import { Problem } from "#/components/Problem.tsx";
import { WordRack } from "#/components/WordRack.tsx";
import { api, type Child, failure, isParent, type ListSummary, newestFirst, type Pack, type WordList } from "#/lib/api.ts";
import { childrenQuery, listsQuery, packsQuery, progressQuery } from "#/lib/queries.ts";
import { warmList } from "#/lib/warm.ts";

export const Route = createFileRoute("/_authed/parent/")({
	// `saved`: the list the parent just saved, so it can be pointed out.
	validateSearch: (search: Record<string, unknown>): { saved?: string } =>
		typeof search.saved === "string" ? { saved: search.saved } : {},
	loader: ({ context }) =>
		Promise.all([
			context.queryClient.ensureQueryData(listsQuery),
			context.queryClient.ensureQueryData(packsQuery),
			context.queryClient.ensureQueryData(childrenQuery),
		]),
	component: FamilyOverview,
});

const gradeLabel = (g: number | null) => (g === null ? null : g === 0 ? "K" : `Grade ${g}`);

/** "Mira", "Mira and Leo", "Mira, Leo and Sam". */
const names = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** "today", "yesterday", "Tuesday" within the week, then "Sep 12". */
function when(at: string | number, now = new Date()) {
	const d = new Date(at);
	const days = Math.round((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86_400_000);
	if (days <= 0) return "today";
	if (days === 1) return "yesterday";
	if (days < 7) return d.toLocaleDateString(undefined, { weekday: "long" });
	return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** The players a list is for: only the ones it was given to. */
const kidsFor = (l: ListSummary, kids: Child[]) => kids.filter((k) => l.childIds.includes(k.id));

/** One kid's progress on a list: when they last played it and how much of it they've mastered. */
function kidProgress(l: ListSummary, kid: Child) {
	const p = l.perChild.find((x) => x.childId === kid.id);
	if (!p?.lastPlayedAt) return "not played yet";
	return `played ${when(p.lastPlayedAt)}${p.mastered > 0 ? ` · ${p.mastered} of ${l.wordCount} mastered` : ""}`;
}

/** Packs for the family's own grades first, then the nearest grades. */
function byKidGrades(packs: Pack[], grades: number[]) {
	if (grades.length === 0) return packs;
	const distance = (p: Pack) => Math.min(...grades.map((g) => Math.abs(g - p.grade)));
	return [...packs].sort((a, b) => distance(a) - distance(b) || a.grade - b.grade);
}

function FamilyOverview() {
	const search = Route.useSearch();
	const { data: lists } = useSuspenseQuery(listsQuery);
	const { data: packs } = useSuspenseQuery(packsQuery);
	const { data: players } = useSuspenseQuery(childrenQuery);
	// The page is about the kids; parents who play only show on the lists they were given.
	const kids = players.filter((p) => !isParent(p));
	const qc = useQueryClient();
	const navigate = useNavigate();
	const ids = { packs: useId(), past: useId() };

	// Point out the list just saved, once: the URL drops `saved` so a reload doesn't announce it again.
	const [saved] = useState(search.saved);
	useEffect(() => {
		if (search.saved) navigate({ to: "/parent", search: {}, replace: true });
	}, [search.saved, navigate]);
	/** What just happened, for the one status line that's always on the page (so screen readers hear each change). */
	const [status, setStatus] = useState<ReactNode>(null);

	const current = newestFirst(lists.filter((l) => !l.archived));
	const past = newestFirst(lists.filter((l) => l.archived));
	const [showPast, setShowPast] = useState(false);
	const [showPacks, setShowPacks] = useState(lists.length === 0);
	const justSaved = lists.find((l) => l.id === saved);
	// Older current lists for the same kids: the ones a new week's list usually replaces.
	const replaced = justSaved
		? current.filter((l) => l.id !== justSaved.id && kidsFor(l, players).some((k) => kidsFor(justSaved, players).includes(k)))
		: [];

	const archive = useMutation({
		mutationFn: async (v: { ids: string[]; archived: boolean }) => {
			for (const id of v.ids) await api(`/api/lists/${id}`, { method: "PATCH", json: { archived: v.archived } });
		},
		onSuccess: (_, v) => {
			const named = names(v.ids.map((id) => `“${lists.find((l) => l.id === id)?.name ?? "list"}”`));
			setStatus(
				v.archived
					? `${named} moved to past lists. Kids won’t see ${v.ids.length === 1 ? "it" : "them"} any more.`
					: `${named} is back in This week.`,
			);
			qc.invalidateQueries({ queryKey: ["lists"] });
		},
	});
	const addPack = useMutation({
		mutationFn: (id: string) => api<WordList>(`/api/lists/packs/${id}`, { method: "POST" }),
		onSuccess: (list) => {
			void warmList(list.words);
			qc.invalidateQueries({ queryKey: ["lists"] });
			navigate({ to: "/parent/lists/$listId", params: { listId: list.id } });
		},
	});

	const kidGrades = kids.flatMap((k) => (k.grade === null ? [] : [k.grade]));
	const savedLine =
		justSaved &&
		(kidsFor(justSaved, players).length > 0
			? `${justSaved.name} is saved. ${names(kidsFor(justSaved, players).map((k) => k.name))} can practice it now, under Spelling.`
			: `${justSaved.name} is saved. Add a child on the Players page to practice it.`);

	return (
		<div className="family-home">
			<section className="family-banner">
				<h1>Family overview</h1>
				<p>
					{kids.length === 0
						? "Add a child to set up their own games, spelling and math practice."
						: current.length === 0
							? "Start a spelling list with a photo, paste in words or choose a grade pack."
							: `${kids.length} ${kids.length === 1 ? "child" : "children"} · ${current.length} active spelling ${current.length === 1 ? "list" : "lists"}`}
				</p>
				<div className="flex flex-wrap gap-3">
					{!kids.length && (
						<Link to="/parent/kids">
							<UserPlus size={20} aria-hidden />
							Add a child
						</Link>
					)}
					<Link to="/parent/lists/$listId" params={{ listId: "new" }}>
						<Plus size={20} aria-hidden />
						New list
					</Link>
				</div>
			</section>
			<div className="family-columns">
				<section aria-labelledby="family-title">
					<h2 id="family-title">Your family</h2>
					{kids.length ? (
						<ul className="family-panel">
							{kids.map((kid) => (
								<ChildSummary key={kid.id} kid={kid} />
							))}
						</ul>
					) : (
						<div className="family-panel p-5">
							<h3 className="font-display text-xl font-medium">Your first child profile</h3>
							<p className="my-3 text-sm leading-relaxed text-page-muted">
								Each child gets a profile sticker, their own practice history and play limits. They won’t need an email or password.
							</p>
							<Link to="/parent/kids" className="family-link">
								Set up a profile <ChevronRight size={18} aria-hidden />
							</Link>
						</div>
					)}
				</section>
				<div className="min-w-0 space-y-5">
					<section className="space-y-4" aria-labelledby="this-week">
						<h2 id="this-week" className="scroll-mt-6">
							This week
						</h2>
						{/* Always mounted, so each change of text is announced. */}
						<div role="status" className="space-y-3 empty:mb-0">
							{savedLine && <p className="text-lg">{savedLine}</p>}
							{status && <p>{status}</p>}
						</div>
						{justSaved && replaced.length > 0 && !archive.isSuccess && (
							<div className="patch flex flex-wrap items-center justify-between gap-4 p-4">
								<p className="min-w-0 flex-1">
									Done with {names(replaced.map((l) => `“${l.name}”`))}? Past lists leave the kids’ Spelling screen; missed words still come
									back in Review.
								</p>
								<button
									type="button"
									className="key"
									data-variant="felt"
									disabled={archive.isPending}
									onClick={() => archive.mutate({ ids: replaced.map((l) => l.id), archived: true })}
								>
									<Archive className="size-4" aria-hidden /> Move {replaced.length === 1 ? "it" : "them"} to past lists
								</button>
							</div>
						)}
						{archive.isError && <Problem>{failure(archive.error, "move that list")}</Problem>}

						{current.length > 0 ? (
							<ul className="grid gap-4">
								{current.map((l) => (
									<li key={l.id} className={`family-panel flex flex-col ${l.id === saved ? "ring-2 ring-page-ink/70" : ""}`}>
										<Link
											to="/parent/lists/$listId"
											params={{ listId: l.id }}
											className="group flex flex-1 items-center gap-4 rounded-[1.25rem] p-5 hover:brightness-110"
											aria-label={`Edit ${l.name}, ${l.wordCount} words`}
										>
											<span className="min-w-0 flex-1 space-y-3">
												<span className="flex flex-wrap items-baseline justify-between gap-x-3">
													<span className="font-display text-xl font-medium break-words">{l.name}</span>
													<span className="text-sm text-page-muted tabular-nums">
														{l.wordCount} {l.wordCount === 1 ? "word" : "words"}
														{gradeLabel(l.grade) ? ` · ${gradeLabel(l.grade)}` : ""}
													</span>
												</span>
												<span className="flex flex-wrap gap-x-3 gap-y-2" aria-hidden>
													{l.preview.map((w) => (
														<WordRack key={w} word={w} max={20} min={12} />
													))}
													{l.wordCount > l.preview.length && <span className="self-end text-sm text-page-muted">…</span>}
												</span>
											</span>
											<ChevronRight className="size-5 shrink-0 text-page-muted group-hover:text-page-ink" aria-hidden />
										</Link>
										<div className="flex flex-wrap items-end justify-between gap-3 border-t border-page-line/50 px-5 py-3">
											{kidsFor(l, players).length > 0 ? (
												<ul className="min-w-0 space-y-1.5 text-sm" aria-label={`Who ${l.name} is for`}>
													{kidsFor(l, players).map((k) => (
														<li key={k.id} className="flex items-center gap-2">
															<KidTile name={k.name} avatar={k.avatar} frame={k.frame} size={40} />
															<span>
																<span className="font-medium">{k.name}</span> <span className="text-page-muted">{kidProgress(l, k)}</span>
															</span>
														</li>
													))}
												</ul>
											) : kids.length > 0 ? (
												<span className="text-sm text-page-muted">Not given to anyone yet: open it to choose who it’s for</span>
											) : (
												<span className="text-sm text-page-muted">For the first kid you add</span>
											)}
											<button
												type="button"
												className="key !min-h-11 text-sm"
												data-variant="felt"
												disabled={archive.isPending}
												onClick={() => archive.mutate({ ids: [l.id], archived: true })}
												aria-label={`Move ${l.name} to past lists`}
											>
												<Archive className="size-4" aria-hidden /> Done with it
											</button>
										</div>
									</li>
								))}
							</ul>
						) : (
							<div className="family-panel flex items-start gap-4 p-5">
								<BookOpen size={26} className="mt-1 shrink-0" aria-hidden />
								<div>
									<h3 className="font-display text-xl font-medium">No active spelling lists</h3>
									<p className="mt-2 text-sm leading-relaxed text-page-muted">
										Use a photo of the school sheet, paste words or choose a grade pack below.
										{past.length > 0 && " You can also bring back a past list."}
									</p>
									<Link to="/parent/lists/$listId" params={{ listId: "new" }} className="family-link mt-2">
										Create a spelling list <ChevronRight size={18} aria-hidden />
									</Link>
								</div>
							</div>
						)}
					</section>

					{past.length > 0 && (
						<section className="space-y-4">
							<h2 className="text-2xl font-semibold">
								<button
									type="button"
									className="family-toggle"
									data-variant="felt"
									aria-expanded={showPast}
									aria-controls={ids.past}
									onClick={() => setShowPast((v) => !v)}
								>
									Past lists ({past.length}) <ChevronDown className={`size-5 ${showPast ? "rotate-180" : ""}`} aria-hidden />
								</button>
							</h2>
							{showPast && (
								<ul id={ids.past} className="divide-y divide-page-line/60">
									{past.map((l) => (
										<li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
											<Link to="/parent/lists/$listId" params={{ listId: l.id }} className="min-w-0 underline-offset-4 hover:underline">
												<span className="font-display text-lg font-medium">{l.name}</span>{" "}
												<span className="text-sm text-page-muted tabular-nums">{l.wordCount} words</span>
											</Link>
											<button
												type="button"
												className="key !min-h-11 text-sm"
												data-variant="felt"
												disabled={archive.isPending}
												onClick={() => archive.mutate({ ids: [l.id], archived: false })}
												aria-label={`Bring ${l.name} back to This week`}
											>
												<RotateCcw className="size-4" aria-hidden /> Use again
											</button>
										</li>
									))}
								</ul>
							)}
						</section>
					)}
				</div>
			</div>
			<section className="pack-library">
				<h2 className="text-2xl font-semibold">
					<button
						type="button"
						className="family-toggle"
						data-variant="felt"
						aria-expanded={showPacks}
						aria-controls={ids.packs}
						onClick={() => setShowPacks((v) => !v)}
					>
						Grade packs <ChevronDown className={`size-5 ${showPacks ? "rotate-180" : ""}`} aria-hidden />
					</button>
				</h2>
				{showPacks && (
					<div id={ids.packs} className="space-y-5">
						<p className="max-w-prose text-page-muted">
							Copy a pack, then edit it to suit your child. Grades K–3 use Dolch sight words. Grades 4–5 cover tricky spellings.
							{kidGrades.length > 0 && " Your kids’ grades come first."}
						</p>
						<ul className="family-panel divide-y divide-page-line">
							{byKidGrades(packs, kidGrades).map((p) => (
								<PackCard
									key={p.id}
									pack={p}
									existing={lists.find((l) => l.source === "pack" && l.name === p.name)}
									adding={addPack.isPending && addPack.variables === p.id}
									disabled={addPack.isPending}
									failed={addPack.isError && addPack.variables === p.id}
									onAdd={() => addPack.mutate(p.id)}
								/>
							))}
						</ul>
					</div>
				)}
			</section>
		</div>
	);
}

/** A grade pack with a word preview, every word on request, and a way to add it (once). */
function PackCard({
	pack: p,
	existing,
	adding,
	disabled,
	failed,
	onAdd,
}: {
	pack: Pack;
	existing?: ListSummary;
	adding: boolean;
	disabled: boolean;
	failed: boolean;
	onAdd: () => void;
}) {
	const id = useId();
	const [open, setOpen] = useState(false);
	const words = PACKS.find((x) => x.id === p.id)?.words ?? p.preview;
	return (
		<li className="pack-row">
			<div className="flex items-center gap-4">
				<span className="grade-book" aria-hidden>
					{p.grade || "K"}
				</span>
				<div>
					<h3 className="font-display text-lg font-medium">{p.name}</h3>
					<span className="text-sm text-page-muted tabular-nums">{p.wordCount} words</span>
				</div>
			</div>
			<div className="hidden flex-wrap gap-2 lg:flex" aria-hidden={open}>
				{p.preview.slice(0, 4).map((w) => (
					<WordRack key={w} word={w} max={22} min={12} />
				))}
			</div>
			{open && (
				<p id={id} className="order-last col-span-full max-w-[80ch] text-sm leading-relaxed text-page-muted">
					{words.join(", ")}
				</p>
			)}
			<div className="flex flex-wrap items-center gap-2">
				{existing ? (
					<Link to="/parent/lists/$listId" params={{ listId: existing.id }} className="key" data-variant="felt">
						<Check className="size-4" aria-hidden /> In your lists{existing.archived ? " (past)" : ""}
					</Link>
				) : (
					<button type="button" className="key" disabled={disabled} aria-label={`Add ${p.name} to my lists`} onClick={onAdd}>
						{adding ? "Adding…" : "Add to my lists"}
					</button>
				)}
				<button type="button" className="family-link px-2" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
					{open ? "Hide words" : `See all ${p.wordCount}`}
				</button>
			</div>
			{failed && <Problem>Couldn’t add that pack. Check the connection and try again.</Problem>}
		</li>
	);
}

function ChildSummary({ kid }: { kid: Child }) {
	const { data, isError } = useQuery(progressQuery(kid.id));
	return (
		<li className="child-summary">
			<div className="flex items-center gap-4">
				<KidTile name={kid.name} avatar={kid.avatar} frame={kid.frame} size={52} />
				<div className="min-w-0">
					<h3 className="break-words text-2xl font-semibold">{kid.name}</h3>
					<p className="text-sm text-page-muted">{gradeLabel(kid.grade) ?? "Grade not set"}</p>
				</div>
			</div>
			{data ? (
				<dl className="child-totals">
					<div>
						<dt>Words mastered</dt>
						<dd>{data.mastered}</dd>
					</div>
					<div>
						<dt>Facts mastered</dt>
						<dd>{data.math?.factsMastered ?? "—"}</dd>
					</div>
					<div>
						<dt>Stars earned</dt>
						<dd>{data.stats.totalStars}</dd>
					</div>
				</dl>
			) : (
				<p className="my-4 text-sm text-page-muted">{isError ? "Progress unavailable" : "Loading progress…"}</p>
			)}
			<div className="flex flex-wrap gap-x-5">
				<Link className="family-link" aria-label={`${kid.name}’s progress`} to="/parent/progress/$childId" params={{ childId: kid.id }}>
					<ChartNoAxesColumn size={18} aria-hidden />
					Progress
				</Link>
				<Link
					className="family-link"
					aria-label={`${kid.name}’s play settings`}
					to="/parent/kids"
					search={{ edit: kid.id }}
					hash={`play-${kid.id}`}
				>
					<Gamepad2 aria-hidden size={18} />
					Play settings
				</Link>
			</div>
		</li>
	);
}
