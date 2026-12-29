import * as T from "three";
import { toys } from "./workshop";

export const floors = ["deck", "wood", "grass", "ice", "tile"] as const;
export type Floor = (typeof floors)[number];
export function isFloor(value: unknown): value is Floor {
	return floors.some((style) => style === value);
}

// One seamless strip per finish, shared by the picker, platforms and deck lip.
// The floor has no specular pass, even on ice. Its bevel is painted into the edge.
function strip(style: Floor) {
	const canvas = document.createElement("canvas");
	canvas.width = 384;
	canvas.height = 64;
	const g = canvas.getContext("2d")!;
	function rect(color: string, x: number, y: number, w: number, h: number) {
		g.fillStyle = color;
		g.fillRect(x, y, w, h);
	}
	function triangle(color: string, x: number, y: number, w: number, h: number) {
		g.fillStyle = color;
		g.beginPath();
		g.moveTo(x, y);
		g.lineTo(x + w, y);
		g.lineTo(x + w * 0.3, y + h);
		g.fill();
	}
	switch (style) {
		case "deck":
			rect("#172330", 0, 0, 384, 64);
			rect("#647f92", 3, 0, 378, 17);
			rect("#070e17", 30, 23, 324, 33);
			rect("#81d8ef", 154, 34, 76, 10);
			rect("#f0ffff", 156, 36, 72, 4);
			g.transform(1, 0, 0.85, 1, 0, 0);
			for (const side of [0, 184]) for (let i = 0; i < 4; i++) rect("#d1ee54", 14 + side + i * 25, 24, 12, 31);
			break;
		case "wood":
			rect("#ae5631", 0, 0, 384, 64);
			for (let i = 0; i < 3; i++) {
				const x = i * 128;
				rect(["#db8744", "#bd6b39", "#cc7737"][i]!, x + 2, 0, 124, 64);
				g.strokeStyle = "#69311380";
				g.lineWidth = 3;
				for (let line = 0; line < 4; line++) {
					const y = 13 + line * 13;
					g.beginPath();
					g.moveTo(x + 5, y);
					g.bezierCurveTo(x + 45, y - 15, x + 76, y + 13, x + 122, y - 3);
					g.stroke();
				}
				rect("#693113", x, 0, 4, 64);
				for (const bolt of [14, 116]) rect("#66372a", x + bolt, 18, 5, 5);
			}
			break;
		case "grass":
			rect("#743f31", 0, 0, 384, 64);
			for (let i = 0; i < 24; i++) {
				const x = i * 16;
				rect(i % 3 ? "#a96740" : "#573128", x + 3, 35 + 14 * Math.sin(i * 4), 9, 7);
				rect("#205b38", x, 0, 16, 29 + 8 * Math.cos(i * 12));
				rect("#50ae45", x, 0, 16, 19 + 7 * Math.sin(i * 6));
				triangle("#99db52", x, 0, 16, 10 + 7 * Math.cos(i));
			}
			break;
		case "ice":
			rect("#518bbb", 0, 0, 384, 64);
			for (let i = 0; i < 6; i++) {
				const x = i * 64;
				triangle("#8ee7ec", x, 0, 64, 54 + 14 * Math.cos(i * 5));
				triangle("#cbffff", x, 0, 46, 34);
				triangle("#9af9ff66", x, 64, 64, -27);
			}
			break;
		case "tile":
			rect("#19192b", 0, 0, 384, 64);
			for (let i = 0; i < 12; i++) rect("#f1ebff", i * 32 + 1, (i % 2) * 32 + 1, 30, 30);
	}
	g.resetTransform();
	rect("#ffffff99", 0, 0, 384, 4);
	rect("#12152555", 0, 50, 384, 14);
	rect("#111322aa", 0, 60, 384, 4);
	return canvas;
}

const materials = new Map<Floor, T.MeshBasicMaterial>();
export function finish(style: Floor) {
	let material = materials.get(style);
	if (!material) {
		const map = new T.CanvasTexture(strip(style));
		map.colorSpace = T.SRGBColorSpace;
		map.wrapS = T.RepeatWrapping;
		material = new T.MeshBasicMaterial({ map });
		materials.set(style, material);
	}
	return material;
}

export function swatch(style: Floor) {
	const strip = finish(style).map!.image as HTMLCanvasElement;
	return `<img alt="" src="${strip.toDataURL()}">`;
}

const face = new T.PlaneGeometry(toys.floor[1], toys.floor[2]);
export function platform(style: Floor) {
	const group = new T.Group();
	group.add(new T.Mesh(face, finish(style)));
	return group;
}
