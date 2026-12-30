import { gridSpec } from "./blocks.ts";
import collections from "./collections.json" with { type: "json" };
import { ocean } from "./ocean.ts";
import { mirror, type Part, part, round } from "./shapes.ts";

export { mirror, type Part, part } from "./shapes.ts";

const wing = [
	part("M493 501 C417 466 223 561 154 621 C41 722 234 956 351 834 Q449 749 493 501Z"),
	part("M486 516 C228 530 87 467 62 181 C47 14 363 169 436 310 Q480 392 486 516Z", 2),
	part("M445 464 Q129 406 119 201 C119 119 391 225 445 464Z", 3),
	part("M444 546 Q224 537 211 697 C208 841 379 811 444 546Z", 2),
	part("M407 416 C251 370 236 244 309 278 Q367 310 407 416Z", 4),
	part("M389 594 C336 739 265 748 270 679 Q278 617 389 594Z", 3),
	part("M154 399 C163 343 250 424 229 455 Q166 460 154 399Z", 3),
];
export const butterfly = [
	...wing,
	...wing.map((p) => ({ ...p, d: mirror(p.d) })),
	part("M500 359 C423 344 482 687 500 711 C518 687 577 344 500 359Z", 5),
];
export const N = 1024;
const minRegionPixels = 10;
export function maps(parts: Part[]) {
	const data = rasterize(parts);
	if (data.totals.slice(1).some((n) => n < minRegionPixels)) throw Error("Hidden region");
	return data;
}

// Only prune fresh generations. Existing logs refer to the original region IDs.
// Removing occluded paths cannot reduce any remaining path's visible area.
export function generatedParts(parts: Part[]) {
	const { totals } = rasterize(parts);
	const visible = parts.filter((_, i) => totals[i + 1]! >= minRegionPixels);
	if (visible.length < 3) throw Error("Too few visible pieces");
	return visible;
}

function rasterize(parts: Part[]) {
	if (!parts.length || parts.length > 200) throw Error("Missing regions");
	const make = () => {
		const c = document.createElement("canvas");
		c.width = c.height = N;
		const ctx = c.getContext("2d", { willReadFrequently: true })!;
		ctx.scale(N / 1000, N / 1000);
		return ctx;
	};
	const mask = make(),
		lines = make(),
		pixels = new Uint8Array(N * N);
	lines.lineWidth = 5;
	lines.lineJoin = "round";
	lines.strokeStyle = "#30283f";
	lines.lineCap = "round";
	parts.forEach(({ d, height, layer, ink }, i) => {
		if (!/^M[MLQCZ0-9., -]+Z$/i.test(d) || !(height >= 0 && height <= 250 && layer >= 0 && layer <= 10)) throw Error("Invalid cutout");
		const path = new Path2D(d);
		mask.clearRect(0, 0, 1000, 1000);
		mask.fill(path);
		const data = mask.getImageData(0, 0, N, N).data;
		for (let j = 0; j < pixels.length; j++) if (data[j * 4 + 3]! >= 128) pixels[j] = i + 1;
		lines.fillStyle = "white";
		lines.fill(path);
		if (layer) lines.stroke(path);
		if (ink) {
			if (!/^M[MLQCZ0-9., -]+$/i.test(ink)) throw Error("Invalid detail");
			lines.stroke(new Path2D(ink));
		}
	});
	if (parts === cat) {
		const whiskers = "M220 596 Q180 564 114 557 M217 624 Q148 616 98 645 M229 655 Q165 676 151 705 M379 611 L370 619 M403 620 L394 628";
		lines.stroke(new Path2D(whiskers + mirror(whiskers)));
	}
	if (parts === fantasy) {
		const grass =
			"M227 746 Q215 711 179 703 M227 746 Q229 711 247 690 M227 746 Q254 721 271 724 M295 785 Q285 764 268 752 M295 785 L310 754";
		lines.stroke(new Path2D(`${grass + mirror(grass)}M481 655 L481 725 M510 654 L510 679 M510 718 L510 740`));
	}
	if (parts === butterfly) {
		const detail =
			"M488 362 Q473 260 395 224 M395 224 C354 210 407 181 395 224 M199 244 Q205 299 256 330 M248 762 Q299 801 354 737 M101 318 Q117 363 145 382";
		lines.stroke(new Path2D(detail + mirror(detail)));
		lines.fillStyle = lines.strokeStyle;
		for (const [x, y, r] of [
			[178, 222, 10],
			[167, 248, 5],
			[350, 788, 10],
			[329, 811, 5],
			[169, 670, 9],
			[168, 700, 6],
			[180, 726, 4],
			[481, 435, 5],
			[106, 275, 8],
			[123, 293, 4],
		] as const)
			for (const a of [x, 1000 - x]) {
				lines.beginPath();
				lines.arc(a, y, r, 0, Math.PI * 2);
				lines.fill();
			}
		lines.stroke(new Path2D("M468 487 Q500 507 532 487 M471 529 Q500 549 529 529 M478 573 Q500 593 522 573"));
	}
	const totals = Array(parts.length + 1).fill(0) as number[];
	// Store the projection bounds so even the smallest region gets both gradient endpoints.
	const ranges = totals.map(() => ({ min: 1, max: 0, left: N, top: N, right: 0, bottom: 0 }));
	for (let i = 0; i < pixels.length; i++) {
		const id = pixels[i]!,
			range = ranges[id]!,
			value = ((i % N) * 0.3 + Math.floor(i / N) * 0.7) / N;
		totals[id]!++;
		const x = i % N,
			y = Math.floor(i / N);
		range.left = Math.min(range.left, x);
		range.top = Math.min(range.top, y);
		range.right = Math.max(range.right, x + 1);
		range.bottom = Math.max(range.bottom, y + 1);
		range.min = Math.min(range.min, value);
		range.max = Math.max(range.max, value);
	}
	const ink = lines.getImageData(0, 0, N, N);
	for (let i = 0; i < ink.data.length; i += 4) ink.data[i + 3] = ink.data[i + 3]! * (1 - ink.data[i]! / 255);
	lines.putImageData(ink, 0, 0);
	return { pixels, lines: lines.canvas, totals, ranges };
}
function ring(d: string, count: number, layer: number, offset = 0) {
	return Array.from({ length: count }, (_, i) => {
		const a = (Math.PI * 2 * (i + offset)) / count;
		return part(
			d.replace(/(\d+) (\d+)/g, (_, x, y) => {
				const u = x - 500,
					v = y - 500;
				return `${Math.round(500 + u * Math.cos(a) - v * Math.sin(a))} ${Math.round(500 + u * Math.sin(a) + v * Math.cos(a))}`;
			}),
			layer,
		);
	});
}
const mandala = [
	...ring("M500 482 Q320 254 500 63 Q680 254 500 482Z", 8, 1),
	...ring("M500 424 Q377 256 500 141 Q623 256 500 424Z", 8, 2),
	...ring("M500 515 Q387 393 500 240 Q613 393 500 515Z", 8, 3, 0.5),
	part(round(500, 500, 128), 4),
	part(round(500, 500, 88), 5),
];
const sun = [
	...ring("M500 64 L606 304 L500 424 L394 304Z", 12, 1),
	...ring(round(500, 170, 31), 12, 2),
	...ring("M500 211 Q683 403 500 512 Q317 403 500 211Z", 6, 3, 0.5),
	...ring("M500 305 L558 460 L442 460Z", 6, 4, 0.5),
	part(round(500, 500, 86), 5),
];
const catSide = ["M211 461 Q119 84 209 132 Q392 196 443 319Z", "M248 360 L225 213 L374 299Z"];
const cat = [
	...catSide.flatMap((d, i) => [part(d, i + 1), part(mirror(d), i + 1)]),
	part("M500 272 C921 258 1040 841 500 847 C-40 841 79 258 500 272Z", 3),
	...["M291 531 Q366 391 441 531 Q366 475 291 531Z", round(297, 615, 48), "M366 333 Q422 292 461 302 L434 422Z"].flatMap((d) => [
		part(d, 4),
		part(mirror(d), 4),
	]),
	part("M446 565 Q500 539 554 565 L500 616Z", 5),
	part("M409 643 Q500 690 591 643 Q500 820 409 643Z", 4),
];
const plant = [
	part("M485 791 Q475 475 492 274 L516 274 L520 791Z"),
	...[
		"M500 624 Q198 625 137 372 Q415 344 500 624Z",
		"M500 739 Q259 799 188 603 Q374 550 500 739Z",
		"M453 591 L214 423 Q422 464 453 591Z",
	].flatMap((d, i) => [part(d, i + 2), part(mirror(d), i + 2)]),
	...ring("M500 500 C305 428 448 117 543 279 Q602 375 500 500Z", 7, 3).map((p) => ({
		...p,
		d: p.d.replace(/(\d+) (\d+)/g, (_, x, y) => `${x} ${y - 190}`),
	})),
	part(round(500, 310, 89), 4),
	part(round(500, 310, 55), 5),
	part("M305 741 L695 741 L636 917 L364 917Z", 2),
	part("M281 695 L719 695 L719 768 L281 768Z", 4),
	part("M500 870 C373 802 480 767 500 811 C520 767 627 802 500 870Z", 5),
];
const fantasy = [
	part(round(500, 480, 415)),
	part("M657 172 C602 377 803 334 803 334 C701 511 482 288 657 172Z", 2),
	...[
		[236, 317],
		[433, 170],
		[786, 487],
		[327, 230],
		[535, 244],
	].map(([x = 0, y = 0]) => part(`M${x} ${y - 41} l12 29 l29 12 l-29 12 l-12 29 l-12 -29 l-29 -12 l29 -12Z`, 2)),
	part("M94 563 Q420 363 881 648 Q594 1078 170 737Z", 2),
	part("M55 702 Q362 522 932 709 Q713 940 384 895 Q121 838 55 702Z", 3),
	part("M344 743 Q391 603 359 458 L620 458 Q583 611 676 743 Q492 799 344 743Z", 4),
	part("M227 486 Q455 96 718 448 C860 638 120 655 227 486Z", 5),
	...[round(385, 430, 52), round(555, 378, 42), round(604, 495, 29)].map((d) => part(d, 6)),
	part("M442 760 L442 675 C442 589 554 589 554 675 L554 760Z", 5),
	part(round(526, 698, 12), 6),
];
const { margin, side, step } = gridSpec;
export const grid = Array.from({ length: side * side }, (_, i) => {
	const x = margin + (i % side) * step,
		y = margin + Math.floor(i / side) * step;
	return part(`M${x} ${y} L${x + step} ${y} L${x + step} ${y + step} L${x} ${y + step}Z`, 1, 32 + ((i * 37) % 74));
});
const original = [
	{ id: "butterfly", title: "Butterfly gardens", parts: butterfly },
	{ id: "kitten", title: "Purring softly", parts: cat },
	{ id: "plant", title: "Little sprout", parts: plant },
	{ id: "lotus", title: "Lotus mandala", parts: mandala },
	{ id: "sun", title: "Solar mandala", parts: sun },
	{ id: "moon", title: "Mooncap cottage", parts: fantasy },
];
export const books: { title: string; sheets: { id: string; title: string; parts: Part[]; preview?: number[] }[] }[] = [
	...collections,
	{ title: "Ocean friends", sheets: ocean },
	{ title: "Paper garden", sheets: original },
];
// Keep the original first page and gallery IDs independent of display order.
export const illustrations = [...original, ...ocean, ...collections.flatMap((book) => book.sheets)];
export const studios = [
	{ id: "pixel", title: "Pixel art", parts: grid },
	{ id: "blank", title: "Blank canvas", parts: [part("M0 0 L1000 0 L1000 1000 L0 1000Z", 0, 0)] },
];

export const pages = [...illustrations, ...studios];
