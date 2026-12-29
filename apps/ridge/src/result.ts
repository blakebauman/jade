import { type Run, split } from "./pace.ts";
import { biomeFor, finish, sections } from "./ride.ts";

const shown = (seconds: number) => Number(seconds.toFixed(2).replace(".", ""));

// Subtract rounded checkpoint times so the four rows add up to the finish time.
export function sectionTimes(run: Run, previous?: Run) {
	const target = previous?.seed === run.seed ? previous : undefined;
	return sections.map(({ name, start }, i) => {
		const end = sections[i + 1]?.start ?? finish;
		const elapsed = (r: Run) => shown(split(r, end)) - shown(split(r, start));
		const time = elapsed(run);
		return {
			name: i === 0 && biomeFor(run.seed) === "Sedona" ? "Canyon flow" : name,
			metres: end - start,
			time,
			gain: target ? elapsed(target) - time : null,
		};
	});
}

// Compare the hundredths shown to the rider so a tie never says “0.00 s faster”.
export function finishResult(total: number, previous: number, time: number, delta: number | null, falls: number) {
	const gain = total - previous;
	const scoreRecord = previous > 0 && gain > 0;
	const hundredths = delta === null ? null : shown(time - delta) - shown(time);
	const faster = hundredths !== null && hundredths > 0;
	const pace =
		hundredths === null
			? "First trail time"
			: hundredths === 0
				? "Matched best time"
				: `${(Math.abs(hundredths) / 100).toFixed(2)} s ${faster ? "faster" : "behind"}`;
	const title = scoreRecord ? "New best!" : faster ? "Fastest!" : !falls ? "Clean run!" : "Finish!";
	return { title, scoreRecord, faster, pace, scoreLabel: scoreRecord ? `+${gain} pts` : previous ? `Best ${previous}` : "First score" };
}
