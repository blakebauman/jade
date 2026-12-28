import { BADGES, goalProgress } from "@jade/core";
import { Lock, X } from "lucide-react";
import { useId } from "react";
import { BadgeIcon, badgeFace } from "#/components/BadgeIcon.tsx";
import { MoreTime } from "#/components/play/PlayBits.tsx";
import type { Progress } from "#/lib/api.ts";
import type { PlayStatus } from "#/lib/play.ts";

/** How to earn a badge, in the kid's words, under its empty slot. */
const hint = (id: string) => BADGES.find((d) => d.id === id)?.hint;
/** Small, fixed tilts, so earned badges look pressed on by hand but never shift between visits. */
const TILT = [-5, 4, -3, 6, -4, 3, -6, 4];

/** The badge sheet: every badge has its place, earned ones stuck down, the rest a dim disc saying how to earn it. */
export function BadgeSheet({ badges, wide }: { badges: Progress["badges"] /** On a page, not in a sheet. */; wide?: boolean }) {
	return (
		<ul className={`grid grid-cols-3 gap-x-3 gap-y-5 ${wide ? "sm:grid-cols-4 xl:grid-cols-6" : ""}`}>
			{badges.map((b, i) => (
				<li key={b.id} className="flex flex-col items-center gap-2 text-center">
					{b.earned ? (
						<span
							className={`sticker grid size-16 animate-sticker-place place-items-center !rounded-2xl md:size-[4.5rem] ${badgeFace(b.icon) === "foil" ? "foil" : ""}`}
							data-place={badgeFace(b.icon) === "foil" ? undefined : badgeFace(b.icon)}
							style={{ "--tilt": `${TILT[i % TILT.length]}deg`, animationDelay: `${i * 60}ms` } as React.CSSProperties}
						>
							<BadgeIcon icon={b.icon} className="size-8" />
						</span>
					) : (
						<span className="grid size-16 place-items-center rounded-2xl bg-page-deep text-page-muted md:size-[4.5rem]">
							<BadgeIcon icon={b.icon} className="size-6" />
						</span>
					)}
					<span className={b.earned ? "text-sm font-semibold leading-tight" : "text-sm font-medium leading-tight text-page-muted"}>
						{b.label}
						{!b.earned && <span className="sr-only"> (not yet)</span>}
					</span>
					{!b.earned && hint(b.id) && <span className="text-xs leading-snug text-balance text-page-muted">{hint(b.id)}</span>}
				</li>
			))}
		</ul>
	);
}

/** One sheet over the home, for badges, quests or more time; Esc, Close or a tap outside closes it. */
export function Sheet({
	sheetRef,
	title,
	children,
}: {
	sheetRef: React.RefObject<HTMLDialogElement | null>;
	title: React.ReactNode;
	children: React.ReactNode;
}) {
	const id = useId();
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: only a tap on the backdrop; the keyboard closes it with Esc or Close.
		<dialog
			ref={sheetRef}
			aria-labelledby={id}
			className="m-auto max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto rounded-[1.75rem] bg-page-raised p-6 text-page-ink shadow-[0_1.5rem_3rem_-1rem_var(--tone-drop-deep)] backdrop:bg-black/55 max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:pb-safe-6 md:p-8"
			onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
		>
			<div className="mb-6 flex items-center justify-between gap-4">
				<h2 id={id} className="text-2xl font-semibold">
					{title}
				</h2>
				<button type="button" className="key size-12 !px-0" aria-label="Close" onClick={() => sheetRef.current?.close()}>
					<X className="size-5" aria-hidden />
				</button>
			</div>
			{children}
		</dialog>
	);
}

/**
 * Over the page while games are shut: one line for what opens them (a strip for a star goal) and one key to where
 * practice waits; out of time, the minutes stars can buy.
 */
export function ClosedLine({ play, childId, go }: { play: PlayStatus; childId: string; go?: React.ReactNode }) {
	const p = goalProgress(play.settings.goal, play.today);
	const left = Math.max(1, p.need - p.have);
	// The goal in words is the line; a star goal's strip comes after it, as how far today has come.
	return (
		<div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
			<p id="games-shut" className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
				<span className="flex items-center gap-2.5 text-lg font-medium text-balance max-sm:text-base short:text-base">
					<Lock className="size-5 shrink-0 text-page-muted" aria-hidden />
					{!play.shut
						? "Out of play time for today"
						: p.unit === "star"
							? `Earn ${left} more ${left === 1 ? "star" : "stars"} to open the games`
							: "Finish a round to open the games"}
				</span>
				{play.shut && p.unit === "star" && (
					<span className="flex items-center gap-2.5 text-sm font-semibold text-page-muted tabular-nums">
						<span className="block h-2 w-28 overflow-hidden rounded-full bg-page-line max-sm:w-16 short:w-16" aria-hidden>
							<span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (p.have / p.need) * 100)}%` }} />
						</span>
						{p.have} of {p.need}
						<span className="short:hidden"> today</span>
					</span>
				)}
			</p>
			{play.shut ? go : <MoreTime childId={childId} status={play} />}
		</div>
	);
}
