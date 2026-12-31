import { AudioWaveform, Check, ChevronRight, Hand, Library, Music2, Piano, Sparkles } from "lucide-react";
import { useRef } from "react";
import { type Bookmark, sizeOf } from "./bookmarks.ts";
import { lessons } from "./lessons.ts";
import "./course.css";

interface CourseProps {
	scores: number[];
	bookmarks: Bookmark[];
	study: number;
	openLesson: (index: number) => void;
	songs: () => void;
}

const milestones = [
	{ start: 0, title: "Find the notes", name: "Notes", icon: Music2 },
	{ start: 6, title: "Read the rhythm", name: "Rhythm", icon: AudioWaveform },
	{ start: 10, title: "Play chords", name: "Chords", icon: Piano },
	{ start: 13, title: "Coordinate hands", name: "Hands", icon: Hand },
];

export function CourseMap({ scores, bookmarks, study, openLesson, songs }: CourseProps) {
	const headings = useRef<(HTMLHeadingElement | null)[]>([]);
	const chapters = milestones.map((milestone, i) => {
		const group = lessons.slice(milestone.start, milestones[i + 1]?.start);
		const mastered = group.filter((_, offset) => (scores[milestone.start + offset] ?? 0) >= 80).length;
		return {
			...milestone,
			group,
			mastered,
			complete: mastered === group.length,
			active: study >= milestone.start && study < milestone.start + group.length,
		};
	});
	const count = chapters.reduce((sum, chapter) => sum + chapter.mastered, 0);
	return (
		<div className="pd-course">
			<div className="pd-horizon">
				<div className="pd-course-summary">
					<div>
						<b>
							{count} of {lessons.length} mastered
						</b>
						<span>Aim for 80% or more</span>
					</div>
					<button type="button" onClick={songs}>
						<Library />
						Songs
					</button>
				</div>
				<nav aria-label="Jump to a chapter">
					{chapters.map(({ start, icon: Icon, name, active, complete }) => (
						<button
							type="button"
							key={name}
							aria-current={active ? "step" : undefined}
							data-mastered={complete}
							onClick={() => {
								const chapter = headings.current[start];
								chapter?.focus({ preventScroll: true });
								chapter?.scrollIntoView({ block: "start" });
							}}
						>
							<span className="pd-milestone">{complete ? <Check /> : <Icon />}</span>
							{name}
						</button>
					))}
				</nav>
			</div>
			{bookmarks.length > 0 && <p>Resume picks up where you left off. Restart clears that lesson’s place.</p>}
			{chapters.map(({ start, title, icon: Icon, group, mastered }) => (
				<section key={title}>
					<h4
						tabIndex={-1}
						ref={(element) => {
							headings.current[start] = element;
						}}
					>
						<Icon />
						{title}
						<span>
							{mastered} / {group.length}
						</span>
					</h4>
					<ol start={start + 1}>
						{group.map(({ title: lessonTitle, line, tip, chords, hands }, offset) => {
							const index = start + offset;
							const best = scores[index] ?? 0;
							const saved = bookmarks.find((b) => b.index === index);
							const recommended = index === study;
							return (
								<li key={lessonTitle} data-mastered={best >= 80} data-next={recommended}>
									<button type="button" className="pd-stop" onClick={() => openLesson(index)}>
										<span className="pd-node">{best >= 80 ? <Check aria-label="Mastered" /> : index + 1}</span>
										<span className="pd-stop-title">
											<span>{lessonTitle}</span>
											{recommended && (
												<small>
													<Sparkles />
													Recommended
												</small>
											)}
										</span>
										<span className="pd-stop-score">
											{saved && (
												<span>
													Resume {saved.step}/{sizeOf(saved)}
												</span>
											)}
											{best > 0 ? (
												<span>{best}% best</span>
											) : (
												!saved && (
													<span>
														{line.length} {chords ? (hands ? "pairs" : "chords") : "notes"}
													</span>
												)
											)}
										</span>
										<ChevronRight />
									</button>
									<p className="pd-study-tip">{tip}</p>
								</li>
							);
						})}
					</ol>
				</section>
			))}
		</div>
	);
}
