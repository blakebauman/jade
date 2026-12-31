import { recitalScore } from "./recital.ts";
import type { Outcome } from "./rhythm.ts";
import type { Song } from "./songbook.ts";
export function RecitalReport({
	song,
	results,
	extra,
	best,
	tempo,
}: {
	song: Song;
	results: Outcome[];
	extra: number;
	best: number;
	tempo: number;
}) {
	const { centered, played, total, score } = recitalScore(results, extra);
	return (
		<section aria-label="Performance report" className="pd-report">
			<div className="pd-take">
				<b>{score}%</b>
				<span>
					{song.title}
					<small>
						{tempo} BPM · Best {best}%
					</small>
				</span>
			</div>
			<div className="pd-counts">
				<span>
					<b>
						{played}/{total}
					</b>
					Correct
				</span>
				<span>
					<b>
						{centered}/{total}
					</b>
					On time
				</span>
				<span>
					<b>{extra}</b>Extra taps
				</span>
			</div>
			{song.sections.map(({ from, to, name }) => {
				const part = recitalScore(results.slice(from, to), 0);
				return (
					<div className="pd-take-part" key={name}>
						<span>{name}</span>
						<progress aria-label={name + " correct notes"} value={part.played} max={part.total} />
						<b>
							{part.played}/{part.total}
						</b>
					</div>
				);
			})}
			<details>
				<summary>How scoring works</summary>
				<p>
					Each correct note earns three points. Playing it on time adds one more. Finish the full hold and leave rests silent. Each extra
					tap adds four points to the possible total.
				</p>
			</details>
		</section>
	);
}
