import type { Part } from "./lessons.ts";
import { today } from "./path.ts";
import { type Outcome, outcomes } from "./rhythm.ts";
import { catalog } from "./songbook.ts";

export type Mode = "Follow" | "Practice" | "Rhythm";

export interface Bookmark {
	index: number;
	title: string;
	style: Mode;
	step: number;
	misses: number;
	missed: number[];
	outcomes?: Outcome[];
	stageId: number;
	seconds: number;
	day: string;
	range: number[];
	part: Part;
	loop: boolean;
	repeats: number;
}

export function sizeOf(b: Bookmark) {
	return b.style === "Practice" ? (b.range[1] || catalog[b.index]!.line.length) - b.range[0]! : catalog[b.index]!.line.length;
}

function integer(n: number, min: number, max: number) {
	return Number.isSafeInteger(n) && n >= min && n <= max;
}

function valid(b: Bookmark) {
	if (!b || !integer(b.index, 0, catalog.length - 1)) return false;
	const lesson = catalog[b.index]!;
	if (b.title !== lesson.title || !["Follow", "Practice", "Rhythm"].includes(b.style)) return false;
	if (
		!Array.isArray(b.range) ||
		b.range.length !== 2 ||
		!integer(b.range[0]!, 0, lesson.line.length - 1) ||
		!(b.range[1] === 0 || integer(b.range[1]!, b.range[0]! + 1, lesson.line.length))
	)
		return false;
	if (!["Both", "Left", "Right"].includes(b.part) || (b.part !== "Both" && !(lesson.hands && lesson.chords && b.style === "Practice")))
		return false;
	if (b.style !== "Practice" && (b.range.some(Boolean) || b.repeats !== 0)) return false;
	if (!integer(b.step, 0, sizeOf(b) - 1) || !integer(b.misses, 0, 1000000) || !integer(b.repeats, 0, 1000000)) return false;
	if (
		!Array.isArray(b.missed) ||
		b.missed.length > sizeOf(b) ||
		!b.missed.every((n, i) => integer(n, 0, b.step) && (!i || b.missed[i - 1]! < n))
	)
		return false;
	return (
		typeof b.loop === "boolean" && integer(b.stageId, -1, 3) && Number.isFinite(b.seconds) && b.seconds >= 0 && typeof b.day === "string"
	);
}

export function decodeBookmarks(raw: string | null): Bookmark[] {
	try {
		const data = JSON.parse(raw ?? "[]");
		if (!Array.isArray(data)) return [];
		const day = today();
		const seen = new Set<number>();
		const saved: Bookmark[] = [];
		for (const item of data) {
			if (!valid(item) || seen.has(item.index)) continue;
			seen.add(item.index);
			if (item.style === "Rhythm") {
				const marks = item.outcomes;
				item.outcomes = Array.from({ length: item.step }, (_, i) =>
					Array.isArray(marks) && outcomes.includes(marks[i]) ? marks[i] : item.missed.includes(i) ? "Missed" : "Unrecorded",
				);
			}
			saved.push(item.day === day ? item : { ...item, day, seconds: 0, stageId: -1 });
		}
		return saved;
	} catch {
		return [];
	}
}
export function loadBookmarks(key: string) {
	try {
		return decodeBookmarks(localStorage.getItem(key));
	} catch {
		return [];
	}
}
