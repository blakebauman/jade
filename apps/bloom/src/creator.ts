import { generatedParts, illustrations, type Part } from "./pages.ts";
export type CreatorAccess = {
	url: string;
	allowPhoto: boolean;
	check: (signal: AbortSignal) => Promise<"local" | "text" | "photo">;
};
export interface Provider {
	create(prompt: string, image?: string): Promise<Part[]>;
}
export const mock: Provider = {
	async create(prompt) {
		const text = prompt.toLowerCase();
		const topics: [RegExp, string][] = [
			[/water lily|lotus bud/, "lotusbud"],
			[/strawberry|teddy/, "bear"],
			[/watermelon/, "melon"],
			[/ice cream|sundae/, "sundae"],
			[/saturn/, "planet"],
			[/orange|lemon/, "citrus"],
			[/compass/, "crystal"],
			[/jellyfish/, "jellyfish"],
			[/whale/, "whale"],
			[/turtle|reef/, "turtle"],
			[/cat|kitten/, "kitten"],
			[/flower|plant/, "plant"],
			[/butterfly/, "butterfly"],
			[/moon|house/, "moon"],
			[/sun/, "sun"],
			[/lotus|mandala/, "lotus"],
		];
		const words = new Set(text.split(/[^a-z]+/));
		const id = topics.find(([match]) => match.test(text))?.[1] ?? illustrations.find((p) => words.has(p.id))?.id;
		return (illustrations.find((page) => page.id === id) ?? illustrations[prompt.length % illustrations.length]!).parts;
	},
};
export function worker(url: string, signal: AbortSignal): Provider {
	return {
		async create(prompt, image) {
			const r = await fetch(url, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ prompt, image }),
				signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
			});
			if (!r.ok) throw Error("Unavailable");
			const { parts } = (await r.json()) as { parts: Part[] };
			return generatedParts(parts);
		},
	};
}
export async function photo(file: File) {
	const img = await createImageBitmap(file);
	const c = document.createElement("canvas"),
		scale = Math.min(1, 768 / Math.max(img.width, img.height));
	c.width = Math.max(1, Math.round(img.width * scale));
	c.height = Math.max(1, Math.round(img.height * scale));
	const ctx = c.getContext("2d")!;
	ctx.fillStyle = "white";
	ctx.fillRect(0, 0, c.width, c.height);
	ctx.drawImage(img, 0, 0, c.width, c.height);
	img.close();
	const sample = document.createElement("canvas");
	const factor = 112 / Math.max(c.width, c.height);
	sample.width = Math.max(1, Math.round(c.width * factor));
	sample.height = Math.max(1, Math.round(c.height * factor));
	const sampler = sample.getContext("2d")!;
	sampler.imageSmoothingQuality = "high";
	sampler.drawImage(c, 0, 0, sample.width, sample.height);
	return { jpeg: c.toDataURL("image/jpeg", 0.8), pixels: sampler.getImageData(0, 0, sample.width, sample.height) };
}
