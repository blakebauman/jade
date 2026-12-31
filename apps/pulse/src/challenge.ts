import type { Entry } from "./BeatLibrary.tsx";
import type { compile, Track } from "./music.ts";
import { sampleDuration } from "./samples.ts";
import { type Deck, schedule } from "./sequencer.ts";

type Chart = ReturnType<typeof compile>;
type Strike = { sound: number; gain: number };
export type Challenge = {
	chart: Chart;
	parts: (Strike | undefined)[][];
	beats: number[];
	source: "Saved songs" | "My song";
};
export type Playable = Track & { challenge?: Challenge };
export type Perform = (song: Playable) => void;

export function makeChallenge(name: string, bars: Entry[], sounds: (deck: Deck) => number[], source: Challenge["source"]): Playable | null {
	const first = bars[0];
	if (!first) return null;
	const hits: Chart["events"] = [];
	const beats: number[] = [];
	let end = 0;
	for (const entry of bars) {
		const bar = 240000 / entry.bpm;
		for (let i = 0; i < 4; i++) beats.push(end + (i * bar) / 4);
		schedule(
			entry.decks,
			entry.decks.map(sounds),
			end,
			bar,
			0,
			bar,
			(sound, when, gain = 1) => {
				hits.push({ at: when * 1000, sound, gain, demo: false });
			},
			entry.swing,
		);
		end += bar;
	}
	beats.push(end);
	hits.sort((a, b) => a.at - b.at);
	if (!hits.length) return null;
	const chart: Chart = { beat: 60000 / first.bpm, demos: [], events: [], notes: [], duration: end };
	const parts: Challenge["parts"] = [];
	// Keep the 110 ms judgment windows separate and allow two thumbs per group.
	// Unselected voices keep their original timestamps in the accompaniment.
	for (const hit of hits) {
		chart.duration = Math.max(chart.duration, hit.at + sampleDuration(hit.sound) * 1000, hit.at + 400);
		const last = chart.notes.at(-1);
		const lane = hit.sound % 4;
		if (!last || hit.at - last.at >= 280) {
			chart.notes.push({ at: hit.at, mask: 1 << lane, length: 0 });
			const row: Challenge["parts"][number] = [];
			row[lane] = hit;
			parts.push(row);
		} else if (last.at === hit.at && !(last.mask & (last.mask - 1)) && !(last.mask & (1 << lane))) {
			last.mask |= 1 << lane;
			parts[parts.length - 1]![lane] = hit;
		} else chart.events.push(hit);
	}
	return { name, bpm: first.bpm, pack: Math.floor(hits[0]!.sound / 12), bars: [], challenge: { chart, parts, beats, source } };
}
