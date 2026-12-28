import { FINISH, glossy } from "@jade/gloss";
import * as T from "three";

export interface Look {
	skin: number;
	clothes: number;
	hat: number;
	glasses: number;
	arms: number;
	legs: number;
	action: "idle" | "dance" | "sleep" | "feed" | "wash" | "play";
	age: number;
}

const grape = 0x462257,
	pink = 0xf63698,
	blush = 0xff99ce,
	violet = 0x8452ec,
	lilac = 0xc29dff,
	mint = 0x51d5ca,
	pearl = 0xfff6ff,
	gold = 0xffba56;

type Anchor = (x: number, y: number, target: T.Vector3) => void;

// Each piece lives in its own local pivot. The pivots sample the same surface as
// the face each frame, including the recovery after releasing a stretch.
export function createWardrobe(scene: T.Group, signal: AbortSignal) {
	const root = new T.Group();
	scene.add(root);
	const materials = new Map<number, T.MeshPhongMaterial>();
	const ball = new T.SphereGeometry(1, 24, 16);
	const geometry = new Set<T.BufferGeometry>();
	function shape(parent: T.Group, g: T.BufferGeometry, colour: number, x: number, y: number, z: number) {
		let m = materials.get(colour);
		if (!m) {
			m = glossy(new T.MeshPhongMaterial({ color: colour, specular: 0x666074, shininess: 32 }), FINISH.wet);
			materials.set(colour, m);
		}
		geometry.add(g);
		const mesh = new T.Mesh(g, m);
		mesh.position.set(x, y, z);
		parent.add(mesh);
		return mesh;
	}
	function puff(parent: T.Group, c: number, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
		const m = shape(parent, ball, c, x, y, z);
		m.scale.set(w, h, d);
		m.rotation.z = tilt;
	}
	function piping(parent: T.Group, c: number, r: number, points: number[][], closed = false) {
		const curve = new T.CatmullRomCurve3(
			points.map((p) => new T.Vector3(...p)),
			closed,
		);
		shape(parent, new T.TubeGeometry(curve, Math.max(14, points.length * 2), r, 9, closed), c, 0, 0, 0);
	}
	function group(parent: T.Group) {
		const g = new T.Group();
		parent.add(g);
		return g;
	}
	function mirror(parent: T.Group, make: (part: T.Group) => void) {
		const right = group(parent);
		make(right);
		const left = right.clone();
		left.scale.x = -1;
		parent.add(left);
		return [left, right] as const;
	}
	function hat(index: number) {
		const g = group(root);
		if (index === 1) {
			const outline = new T.Shape();
			outline.moveTo(-47, 0);
			for (const [x, y] of [
				[-57, 48],
				[-25, 27],
				[0, 70],
				[25, 27],
				[57, 48],
				[47, 0],
			] as const)
				outline.lineTo(x, y);
			outline.quadraticCurveTo(0, -9, -47, 0);
			const metal = new T.ExtrudeGeometry(outline, { depth: 12, bevelSize: 3, bevelThickness: 4, bevelSegments: 4 });
			shape(g, metal, gold, 0, 0, 0);
			puff(g, gold, 0, 2, 10, 56, 10, 15);
			puff(g, pearl, 0, 71, 6, 9, 9, 9);
			puff(g, blush, 0, 27, 15, 13, 16, 6);
			puff(g, pink, 0, 27, 19, 10, 13, 5);
			mirror(g, (p) => {
				puff(p, pearl, 57, 48, 6, 8, 8, 8);
				puff(p, violet, 34, 18, 16, 6, 7, 5);
				puff(p, pearl, 22, 2, 24, 4, 4, 4);
			});
		} else if (index === 2) {
			shape(g, new T.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), violet, 0, 6, 0).scale.set(74, 60, 54);
			puff(g, blush, 0, 72, 0, 22, 22, 22);
			puff(g, pearl, -7, 79, 18, 6, 5, 2);
			for (let i = -2; i <= 2; i++) {
				const x = i * 22;
				piping(g, lilac, 2, [
					[x, 13, 54 * Math.sqrt(1 - (x / 74) ** 2)],
					[x * 0.78, 36, 46 * Math.sqrt(1 - (x / 74) ** 2)],
					[x * 0.28, 61, 19],
				]);
			}
			puff(g, lilac, 0, 5, 17, 82, 18, 59);
			puff(g, pink, 0, 4, 75, 13, 13, 4);
			puff(g, pearl, 0, 4, 79, 7, 7, 3);
		} else {
			mirror(g, (p) => {
				puff(p, pink, 36, 16, 0, 37, 28, 19, 0.34);
				puff(p, blush, 49, 33, 13, 12, 4, 4, 0.29);
				puff(p, 0xb51a78, 28, 13, 14, 19, 6, 6, 0.18);
				puff(p, pink, 30, -4, 0, 36, 11, 9, -0.54);
			});
			puff(g, blush, 0, 10, 17, 19, 23, 17);
			puff(g, pearl, -5, 20, 31, 5, 4, 3);
		}
		return g;
	}
	function eyewear(index: number) {
		const g = group(root);
		const c = index === 1 ? grape : index === 2 ? pink : 0x211831;
		piping(g, c, 4, [
			[-21, 12, 0],
			[0, 17, 0],
			[21, 12, 0],
		]);
		mirror(g, (p) => {
			const rim: number[][] = [];
			if (index === 2) {
				for (let i = 0; i < 36; i++) {
					const t = (i * Math.PI) / 18;
					rim.push([
						55 + 40 * Math.sin(t) ** 3,
						7 + 2.23 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
						0,
					]);
				}
			} else {
				for (let i = 0; i < 32; i++) {
					const t = (i * Math.PI) / 16;
					rim.push([55 + 39 * Math.cos(t), (index === 3 ? 30 : 39) * Math.sin(t), 0]);
				}
			}
			if (index === 3) {
				puff(p, 0x271f52, 55, 0, 0, 39, 30, 7);
				puff(p, 0xa789f5, 53, 3, 7, 5, 23, 1, -0.65);
				puff(p, 0x79e8fa, 68, -1, 7, 2.5, 16, 1, -0.65);
			}
			piping(p, c, 5, rim, true);
			if (index === 1)
				piping(p, lilac, 1.6, [
					[36, 34, 5],
					[52, 39, 5],
					[64, 38, 5],
				]);
			piping(p, c, 3, [
				[94, 9, 0],
				[109, 10, -13],
				[122, 11, -64],
			]);
			puff(p, index === 2 ? blush : gold, 95, 9, 2, 6, 6, 5);
		});
		return g;
	}
	function arm(p: T.Group, index: number) {
		puff(p, index === 3 ? mint : lilac, 21, -2, -6, 35, 13, 14);
		if (index === 1) {
			puff(p, pink, 58, 0, 2, 25, 22, 19);
			puff(p, pink, 52, 17, 1, 11, 15, 11, 0.4);
			puff(p, pearl, 36, 0, 3, 9, 21, 18);
			puff(p, blush, 65, 8, 18, 9, 4, 3, -0.3);
		} else if (index === 2) {
			puff(p, pearl, 54, 0, 0, 23, 23, 17);
			puff(p, blush, 48, 0, 15, 10, 12, 4);
			for (let i = -1; i <= 1; i++) {
				const x = 75 - Math.abs(i) * 6;
				puff(p, pearl, x, i * 16, 0, 12, 11, 11);
				puff(p, pink, x - 1, i * 15, 10, 5, 5, 2);
			}
		} else {
			puff(p, mint, 48, -4, 1, 35, 18, 14, -0.24);
			puff(p, mint, 54, 9, -2, 29, 14, 12, 0.28);
			puff(p, pearl, 54, 8, 11, 14, 3, 2, 0.26);
		}
	}
	function leg(p: T.Group, index: number) {
		puff(p, lilac, 0, -19, -8, 15, 31, 16);
		if (index === 1) {
			puff(p, pink, 0, -38, 0, 23, 26, 18);
			puff(p, pearl, 0, -25, 2, 28, 10, 21);
			puff(p, grape, 11, -63, 2, 34, 8, 21);
			puff(p, pink, 12, -51, 4, 32, 16, 23);
			puff(p, blush, 27, -46, 23, 8, 4, 4);
		} else if (index === 2) {
			puff(p, pearl, 0, -30, 1, 20, 22, 19);
			puff(p, violet, 9, -49, 5, 36, 20, 20);
			puff(p, pearl, 10, -62, 6, 38, 9, 22);
			puff(p, mint, 29, -49, 17, 15, 12, 8);
			for (const x of [-4, 5]) puff(p, pearl, x, -44, 25, 3, 10, 3, -0.42);
		} else {
			puff(p, blush, 5, -51, 0, 35, 19, 22);
			for (const x of [6, 26]) {
				puff(p, pearl, x, -27, 15, 7, 18, 7, (16 - x) * 0.03);
				puff(p, blush, x, -28, 20, 3, 11, 4, (16 - x) * 0.03);
			}
			puff(p, pearl, 16, -49, 16, 24, 18, 14);
			for (const x of [7, 25]) puff(p, grape, x, -48, 30, 2.6, 3.3, 2);
			puff(p, pink, 16, -53, 30, 3, 2, 2);
		}
	}
	const hats = [hat(1), hat(2), hat(3)];
	const frames = [eyewear(1), eyewear(2), eyewear(3)];
	const arms = [1, 2, 3].map((i) => mirror(root, (p) => arm(p, i)));
	const legs = [1, 2, 3].map((i) => mirror(root, (p) => leg(p, i)));
	const left = new T.Vector3(),
		right = new T.Vector3();
	signal.addEventListener(
		"abort",
		() => {
			for (const g of geometry) g.dispose();
			for (const m of materials.values()) m.dispose();
		},
		{ once: true },
	);
	return function pose(s: Look, visible: boolean, anchor: Anchor, beat: number, tilt: number, scale: number) {
		root.visible = visible;
		if (!visible) return;
		const wave = s.action === "dance" ? Math.sin(beat) : 0;
		for (let i = 0; i < 3; i++) {
			const top = hats[i]!,
				specs = frames[i]!;
			top.visible = s.hat === i + 1;
			specs.visible = s.glasses === i + 1;
			if (top.visible) {
				anchor(i === 2 ? 0.51 : 0.18, i === 2 ? 0.805 : 0.91, top.position);
				top.position.z = 85;
				top.rotation.z = tilt - (i === 2 ? 0.35 : 0.16) + wave * 0.09;
				top.scale.setScalar(scale);
			}
			if (specs.visible) {
				anchor(-0.301, 0.035, left);
				anchor(0.301, 0.035, right);
				specs.position.lerpVectors(left, right, 0.5);
				specs.position.z = Math.max(left.z, right.z) + 17;
				specs.rotation.z = Math.atan2(right.y - left.y, right.x - left.x);
				const span = Math.hypot(right.x - left.x, right.y - left.y) / 110;
				specs.scale.set(span, Math.sqrt(span * scale), 1);
			}
			for (let j = 0; j < 2; j++) {
				const side = j === 0 ? -1 : 1;
				const hand = arms[i]![j]!,
					foot = legs[i]![j]!;
				hand.visible = s.arms === i + 1;
				foot.visible = s.legs === i + 1;
				if (hand.visible) {
					anchor(side * 0.9, -0.075, hand.position);
					hand.position.z = 47;
					hand.scale.set(side * scale, scale, scale);
					const lift =
						s.action === "dance"
							? 0.48 + side * wave * 0.93
							: s.action === "wash"
								? 1.2 + 0.6 * Math.sin(s.age * 13)
								: s.action === "play"
									? 1.0
									: s.action === "sleep"
										? -0.78
										: -0.36;
					hand.rotation.z = side * lift + tilt;
				}
				if (foot.visible) {
					anchor(side * 0.39, -0.82, foot.position);
					foot.position.z = 34;
					foot.scale.set(side * scale, scale, scale);
					foot.rotation.z = tilt + 0.15 * side + 0.53 * wave;
					if (s.action === "dance") foot.position.y += 13 * Math.max(0, side * wave);
				}
			}
		}
	};
}
