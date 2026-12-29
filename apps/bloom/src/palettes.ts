export const palettes: Record<string, string[]> = {
	"Flower market": ["#ee527e", "#fc9666", "#ffce59", "#98ca67", "#38b79f", "#55acf1", "#8272db", "#bd75d4", "#643d7a", "#39334a"],
	"Sea glass": ["#174560", "#257b96", "#50b1c1", "#55d9b5", "#c6edce", "#fff1b1", "#eaa378", "#ce6670", "#8c5267", "#492e53"],
	"Sugar plum": ["#592970", "#a44bad", "#d780ef", "#ffa0cf", "#fad2ef", "#afbdff", "#858fe6", "#685faf", "#454685", "#36295c"],
	"Autumn walk": ["#462437", "#813746", "#bd4830", "#f47737", "#ffb749", "#ffebae", "#b3bf6b", "#608265", "#36605a", "#253448"],
	"Polar night": ["#0d1839", "#273978", "#554bbb", "#987af1", "#de9de8", "#ffd9ec", "#def9ff", "#8debe0", "#38adbd", "#2b6a93"],
	"Rose garden": ["#4b2838", "#85204a", "#bd3763", "#ed749d", "#ffb4bd", "#fff0de", "#f0da8a", "#a0bb76", "#548868", "#225d57"],
};
export function name(c: string) {
	const index = palettes["Flower market"]!.indexOf(c);
	return ["Peony", "Apricot", "Honey", "Pear", "Jade", "Lagoon", "Iris", "Orchid", "Plum", "Ink"][index] ?? describe(c);
}
function describe(c: string) {
	const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16)) as [number, number, number];
	const hi = Math.max(r, g, b),
		lo = Math.min(r, g, b);
	if (hi - lo < 16) return hi > 230 ? "White" : hi < 40 ? "Black" : "Gray";
	const h = ((Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI + 375) % 360;
	return (
		(hi + lo > 340 ? "Light " : hi + lo < 190 ? "Deep " : "") +
		["red", "orange", "yellow", "lime", "green", "mint", "aqua", "blue", "indigo", "violet", "magenta", "pink"][Math.floor(h / 30)]
	);
}
