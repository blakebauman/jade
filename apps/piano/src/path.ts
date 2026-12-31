import { lessons } from "./lessons.ts";
import { tempos } from "./rhythm.ts";

export const levels = ["New to piano", "Know a few notes", "Comfortable reading"];
export const goals = ["Read notes", "Play chords", "Play melodies", "Coordinate hands", "Keep the beat"];
export const stages = ["Warm up", "Review", "Learn", "Favorite"];
const orders = [
	[0, 1, 2, 4, 3, 5, 6, 7, 8, 9, 10, 11, 12],
	[0, 1, 3, 10, 11, 12, 2, 5, 4, 6, 8, 7, 9],
	[0, 2, 1, 5, 3, 4, 6, 7, 8, 9, 10, 11, 12],
	[0, 2, 13, 14, 15, 3, 5, 1, 4, 6, 7, 8, 9, 10, 11, 12],
	[0, 2, 6, 7, 8, 9, 1, 3, 4, 5, 10, 11, 12],
];
export function today(d = new Date()) {
	return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");
}
export function defaults() {
	return {
		configured: false,
		level: 0,
		goal: 0,
		minutes: 10,
		favorite: 3,
		split: false,
		roll: false,
		backing: true,
		grand: true,
		lessonGrand: false,
		day: today(),
		history: [] as DayTotal[],
		seconds: [0, 0, 0, 0],
		recent: lessons.map(() => -1),
		weak: Array<number>(13).fill(0),
		tempo: 80,
		guide: true,
		names: true,
		fingers: true,
		left: false,
	};
}
export type Profile = ReturnType<typeof defaults>;
interface DayTotal {
	day: string;
	seconds: number;
	minutes: number;
}
const weights = [12, 18, 18, 12];
function total(p: Profile): DayTotal {
	return { day: p.day, minutes: p.minutes, seconds: p.seconds.reduce((sum, n, i) => sum + Math.min(n, p.minutes * weights[i]!), 0) };
}
export function week(p: Profile, now = new Date()) {
	const records = [...p.history, total(p)];
	return Array.from({ length: 7 }, (_, i) => {
		const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i - 6);
		const day = today(date);
		const record = records.findLast((row) => row.day === day);
		return { date, day, seconds: record?.seconds ?? 0, minutes: record?.minutes ?? 0 };
	});
}
export function rollDay(p: Profile, now = new Date()): Profile {
	const day = today(now);
	if (p.day === day) return p;
	const history = week(p, now)
		.slice(0, 6)
		.filter((row) => row.seconds > 0)
		.map(({ day, seconds, minutes }) => ({ day, seconds, minutes }));
	return { ...p, day, history, seconds: [0, 0, 0, 0] };
}
export function loadPath(key: string) {
	const profile = defaults();
	try {
		const data = JSON.parse(localStorage.getItem(key) ?? "null");
		if (!data) return profile;
		for (const field of ["configured", "guide", "names", "fingers", "left", "split", "roll", "backing", "grand", "lessonGrand"] as const)
			if (typeof data[field] === "boolean") profile[field] = data[field];
		for (const field of ["level", "goal", "favorite"] as const) {
			const size = field === "level" ? levels.length : field === "goal" ? goals.length : lessons.length;
			if (Number.isInteger(data[field]) && data[field] >= 0 && data[field] < size) profile[field] = data[field];
		}
		if ([5, 10, 15, 20].includes(data.minutes)) profile.minutes = data.minutes;
		if (typeof data.day === "string") profile.day = data.day;
		if (Array.isArray(data.history)) {
			for (const { day } of week(profile).slice(0, 6)) {
				const entry = data.history.find((row: DayTotal) => row?.day === day);
				if (
					entry &&
					[5, 10, 15, 20].includes(entry.minutes) &&
					Number.isFinite(entry.seconds) &&
					entry.seconds > 0 &&
					entry.seconds <= entry.minutes * 60
				)
					profile.history.push({ day, minutes: entry.minutes, seconds: entry.seconds });
			}
		}
		if (tempos.includes(data.tempo)) profile.tempo = data.tempo;
		for (const field of ["seconds", "recent", "weak"] as const) {
			profile[field] = profile[field].map((fallback, i) => {
				const n = data[field]?.[i];
				return Number.isFinite(n) && n >= 0 && n <= (field === "seconds" ? 1200 : 100) ? n : fallback;
			});
		}
	} catch {}
	return rollDay(profile);
}
export function plan(profile: Profile) {
	const priority = orders[profile.goal] ?? orders[0]!;
	const order = [...priority, ...lessons.map((_, i) => i).filter((i) => !priority.includes(i))];
	const start = profile.level === 0 ? 0 : profile.level === 1 ? 1 : 2;
	const ranked = [...order.slice(start), ...order.slice(0, start)];
	const needsWork = ranked.find((i) => profile.recent[i]! >= 0 && profile.recent[i]! < 80);
	// The first two slots already introduce the easiest notes.
	const warm = profile.level === 2 ? 2 : 0;
	const recap = profile.level === 0 ? order[1]! : 0;
	const study =
		needsWork ??
		ranked.find((i) => profile.recent[i] === -1 && i !== warm && i !== recap) ??
		ranked.find((i) => profile.recent[i] === -1) ??
		ranked.reduce((a, b) => (profile.recent[a]! <= profile.recent[b]! ? a : b));
	const hardest = Math.max(...profile.weak);
	const weak = hardest ? profile.weak.indexOf(hardest) : -1;
	const review =
		ranked
			.filter((i) => !lessons[i]!.chords && lessons[i]!.line.includes(weak))
			.sort((a, b) => Number(profile.recent[b]! >= 0) - Number(profile.recent[a]! >= 0))[0] ??
		needsWork ??
		recap;
	const ids = [warm, review, study, profile.favorite];
	const rows = ids.map((id, i) => ({
		id,
		budget: profile.minutes * weights[i]!,
		seconds: profile.day === today() ? profile.seconds[i]! : 0,
	}));
	return { rows, next: rows.findIndex((row) => row.seconds < row.budget), weak, study };
}
export function assess(p: Profile, index: number, result: number, targets: number[], missed: number[], stage: number, seconds: number) {
	const current = rollDay(p);
	const next = { ...current, seconds: [...current.seconds], recent: [...p.recent], weak: [...p.weak] };
	if (index >= 0) next.recent[index] = result;
	// A later repeat in the same phrase must not erase a slip.
	const trouble = new Set(missed.map((i) => targets[i]));
	for (const note of new Set(lessons[index]?.chords ? [] : targets)) {
		const delta = trouble.has(note) ? 3 : -targets.filter((n) => n === note).length;
		next.weak[note] = Math.max(0, Math.min(10, next.weak[note]! + delta));
	}
	if (stage >= 0) next.seconds[stage] = Math.min(1200, next.seconds[stage]! + seconds);
	return next;
}

export function creditFavorite(profile: Profile, seconds: number) {
	const current = rollDay(profile);
	const totals = [...current.seconds];
	totals[3] = Math.min(1200, totals[3]! + seconds);
	return { ...current, seconds: totals };
}

export function remaining(seconds: number) {
	const n = Math.max(0, Math.ceil(seconds));
	return n ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")} left` : "Done";
}
