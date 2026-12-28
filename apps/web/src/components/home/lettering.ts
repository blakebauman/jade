/** Rough width of a letter in Fredoka bold, in ems; on the wide side, so a name never touches the tile's edge. */
function letterWidth(ch: string) {
	if (/[ijl.,'’!|\s]/.test(ch)) return 0.36;
	if (/[ftr]/.test(ch)) return 0.48;
	if (/[mwMW@]/.test(ch)) return 0.98;
	return /[A-Z0-9]/.test(ch) ? 0.74 : 0.64;
}

export const textWidth = (text: string) =>
	[...text].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x24f && ch !== "’" ? 1 : letterWidth(ch)), 0);

/** The size (in the logo's 400-wide units) that fits `text` across a tile with its outline, never over `max`. */
export const letteringSize = (text: string, max: number, room = 336) => Math.min(max, Math.floor(room / Math.max(textWidth(text), 0.1)));

/** `text` on one line or broken between two words, whichever lets its smallest line be biggest; each line fits the tile. */
export function letteringLines(text: string): { text: string; size: number }[] {
	const words = text.split(/\s+/).filter(Boolean);
	const set = (lines: string[]) => lines.map((l) => ({ text: l, size: letteringSize(l, lines.length > 1 ? 88 : 112) }));
	const smallest = (lines: { size: number }[]) => Math.min(...lines.map((l) => l.size));
	let best = set([words.join(" ")]);
	for (let i = 1; i < words.length; i++) {
		const lines = set([words.slice(0, i).join(" "), words.slice(i).join(" ")]);
		if (smallest(lines) > smallest(best)) best = lines;
	}
	return best;
}
