import { ArrowLeft, AudioLines, Check, ChevronRight, LockKeyhole, Music2, Play } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import type { Bookmark } from "./bookmarks.ts";
import { lessons } from "./lessons.ts";
import { SongArt } from "./SongArt.tsx";
import { collections, openSongs, songMastered, songs } from "./songbook.ts";
import "./songs.css";

export function SongShelf({
	scores,
	perform,
	recitals,
	bookmarks,
	play,
	resume,
	backing,
	toggle,
	initial,
}: {
	scores: number[][];
	perform: (id: number) => void;
	recitals: number[];
	bookmarks: Bookmark[];
	play: (id: number, section: number) => void;
	resume: (saved: Bookmark) => void;
	backing: boolean;
	toggle: () => void;
	initial: number;
}) {
	const [selected, select] = useState(initial);
	const [filter, setFilter] = useState("All");
	const open = openSongs(scores, recitals);
	const library = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		library.current?.closest("dialog")?.scrollTo(0, 0);
	}, [selected, filter]);
	const song = songs[selected];
	const record = scores[selected];
	const gate = collections.find((c) => c.finale === selected && !open.has(selected));
	const saved = bookmarks.find((b) => b.index === selected + lessons.length);
	if (!song || !record)
		return (
			<div ref={library} className="pd-library">
				<div className="pd-filters">
					{["All", ...collections.map((c) => c.level)].map((name) => (
						<button type="button" key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>
							{name}
						</button>
					))}
				</div>
				<p>
					{open.size} of {songs.length} songs open · {songs.filter((_, i) => songMastered(scores[i], recitals[i])).length} mastered
				</p>
				{collections
					.filter((c) => filter === "All" || filter === c.level)
					.flatMap((c) => [...c.ids, c.finale])
					.map((i) => {
						const item = songs[i]!;
						const best = scores[i]!;
						const count = best.slice(1).filter((n) => n >= 80).length;
						const pending = bookmarks.some((b) => b.index === i + lessons.length);
						const locked = !open.has(i);
						const high = Math.max(best[0]!, recitals[i]!);
						const finale = collections.some((c) => c.finale === i);
						return (
							<button className="pd-cover" data-locked={locked} key={item.title} type="button" onClick={() => select(i)}>
								<SongArt index={i} />
								<span>
									<small>
										{item.level}
										{finale ? " · Finale" : ""}
									</small>
									<b>{item.title}</b>
									<span>{locked ? "How to unlock" : pending ? "In progress" : high ? `${high}% best` : `${count} / 3 sections`}</span>
								</span>
								{locked ? <LockKeyhole /> : songMastered(best, recitals[i]) ? <Check /> : <ChevronRight />}
							</button>
						);
					})}
			</div>
		);
	return (
		<div ref={library} className="pd-library">
			<button type="button" className="pd-all" onClick={() => select(-1)}>
				<ArrowLeft />
				All songs
			</button>
			<div className="pd-sleeve">
				<SongArt index={selected} />
				<span>
					<small>{song.level}</small>
					<b>{song.title}</b>
				</span>
			</div>
			{gate ? (
				<>
					<h4>Unlock {song.title}</h4>
					<p>
						Get 80% or more on either {gate.level} song below. Play the whole song, perform it, or score 80% in each of its three sections.
					</p>
					{gate.ids.map((i) => (
						<button key={i} className="pd-row pd-task" type="button" onClick={() => select(i)}>
							<span>
								{songs[i]!.title}
								<small>{scores[i]!.slice(1).filter((n) => n >= 80).length} / 3 sections</small>
							</span>
							<ChevronRight />
						</button>
					))}
				</>
			) : (
				<>
					<p>{song.tip}</p>
					{saved && (
						<button type="button" className="pd-row" data-saved="true" onClick={() => resume(saved)}>
							Resume {song.title}
							<ChevronRight />
						</button>
					)}
					<label>
						<span>
							<Music2 /> Accompaniment
						</span>
						<input type="checkbox" checked={backing} onChange={toggle} />
					</label>
					<button type="button" className="pd-row pd-primary" onClick={() => play(selected, -1)}>
						<Play />
						Play whole song <span>{record[0] ? `${record[0]}% best` : "6 bars"}</span>
					</button>
					<button className="pd-row pd-task pd-train" type="button" onClick={() => perform(selected)}>
						<AudioLines />
						<span>
							Performance<small>One take · {recitals[selected] ? `Best ${recitals[selected]}%` : "Detailed score"}</small>
						</span>
						<ChevronRight />
					</button>
					<h4>Learn in sections</h4>
					{song.sections.map((s, i) => (
						<button type="button" className="pd-row" key={s.name} onClick={() => play(selected, i)}>
							<span>{record[i + 1]! >= 80 ? <Check /> : i + 1}</span>
							{s.name}
							<em>{record[i + 1] ? `${record[i + 1]}% best` : `Bars ${2 * i + 1}–${2 * i + 2}`}</em>
							<ChevronRight />
						</button>
					))}
				</>
			)}
		</div>
	);
}
