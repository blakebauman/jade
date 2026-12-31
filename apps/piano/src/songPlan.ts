import { type Bookmark, sizeOf } from "./bookmarks.ts";
import { lessons, pitch } from "./lessons.ts";
import type { Profile } from "./path.ts";
import { collections, openSongs, sectionAt, songs } from "./songbook.ts";

export interface SongPick {
	id: number;
	section: number;
	reason: string;
	saved?: Bookmark;
}

export function songPick(profile: Profile, scores: number[][], takes: number[], bookmarks: Bookmark[]): SongPick {
	const open = openSongs(scores, takes);
	const saved = bookmarks.find((b) => open.has(b.index - lessons.length));
	if (saved) {
		const id = saved.index - lessons.length;
		const section = saved.style === "Practice" ? sectionAt(songs[id]!, saved.range) : -1;
		return { id, section, saved, reason: `${saved.step} of ${sizeOf(saved)} notes played` };
	}

	const level = profile.goal === 4 ? 1 : profile.level;
	const preferred = collections[level]!;
	const order = [preferred, ...collections.filter((c) => c !== preferred)].flatMap((c) => [...c.ids, c.finale]).filter((i) => open.has(i));
	const best = (id: number) => Math.max(scores[id]?.[0] ?? 0, takes[id] ?? 0);
	const sections = (id: number) => songs[id]!.sections.map((_, i) => scores[id]?.[i + 1] ?? 0);
	const unfinished = order.filter((id) => best(id) < 80);
	// A player who has learned the three parts is ready to join them.
	const ready = unfinished.find((id) => sections(id).every((score) => score >= 80));
	if (ready !== undefined) return { id: ready, section: -1, reason: "All three sections are ready. Put them together." };

	const started = unfinished.find((id) => best(id) > 0 || sections(id).some(Boolean));
	if (started !== undefined) {
		const marks = sections(started);
		const weakest = Math.min(...marks.filter((n) => n > 0 && n < 80));
		if (Number.isFinite(weakest)) return { id: started, section: marks.indexOf(weakest), reason: `Your best is ${weakest}%. Aim for 80%.` };
		const count = marks.filter((n) => n >= 80).length;
		return {
			id: started,
			section: marks.indexOf(0),
			reason: count ? `${count} of 3 sections mastered` : "Work through the song two bars at a time.",
		};
	}
	if (!unfinished.length) {
		const id = order.reduce((a, b) => (best(b) < best(a) ? b : a));
		return { id, section: -1, reason: `All songs mastered. Your best here is ${best(id)}%.` };
	}

	// Match the current goal within a reachable level, then fall back to the next open song.
	const candidates = unfinished.filter((i) => songs[i]!.level === preferred.level);
	const focus = profile.weak.indexOf(Math.max(...profile.weak));
	const needsNote = profile.weak[focus]! > 0;
	const focusSong = needsNote ? candidates.find((i) => songs[i]!.line.includes(focus)) : undefined;
	const favorite = profile.goal === 1 && profile.level === 2 ? 5 : profile.goal === 3 ? 3 : undefined;
	const id = focusSong ?? (favorite !== undefined && candidates.includes(favorite) ? favorite : unfinished[0]!);
	const song = songs[id]!;
	if (focusSong !== undefined) {
		const at = song.line.indexOf(focus);
		return { id, section: song.sections.findIndex((s) => at < s.to), reason: `Practice ${pitch(focus)} in a short melody.` };
	}
	return {
		id,
		section: 0,
		reason: id === 0 && (profile.left || profile.split) ? "Play the white keys from C to G, one note at a time." : song.tip,
	};
}
