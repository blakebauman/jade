import { lessons } from "./lessons.ts";
import { beatMap } from "./rhythm.ts";

type Phrase = { name: string; line: number[]; beats?: number[]; bass: number[] };
function piece(title: string, level: string, tip: string, phrases: Phrase[]) {
	const line = phrases.flatMap((p) => p.line);
	const beats = phrases.flatMap((p) => p.beats ?? p.line.map(() => 1));
	const bass = phrases.flatMap((p) => p.bass);
	const map = beatMap(line.length, beats);
	let start = 0;
	const sections = phrases.map((p) => {
		const from = start;
		start += p.line.length;
		return { name: p.name, from, to: start };
	});
	return { title, level, tip, line, beats, sections, bass, starts: map.starts };
}

// Each phrase occupies two bars of 4/4. Bass pitches are relative to middle C.
export const songs = [
	piece("Driftwood", "Easy", "Keep your right thumb on middle C. Move one finger at a time.", [
		{ name: "Push off", line: [0, 4, 2, 4, 7, 4, 5, 2], bass: [-12, -17] },
		{ name: "On the water", line: [5, 2, 4, 5, 7, 5, 2, 4], bass: [-19, -17] },
		{ name: "Return", line: [0, 4, 2, 4, 7, 2, 4, 0], bass: [-12, -12] },
	]),
	piece("Night train", "Rhythm", "Count four beats in each bar. Leave space between the short calls.", [
		{ name: "Departure", line: [2, 5, 9, 7, 5, 4, 2], beats: [1, 1, 2, 1, 1, 1, 1], bass: [-10, -17] },
		{ name: "Through the pass", line: [4, 7, 9, 11, 7, 4], beats: [1, 1, 0, 1, 2, 1, 1], bass: [-12, -8] },
		{ name: "Last stop", line: [9, 7, 5, 4, 2, 5, 2], beats: [1, 1, 1, 1, 1, 1, 2], bass: [-19, -10] },
	]),
	piece("Beacon", "Stretch", "Look ahead for high C. Move your hand during the long notes.", [
		{ name: "Signal", line: [7, 11, 9, 7, 6, 7], beats: [1, 1, 2, 1, 1, 2], bass: [-17, -10] },
		{ name: "Across the sea", line: [4, 7, 12, 11, 9, 6, 7], beats: [1, 1, 2, 1, 1, 1, 1], bass: [-12, -10] },
		{ name: "Home port", line: [9, 12, 11, 7, 4, 6, 7], beats: [1, 1, 1, 1, 1, 1, 2], bass: [-15, -17] },
	]),
	piece("Paper kite", "Easy", "Keep your hand over C to G. Let the repeated notes bounce lightly.", [
		{ name: "Breeze", line: [4, 2, 4, 7, 5, 4, 4, 2], bass: [-12, -17] },
		{ name: "Long string", line: [0, 2, 5, 4, 2, 5, 2, 7], bass: [-19, -17] },
		{ name: "Landing", line: [4, 2, 4, 7, 5, 2, 0, 0], bass: [-12, -12] },
	]),
	piece("Rain garden", "Rhythm", "Hear the quiet beat between the raindrops. Keep counting as you lift.", [
		{ name: "First drops", line: [9, 5, 7, 4, 2, 5], beats: [1, 1, 0, 1, 2, 1, 1], bass: [-15, -10] },
		{ name: "Ripple", line: [9, 9, 7, 5, 4, 7], beats: [2, 1, 1, 1, 0, 1, 1], bass: [-19, -17] },
		{ name: "Clearing", line: [9, 5, 7, 4, 5, 2], beats: [1, 1, 0, 1, 1, 1, 2], bass: [-15, -10] },
	]),
	piece("Sky ferry", "Stretch", "Follow the chord up to high C. Give your wrist room to move.", [
		{ name: "Lift off", line: [4, 7, 4, 0, 7, 12, 7], beats: [1, 1, 1, 1, 1, 2, 1], bass: [-12, -15] },
		{ name: "Crosswind", line: [12, 7, 4, 7, 0, 4], beats: [2, 1, 1, 2, 1, 1], bass: [-19, -12] },
		{ name: "Touchdown", line: [4, 7, 12, 7, 4, 0], beats: [1, 1, 2, 1, 1, 2], bass: [-15, -12] },
	]),
	piece("Windmill", "Easy", "Keep five fingers ready from C to G. Watch for the change of direction.", [
		{ name: "First turn", line: [0, 5, 4, 2, 4, 7, 5, 4], bass: [-19, -12] },
		{ name: "Spin", line: [2, 7, 5, 4, 5, 2, 0, 5], bass: [-17, -19] },
		{ name: "Home", line: [4, 7, 5, 4, 2, 5, 2, 0], bass: [-12, -12] },
	]),
	piece("Moon bells", "Rhythm", "Let the bells ring for their full length. Release cleanly into each rest.", [
		{ name: "Distant chime", line: [7, 4, 5, 2, 4], beats: [2, 1, 0, 1, 1, 2], bass: [-12, -10] },
		{ name: "Answer", line: [5, 2, 7, 5, 4, 2], beats: [1, 2, 1, 1, 1, 0, 1], bass: [-17, -19] },
		{ name: "Last bell", line: [7, 4, 2, 0], beats: [1, 1, 2, 4], bass: [-17, -12] },
	]),
	piece("Starfall", "Stretch", "Find F sharp before you start. Pass your thumb under on the way up to high C.", [
		{ name: "First spark", line: [4, 6, 7, 9, 12, 9, 11], beats: [1, 1, 1, 1, 2, 1, 1], bass: [-8, -15] },
		{ name: "Meteor trail", line: [11, 9, 7, 6, 9, 7, 4], beats: [1, 1, 0, 1, 1, 1, 1, 1], bass: [-17, -10] },
		{ name: "Afterlight", line: [6, 7, 9, 12, 11, 7], beats: [1, 1, 1, 1, 2, 2], bass: [-10, -17] },
	]),
];
export type Song = (typeof songs)[number];
export const catalog: typeof lessons = [...lessons, ...songs];

export function bassAt(song: Song, step: number) {
	const beat = song.starts[step]!;
	return beat % 4 === 0 ? song.bass[beat / 4] : undefined;
}
export function sectionAt(song: Song, range: number[]) {
	return song.sections.findIndex((s) => s.from === range[0] && s.to === (range[1] || song.line.length));
}
export function loadPerformances(key: string) {
	let raw: unknown;
	try {
		raw = JSON.parse(localStorage.getItem(key) ?? "null");
	} catch {}
	return songs.map((song, i) =>
		Array.from({ length: song.sections.length + 1 }, (_, j) => {
			const score = Array.isArray(raw) && Array.isArray(raw[i]) ? raw[i][j] : 0;
			return Number.isInteger(score) && score >= 0 && score <= 100 ? Number(score) : 0;
		}),
	);
}

// Saved rows follow the append-only catalog. The shelf groups them by skill.
export const collections = [
	{ level: "Easy", ids: [0, 3], finale: 6 },
	{ level: "Rhythm", ids: [1, 4], finale: 7 },
	{ level: "Stretch", ids: [2, 5], finale: 8 },
];
export function songMastered(row: number[] | undefined, recital = 0) {
	return recital >= 80 || (row?.[0] ?? 0) >= 80 || (row?.length === 4 && row.slice(1).every((mark) => mark >= 80));
}
export function openSongs(scores: number[][], recitals: number[]) {
	const open = new Set<number>();
	for (const { ids, finale } of collections) {
		for (const i of ids) open.add(i);
		if (ids.some((i) => songMastered(scores[i], recitals[i])) || recitals[finale] || scores[finale]?.some(Boolean)) open.add(finale);
	}
	return open;
}
