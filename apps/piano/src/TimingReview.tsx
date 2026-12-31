import { ArrowLeft, ArrowRight, Check, ChevronRight, CirclePause, Minus, TimerOff, X } from "lucide-react";
import { useState } from "react";
import { timingTip } from "./coaching.ts";
import { focusRange, type Outcome, tempoAdvice } from "./rhythm.ts";

const icons = {
	"On time": Check,
	"A little early": ArrowLeft,
	"A little late": ArrowRight,
	Missed: X,
	"Released early": TimerOff,
	"Played through rest": CirclePause,
	Unrecorded: Minus,
};
export function TimingReview({
	labels,
	results,
	accuracy,
	tempo,
	retry,
	practice,
}: {
	labels: string[];
	results: Outcome[];
	accuracy: number;
	tempo: number;
	retry: (speed: number | null) => void;
	practice: (range: number[]) => void;
}) {
	const [selected, setSelected] = useState(() => {
		const miss = results.findIndex((r) => r === "Missed" || r === "Released early" || r === "Played through rest");
		return miss >= 0
			? miss
			: Math.max(
					0,
					results.findIndex((r) => r !== "On time"),
				);
	});
	const tip = accuracy < 80 ? timingTip(results) : undefined;
	const advice = tempoAdvice(results, accuracy, tempo);
	const range = focusRange(selected, results.length);
	return (
		<section className="pd-timing" aria-label="Timing review">
			<div className="pd-timing-head">
				<b>Your timing</b>
				<span>{tempo} BPM</span>
			</div>
			<div
				className="pd-timing-keys"
				style={{ gridTemplateColumns: `repeat(${Math.ceil(results.length / Math.ceil(results.length / 6))},minmax(0,1fr))` }}
			>
				{results.map((result, i) => {
					const Icon = icons[result];
					return (
						<button
							type="button"
							key={i}
							aria-label={`Step ${i + 1}, ${labels[i]}, ${result}`}
							aria-pressed={selected === i}
							data-mark={result}
							onClick={() => setSelected(i)}
						>
							<Icon />
							<span>{labels[i]}</span>
						</button>
					);
				})}
			</div>
			{tip && <p>{tip}</p>}
			<div className="pd-timing-detail" aria-live="polite">
				Step {selected + 1} · {labels[selected]} · {results[selected]}
			</div>
			<button className="pd-row pd-loop-range" type="button" onClick={() => practice(range)}>
				Loop steps {range[0]! + 1}–{range[1]}
				<ChevronRight />
			</button>
			<p>{advice.tip}</p>
			<button className="pd-row pd-primary" type="button" onClick={() => retry(advice.target)}>
				{advice.target === null ? "Switch to Follow" : advice.target > tempo ? `Try ${advice.target} BPM` : `Retry at ${advice.target} BPM`}
				<ChevronRight />
			</button>
		</section>
	);
}
