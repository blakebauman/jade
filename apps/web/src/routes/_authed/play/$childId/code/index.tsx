import { CODE_SKILLS, type CodeSkill, SKILL_HINT, SKILL_LABEL, turtleName, unitOpen } from "@jade/core/code";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Footprints, Hash, type Play, Repeat, RotateCcw, Signpost, Tag, Wand } from "lucide-react";
import { TurtleName } from "#/components/code/TurtleName.tsx";
import { PracticeHeader, TopicContent } from "#/components/play/PracticeHeader.tsx";
import { useChild } from "#/lib/child.ts";
import { progressQuery } from "#/lib/queries.ts";
import { speaker } from "#/lib/speaker.ts";

export const Route = createFileRoute("/_authed/play/$childId/code/")({
	loader: ({ context, params }) => context.queryClient.prefetchQuery(progressQuery(params.childId)),
	component: CodeHome,
});

const SKILL_ICON: Record<CodeSkill, typeof Play> = { seq: Footprints, args: Hash, loops: Repeat, vars: Tag, ifs: Signpost, funcs: Wand };

function CodeHome() {
	const child = useChild();
	const { data: progress } = useQuery(progressQuery(child.id));
	const levels = progress?.code?.levels ?? {};
	const due = progress?.code?.due ?? [];

	return (
		<main className="practice-home mx-auto min-h-dvh max-w-5xl px-safe-5 py-safe-5 md:px-safe-10">
			<PracticeHeader subject="Code" />

			{due.length > 0 && (
				<section className="sticker mt-6 flex flex-wrap items-center justify-between gap-5 p-6" data-place="code">
					<div>
						<h2 className="text-2xl font-semibold">
							{due.length} {due.length === 1 ? "puzzle wants" : "puzzles want"} another go
						</h2>
						<p>Puzzles that were tricky come back, in a new garden, until they stick.</p>
					</div>
					<Link
						to="/play/$childId/code/$topic"
						params={{ childId: child.id, topic: "codereview" }}
						onClick={() => speaker.unlock()}
						className="key"
						data-variant="go"
					>
						<RotateCcw className="size-5" aria-hidden /> Review
					</Link>
				</section>
			)}

			<TurtleName child={child} />

			<section className="mt-7">
				<h2 className="text-2xl font-semibold">
					<span className="sr-only">Code: </span>Pick a unit
				</h2>
				<p className="mt-1 text-page-muted">Write real Python to steer {turtleName(child.settings)} around the garden.</p>
				<ul className="practice-topics" data-subject="code">
					{CODE_SKILLS.map((skill, i) => {
						const open = unitOpen(skill, levels);
						const content = (
							<TopicContent
								id={`unit-${skill}`}
								icon={SKILL_ICON[skill]}
								label={`${i + 1}. ${SKILL_LABEL[skill]}`}
								level={open ? (levels[skill] ?? 1) : undefined}
								hint={open ? SKILL_HINT[skill] : `Opens when ${SKILL_LABEL[CODE_SKILLS[i - 1]!]} reaches level 2`}
							/>
						);
						return (
							<li key={skill}>
								{open ? (
									<Link
										to="/play/$childId/code/$topic"
										params={{ childId: child.id, topic: skill }}
										onClick={() => speaker.unlock()}
										aria-label={`Play ${SKILL_LABEL[skill]}`}
										aria-describedby={`unit-${skill}`}
									>
										{content}
									</Link>
								) : (
									<div className="topic-locked">{content}</div>
								)}
							</li>
						);
					})}
				</ul>
			</section>
		</main>
	);
}
