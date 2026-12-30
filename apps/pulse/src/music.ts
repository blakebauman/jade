import { missReasons, type Note } from "./engine.ts";
import data from "./music.json";
import { leadId } from "./samples.ts";

const arrangements = new Map(Object.entries(data.arrangements));
// Call, response, turnaround, then a quieter breakdown and a final answer.
const form = [0, 1, 0, 2, 1, 0, 2, 3];
export const { packs, songs, lessons, drills } = data;
export type Track = (typeof songs)[number];
const masks: Record<string, number> = { "0": 1, "1": 2, "2": 4, "3": 8, x: 9, y: 6 };
if (
	data.version !== 1 ||
	packs.length !== 3 ||
	songs.some((song) => {
		const part = arrangements.get(song.name);
		return (
			!part ||
			part.phrases.length !== 4 ||
			part.fills.length !== 2 ||
			part.phrases.some((line) => !/^[.0-5]{16}$/.test(line)) ||
			part.fills.some((line) => !/^[.1289]{8}$/.test(line))
		);
	}) ||
	packs.some((p) => !p.name || !p.genre || !p.pattern.length || p.pattern.some((b) => !/^[.0-9ab]{16}$/.test(b))) ||
	[...songs, ...lessons, ...missReasons.map((reason) => drills[reason])].some(
		(s) =>
			!s?.name ||
			!packs[s.pack] ||
			!Number.isInteger(s.bpm) ||
			s.bpm < 60 ||
			s.bpm > 136 ||
			!s.bars.length ||
			s.bars.some((b) => !/^([.]|[0123xy]-?)+$/.test(b) || b.length !== 8 || !/[0123xy]/.test(b)),
	)
)
	throw Error("Invalid Pulse Foundry music");
export function compile(song: Track, lesson = false) {
	const notes: Note[] = [],
		demos: Note[] = [],
		events: { at: number; sound: number; demo: boolean; gain: number }[] = [];
	const beat = 60000 / song.bpm;
	const count = song.bars.length * 2;
	const pack = packs[song.pack]!;
	const part = lesson ? undefined : arrangements.get(song.name);
	for (let b = 0; b < count; b++) {
		const bar = song.bars[lesson ? Math.floor(b / 2) : b % song.bars.length]!;
		const backing = pack.pattern[b % pack.pattern.length]!;
		const phrase = part?.phrases[form[b % form.length]!];
		const fill = b === 3 || b === 7 ? part?.fills[b === 3 ? 0 : 1] : undefined;
		for (let i = 0; i < 16; i++) {
			const at = (b * 4 + i / 4) * beat;
			if (!lesson && backing[i] !== ".") {
				const sound = parseInt(backing[i]!, 12);
				const rest = part && ((b === 4 && i < 8 && i !== 0) || (fill && i >= 12));
				if (!rest) events.push({ at, sound, demo: false, gain: sound === 4 || sound === 5 ? 0.45 : 0.37 });
			}
			const degree = phrase?.[i];
			if (degree && degree !== ".")
				events.push({ at, sound: leadId(song.pack, Number(degree)), demo: false, gain: i % 4 === 0 ? 0.39 : 0.31 });
			const hit = fill?.[i - 8];
			if (hit && hit !== "." && (i >= 12 || backing[i] !== hit))
				events.push({ at, sound: Number(hit), demo: false, gain: 0.22 + (i - 8) * 0.025 });
			if (lesson && i % 4 === 0) events.push({ at, sound: 9, demo: false, gain: 0.42 });
			const mask = masks[bar[i / 2] ?? ""];
			if (!mask) continue;
			const note = { at, mask, length: bar[i / 2 + 1] === "-" ? beat * 0.66 : 0 };
			if (lesson && b % 2 === 0) {
				demos.push(note);
				for (let k = 0; k < 4; k++) if (mask & (1 << k)) events.push({ at, sound: k, demo: true, gain: 1 });
			} else notes.push(note);
		}
	}
	return { notes, demos, events, beat, duration: count * 4 * beat };
}
