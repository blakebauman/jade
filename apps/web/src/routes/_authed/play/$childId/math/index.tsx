import { MATH_TOPICS, type MathTopic, TOPIC_LABEL, TOPIC_SKILLS } from "@jade/core/math";
import { Pips } from "@jade/ui/components/tile";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpenText, Brain, ChartPie, Play, RotateCcw, X as Times } from "lucide-react";
import { PracticeHeader } from "#/components/play/PracticeHeader.tsx";
import { useChild } from "#/lib/child.ts";
import { progressQuery } from "#/lib/queries.ts";
import { speaker } from "#/lib/speaker.ts";

export const Route = createFileRoute("/_authed/play/$childId/math/")({
	loader: ({ context, params }) => context.queryClient.prefetchQuery(progressQuery(params.childId)),
	component: MathHome,
});

const TOPIC_ICON: Record<MathTopic, typeof Times> = { facts: Times, mental: Brain, fractions: ChartPie, problems: BookOpenText };
const TOPIC_HINT: Record<MathTopic, string> = {
	facts: "Times tables and division facts",
	mental: "Add, subtract, multiply in your head",
	fractions: "Fractions, decimals, comparing",
	problems: "Story problems, read aloud",
};

function MathHome() {
	const child = useChild();
	const { data: progress } = useQuery(progressQuery(child.id));
	const topics = MATH_TOPICS.filter((t) => child.settings.math.topics.includes(t));
	const levels = progress?.math.levels ?? {};
	const due = progress?.math.factsDue ?? [];

	return (
		<main className="practice-home mx-auto min-h-dvh max-w-5xl px-safe-5 py-safe-5 md:px-safe-10">
			<PracticeHeader subject="Math" />

			{due.length > 0 && (
				<section className="practice-review sticker mt-6 flex flex-wrap items-center justify-between gap-5 p-6" data-place="math">
					<div className="flex items-center gap-5">
						<div className="flex -space-x-2" aria-hidden>
							{due.slice(0, 3).map((k, i) => (
								<span key={k} className="vinyl-disc size-14 text-lg tabular-nums" style={{ transform: `rotate(${(i - 1) * 7}deg)` }}>
									{k
										.replace(/^m:(mul|div):/, "")
										.replace("x", "×")
										.replace("/", "÷")}
								</span>
							))}
						</div>
						<div>
							<h2 className="text-2xl font-semibold">
								{due.length} {due.length === 1 ? "fact wants" : "facts want"} another go
							</h2>
							<p>Facts you missed come back until they stick.</p>
						</div>
					</div>
					<Link
						to="/play/$childId/math/$topic"
						params={{ childId: child.id, topic: "mathreview" }}
						onClick={() => speaker.unlock()}
						className="key"
						data-variant="go"
					>
						<RotateCcw className="size-5" aria-hidden /> Review
					</Link>
				</section>
			)}

			<section className="mt-7">
				<h2 className="text-2xl font-semibold">
					<span className="sr-only">Math: </span>Pick a topic
				</h2>
				<ul className="math-topics">
					{topics.map((t) => {
						const Icon = TOPIC_ICON[t];
						const level = Math.min(...TOPIC_SKILLS[t].map((s) => levels[s] ?? 1));
						return (
							<li key={t}>
								<Link
									to="/play/$childId/math/$topic"
									params={{ childId: child.id, topic: t }}
									onClick={() => speaker.unlock()}
									aria-label={`Play ${TOPIC_LABEL[t]}`}
									aria-describedby={`topic-${t}`}
								>
									<span className="topic-icon" aria-hidden>
										<Icon strokeWidth={2.5} />
									</span>
									<div className="topic-info min-w-0">
										<h3 className="font-display text-xl font-semibold">{TOPIC_LABEL[t]}</h3>
										<div id={`topic-${t}`} className="topic-details text-sm text-page-muted">
											<p>{TOPIC_HINT[t]}</p>
											<div className="topic-level">
												<span aria-hidden className="inline-flex">
													<Pips box={level} />
												</span>
												Level {level}
												<span className="sr-only"> of 5</span>
											</div>
										</div>
									</div>
									<span className="topic-play" aria-hidden>
										<Play className="size-4 fill-current" /> <span>Play</span>
									</span>
								</Link>
							</li>
						);
					})}
				</ul>
			</section>
		</main>
	);
}
