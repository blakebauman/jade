import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const scenery = { meadow: "Meadow", night: "Starry night", lagoon: "Lagoon", paper: "Plain paper" };
export type Backdrop = keyof typeof scenery;

export function setting(id: string): Backdrop {
	if (["turtle", "jellyfish", "whale"].includes(id)) return "lagoon";
	if (["owl", "moon", "planet", "rocket", "castle", "potion", "lantern", "crystal"].includes(id)) return "night";
	if (["butterfly", "kitten", "plant", "fox", "bear", "raccoon", "balloon", "kite", "daisy", "lotusbud"].includes(id)) return "meadow";
	return "paper";
}

// Coordinates are measured from the bottom left of the page. Merge all the
// cutouts into a single draw, keeping every sheet behind the painted pieces.
export function cutScene(kind: Exclude<Backdrop, "paper">) {
	const night = kind === "night",
		sea = kind === "lagoon";
	const cuts: T.BufferGeometry[] = [];
	function cut(path: T.Shape, z: number, color: string, top = color, depth = 3) {
		const geo = new T.ExtrudeGeometry(path, { depth, bevelEnabled: false, curveSegments: 12 });
		geo.translate(-500, -500, z - 24);
		const p = geo.getAttribute("position"),
			n = geo.getAttribute("normal");
		const low = new T.Color(color).convertLinearToSRGB(),
			high = new T.Color(top).convertLinearToSRGB();
		const rgb = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
		for (let i = 0; i < p.count; i++) {
			const c = low.clone().lerp(high, p.getY(i) / 1000 + 0.5);
			if (n.getZ(i) < 0.5) c.multiplyScalar(0.73 + 0.1 * n.getX(i));
			rgb.setXYZ(i, c.r, c.g, c.b);
		}
		geo.setAttribute("color", rgb);
		cuts.push(geo);
	}
	function disc(x: number, y: number, r: number, z: number, color: string, hole = 0) {
		const s = new T.Shape();
		s.absarc(x, y, r, 0, Math.PI * 2, false);
		if (hole) s.holes.push(new T.Path().absarc(x, y, hole, 0, Math.PI * 2, true));
		cut(s, z, color);
	}
	const card = new T.Shape();
	card.moveTo(0, 0);
	card.lineTo(1000, 0);
	card.lineTo(1000, 1000);
	card.lineTo(0, 1000);
	cut(card, -12, night ? "#caa7da" : sea ? "#439aa7" : "#fff5cc", night ? "#433c76" : sea ? "#d4f7ed" : "#a5deda", 12);
	if (night) {
		const moon = new T.Shape();
		moon.moveTo(525, 963);
		moon.bezierCurveTo(397, 996, 372, 818, 496, 806);
		moon.quadraticCurveTo(570, 800, 590, 870);
		moon.bezierCurveTo(503, 828, 454, 934, 525, 963);
		cut(moon, 5, "#fff1be");
	} else if (!sea) {
		disc(172, 855, 103, 1, "#ffedb0");
		disc(172, 855, 85, 5, "#ffcc72");
		for (const [x, y] of [
			[60, 733],
			[705, 807],
			[476, 894],
		] as const) {
			const cloud = new T.Shape();
			cloud.moveTo(x, y);
			cloud.bezierCurveTo(x - 41, y, x - 25, y + 57, x + 15, y + 44);
			cloud.bezierCurveTo(x + 24, y + 123, x + 130, y + 118, x + 137, y + 48);
			cloud.bezierCurveTo(x + 204, y + 76, x + 214, y, x + 174, y);
			cut(cloud, 9, "#fffaf0");
		}
	}
	for (const [x, y, r] of [
		[60, 647, 17],
		[317, 769, 14],
		[90, 377, 10],
		[908, 632, 24],
		[954, 731, 10],
		[392, 953, 15],
		[846, 923, 20],
		[740, 731, 9],
		[626, 800, 14],
		[320, 888, 8],
		[936, 440, 12],
		[80, 918, 10],
		[684, 959, 11],
		[928, 876, 8],
	] as const) {
		if (sea) {
			disc(x, y, r * 1.7, 4, "#effffd", r * 1.45);
			disc(x - r * 0.55, y + r * 0.62, r * 0.3, 5, "#ffffff");
		} else {
			const star = new T.Shape();
			star.moveTo(x, y + r * 1.5);
			for (const [dx, dy] of [
				[1, 0],
				[0, -1.5],
				[-1, 0],
				[0, 1.5],
			] as const)
				star.quadraticCurveTo(x, y, x + dx * r, y + dy * r);
			cut(star, 6, "#fffce2");
		}
	}
	const colors = night
		? ["#8272ae", "#584f90", "#393962", "#9182bb", "#6764a0"]
		: sea
			? ["#69bac0", "#439da9", "#276882", "#80d9ba", "#369b9a"]
			: ["#abdba5", "#78bd98", "#428e7d", "#cae78c", "#80be74"];
	for (let i = 0; i < 3; i++) {
		const bank = new T.Shape(),
			y = 254 - 78 * i;
		bank.moveTo(0, 0);
		bank.lineTo(0, y);
		bank.bezierCurveTo(365, y + (i === 1 ? 70 : -165), 554, y + (i === 1 ? -202 : 32), 1000, y - 33);
		bank.lineTo(1000, 0);
		cut(bank, 2 + 5 * i, colors[i]!);
	}
	for (const sign of [-1, 1]) {
		const x = 500 + sign * 382;
		for (let i = 0; i < 5; i++) {
			const leaf = new T.Shape(),
				a = (i - 2) * 0.48,
				dx = Math.sin(a) * sign * (i < 2 ? 182 : 90),
				dy = Math.cos(a) * (sea ? 277 : 196);
			leaf.moveTo(x, 46);
			leaf.quadraticCurveTo(x + dx * 0.3 - 42, 46 + dy * 0.7, x + dx, 46 + dy);
			leaf.quadraticCurveTo(x + dx * 0.65 + 51, 46 + dy * 0.43, x, 46);
			cut(leaf, 16 + i * 0.95, colors[3 + (i % 2)]!);
		}
		if (!sea)
			for (const [off, y, r] of [
				[-67, 65, 16],
				[45, 117, 11],
				[-148, 49, 9],
			] as const) {
				const cx = x + off * sign;
				for (let i = 0; i < 6; i++)
					disc(cx + Math.cos((i * Math.PI) / 3) * r * 1.75, y + Math.sin((i * Math.PI) / 3) * r * 1.75, r, 21, "#fff3ec");
				disc(cx, y, r * 1.23, 25, "#ffca68");
			}
	}
	return mergeGeometries(cuts);
}
