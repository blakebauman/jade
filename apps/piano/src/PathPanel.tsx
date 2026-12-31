import { BookmarkCheck, Check, ChevronRight, ScanLine } from "lucide-react";
import { type Bookmark, sizeOf } from "./bookmarks.ts";
import { lessons, pitch } from "./lessons.ts";
import { goals, levels, type Profile, plan, remaining, stages, week } from "./path.ts";
import { SongArt } from "./SongArt.tsx";
import { songs } from "./songbook.ts";
import { songPick } from "./songPlan.ts";

export function PathPanel({
	bookmarks,
	scores,
	takes,
	playSong,
	resume,
	profile,
	change,
	start,
	check,
}: {
	bookmarks: Bookmark[];
	scores: number[][];
	takes: number[];
	playSong: (id: number, section: number) => void;
	resume: (saved: Bookmark) => void;
	profile: Profile;
	change: (patch: Partial<Profile>) => void;
	check: () => void;
	start: (id: number, stage: number) => void;
}) {
	const pick = songPick(profile, scores, takes, bookmarks);
	const song = songs[pick.id]!;
	const section = song.sections[pick.section];
	const latest = bookmarks.find((b) => b.index < lessons.length);
	const task = section?.name ?? (pick.saved?.style === "Practice" ? "Practice loop" : "Whole song");
	const { rows, next, weak, study } = plan(profile);
	const goal = profile.minutes * 60;
	const days = week(profile);
	const elapsed = days[6]!.seconds;
	const active = days.filter((d) => d.seconds > 0).length;
	return (
		<>
			<div className="pd-day">
				<div>
					<strong>Today</strong>
					<span>{remaining(goal - elapsed)}</span>
				</div>
				<progress aria-label="Daily practice" value={elapsed} max={goal} />
			</div>
			<details className="pd-week">
				<summary>
					Last 7 days · {active} {active === 1 ? "day" : "days"} played
				</summary>
				<ol>
					{days.map(({ day, date, seconds, minutes }, i) => {
						const label = i === 6 ? "Today" : date.toLocaleDateString("en", { weekday: "short" });
						const n = Math.floor(seconds);
						const time = seconds > 0 && n === 0 ? "<1s" : n ? Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0") : "–";
						return (
							<li
								key={day}
								title={
									minutes ? date.toLocaleDateString("en", { month: "short", day: "numeric" }) + " · " + minutes + " min goal" : undefined
								}
								aria-current={i === 6 ? "date" : undefined}
							>
								<span>{label}</span>
								<div>
									<i style={{ height: minutes ? (seconds / (minutes * 60)) * 100 + "%" : 0 }} />
								</div>
								<b>{time}</b>
								{minutes > 0 && seconds >= minutes * 60 && <Check aria-label="Goal reached" />}
							</li>
						);
					})}
				</ol>
				<p>Each bar shows time toward that day’s goal. A check means you reached it.</p>
			</details>
			{latest && (
				<button type="button" className="pd-row pd-task pd-continue" data-saved="true" onClick={() => resume(latest)}>
					<BookmarkCheck />
					<span>
						Resume {latest.title}
						<small>
							{latest.part === "Both" ? latest.style : `${latest.part} hand`} · {latest.step} of {sizeOf(latest)} played
						</small>
					</span>
					<ChevronRight />
				</button>
			)}
			<button type="button" className="pd-song-pick" onClick={() => (pick.saved ? resume(pick.saved) : playSong(pick.id, pick.section))}>
				<SongArt index={pick.id} />
				<span>
					<small>
						{pick.saved ? "Resume song" : "Song for you"} · {song.level}
					</small>
					<b>{song.title}</b>
					<span>
						{task}
						{section ? ` · Bars ${pick.section * 2 + 1}–${pick.section * 2 + 2}` : ""}
					</span>
				</span>
				<ChevronRight />
			</button>
			<p className="pd-pick-tip">{pick.reason}</p>
			<button type="button" className="pd-row pd-task" onClick={check}>
				<ScanLine />
				<span>
					Find my level<small>Try nine notes at your pace</small>
				</span>
				<ChevronRight />
			</button>
			<details open={!profile.configured}>
				<summary>Personalize my plan</summary>
				<p>
					{profile.configured
						? "Your plan changes as you play. Pick any step."
						: "Choose a starting point. Your first lesson helps tune the next one."}
				</p>
				<label>
					Experience
					<select value={profile.level} onChange={(e) => change({ level: Number(e.target.value) })}>
						{levels.map((v, i) => (
							<option key={v} value={i}>
								{v}
							</option>
						))}
					</select>
				</label>
				<label>
					Goal
					<select value={profile.goal} onChange={(e) => change({ goal: Number(e.target.value) })}>
						{goals.map((v, i) => (
							<option key={v} value={i}>
								{v}
							</option>
						))}
					</select>
				</label>
				<label>
					Daily time
					<select value={profile.minutes} onChange={(e) => change({ minutes: Number(e.target.value) })}>
						{[5, 10, 15, 20].map((n) => (
							<option key={n} value={n}>
								{n} minutes
							</option>
						))}
					</select>
				</label>
				<label>
					Favorite
					<select value={profile.favorite} onChange={(e) => change({ favorite: Number(e.target.value) })}>
						{lessons.map(({ title }, i) => (
							<option key={title} value={i}>
								{title}
							</option>
						))}
					</select>
				</label>
			</details>
			<h4>{next < 0 ? "Daily goal reached" : "Today’s plan"}</h4>
			<p>
				{weak >= 0 ? `Review ${pitch(weak)}. ` : ""}
				{profile.recent[study]! >= 0 && profile.recent[study]! < 80
					? "Try a slower pass before moving on."
					: `Focus on ${lessons[study]!.title}.`}
			</p>
			{rows.map(({ id, budget, seconds }, i) => (
				<button type="button" className={`pd-row pd-task ${i === next ? "pd-primary" : ""}`} key={stages[i]} onClick={() => start(id, i)}>
					<span>
						{stages[i]}
						<small>{i === 1 && weak >= 0 ? `Focus on ${pitch(weak)}` : lessons[id]!.title}</small>
					</span>
					<span>
						{remaining(budget - seconds)} {seconds >= budget ? <Check /> : <ChevronRight />}
					</span>
				</button>
			))}
			<p>Finish a lesson or review drill to count its time. Songs and sections count toward Favorite.</p>
		</>
	);
}
