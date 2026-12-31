import type { Outcome } from "./rhythm.ts";
import { songs } from "./songbook.ts";

export function recitalScore(results: Outcome[], extra: number) {
	const centered = results.filter((mark) => mark === "On time").length;
	const played = centered + results.filter((mark) => mark === "A little early" || mark === "A little late").length;
	const total = results.length;
	const score = Math.round((100 * (3 * played + centered)) / (4 * Math.max(1, total + extra)));
	return { centered, played, total, score };
}
export function loadRecitals(key: string) {
	let data: unknown;
	try {
		data = JSON.parse(localStorage.getItem(key) ?? "null");
	} catch {}
	return songs.map((_, i) => {
		const best = Array.isArray(data) ? data[i] : null;
		return Number.isInteger(best) && best >= 0 && best <= 100 ? Number(best) : 0;
	});
}
