import * as T from "three";
import signs from "./assets/signs.webp?url";
import soil from "./assets/soil.webp?url";
import { deckHeight, deckLength, finish, type Ride, random } from "./ride.ts";
import { across, dropHalfWidth, dropOffset, groundAt, profile } from "./surface.ts";
import { terrainGeometry } from "./terrain.ts";
import { verge } from "./verge.ts";

type Trail = Ride["trail"];
type Point = [number, number, number];
const tau = Math.PI * 2;

function texture() {
	const map = new T.TextureLoader().load(soil);
	map.wrapS = map.wrapT = T.RepeatWrapping;
	map.colorSpace = T.SRGBColorSpace;
	map.anisotropy = 8;
	return map;
}

export function buildWorld(scene: T.Scene, t: Trail, software = false) {
	const rand = random(t.seed + 7);
	const snow = t.biome === "Snowline",
		autumn = t.biome === "Autumn";
	const desert = t.biome === "Sedona";
	const needles = autumn ? [0xbd5218, 0xd88828, 0x716331, 0x1e4c3a] : [0x154740, 0x205444, 0x30573b, 0x376747];
	const map = texture();
	if (software) map.anisotropy = 1;
	const earth = new T.MeshStandardMaterial({ map, vertexColors: true, side: T.DoubleSide });
	const matte = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide });
	const gates: { d: number; mesh: T.Mesh }[] = [];
	const atlas = new T.TextureLoader().load(signs);
	atlas.colorSpace = T.SRGBColorSpace;
	const boards = new T.MeshBasicMaterial({ map: atlas });
	const chunks: T.Group[] = [];
	const color = new T.Color();
	const ground = (d: number, x: number) => groundAt(t, d, x);
	for (let start = -48; start <= finish + 48; start += 48) {
		const group = new T.Group();
		chunks.push(group);
		scene.add(group);
		let pos: number[] = [],
			rgb: number[] = [];
		function tri(a: Point, b: Point, c: Point, tint: number, shade = 1) {
			color.setHex(tint).multiplyScalar(shade);
			for (const p of [a, b, c]) {
				pos.push(...p);
				rgb.push(color.r, color.g, color.b);
			}
		}
		function batch() {
			const geo = new T.BufferGeometry();
			geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
			geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));

			geo.computeVertexNormals();
			const mesh = new T.Mesh(geo, matte);
			mesh.castShadow = true;
			mesh.receiveShadow = true;
			group.add(mesh);
			pos = [];
			rgb = [];
			return mesh;
		}
		const terrain = new T.Mesh(terrainGeometry(t, start), earth);
		terrain.receiveShadow = true;
		group.add(terrain);
		function ring(x: number, y: number, z: number, r: number, n: number, rough = 0): Point[] {
			return Array.from({ length: n }, (_, i) => {
				const angle = (i * tau) / n,
					rad = r * (1 + rough * (rand() - 0.5));
				return [x + Math.cos(angle) * rad, y + rough * rand() * r * 0.5, z + Math.sin(angle) * rad];
			});
		}
		function join(a: Point[], b: Point[], tint: number) {
			for (let i = 0; i < a.length; i++) {
				const j = (i + 1) % a.length;
				tri(a[i]!, b[i]!, a[j]!, tint, 0.8 + rand() * 0.26);
				tri(a[j]!, b[i]!, b[j]!, tint);
			}
		}
		function pole(x: number, y: number, z: number, r: number, h: number, tint: number) {
			join(ring(x, y, z, r, 6), ring(x, y + h, z, r * 0.85, 6), tint);
		}
		for (let i = 0; i < (desert ? 0 : start < 192 ? 103 : start < 390 ? 37 : 24); i++) {
			const d = start + rand() * 48,
				off = (rand() < 0.5 ? -1 : 1) * (3.95 + rand() * 23);
			if (d < 2 && Math.abs(off) < 6) continue;
			if (d > 588 && d < 617 && off < 0 && off > -14) continue;
			if (Math.abs(off) < 13 && Math.sin(d * 0.09 + Math.sign(off)) < -0.24) continue;
			const x = t.x(d) + off,
				y = ground(d, off) - 0.6,
				z = -d,
				h = Math.min(3 + rand() ** 2 * 11, Math.abs(off) * 1.32);
			pole(x, y, z, h * 0.022, h * 0.83, 0x573926);
			const pine = needles[Math.floor(rand() * 4)]!;
			if (autumn && pine !== 0x1e4c3a) {
				// Stagger two crowns on a shared trunk, with lighter leaves at the tips.
				for (const side of [-1, 1]) {
					const u = x + side * h * 0.087,
						v = y + h * (side === 1 ? 0.64 : 0.51);
					const lower = ring(u, v - h * 0.19, z, h * 0.085, 8, 0.45);
					const crown = ring(u, v, z, h * 0.17, 8, 0.54);
					const upper = ring(u, v + h * 0.2, z, h * 0.12, 8, 0.42);
					join(lower, crown, 0x89381c);
					join(crown, upper, pine);
					for (let j = 0; j < 8; j++) tri(upper[j]!, [u, v + h * 0.32, z], upper[(j + 1) % 8]!, pine, 1.35);
				}
				continue;
			}
			for (let l = 0; l < 6; l++) {
				const base = y + h * (0.18 + l * 0.12),
					r = h * (0.21 - l * 0.024);
				const skirt = ring(x, base, z, r, 12, 0.65);
				for (let k = 0; k < 12; k++) {
					const p = skirt[k]!;
					if (k % 2) {
						p[1] -= r * 0.42;
						p[0] = x + (p[0] - x) * 1.21;
						p[2] = z + (p[2] - z) * 1.21;
					} else {
						p[0] = x + (p[0] - x) * 0.65;
						p[2] = z + (p[2] - z) * 0.65;
					}
				}
				for (let k = 0; k < 12; k++)
					tri(
						skirt[k]!,
						[x, base + h * 0.31, z],
						skirt[(k + 1) % 12]!,
						snow && l > 1 && k % 4 !== 0 ? 0xc4d9e2 : pine,
						0.6 + l * 0.14 + rand() * 0.35,
					);
			}
		}
		// Strata above the trail, with sightlines open on the valley side.
		if (desert || start === 192 || start === 240 || start === 288 || start === 336) {
			for (let i = 0; i < 8; i++) {
				const d = start + i * 6,
					off = (profile(t, d).ground(5) > profile(t, d).ground(-5) ? 1 : -1) * (12 + rand() * 6);
				const x = t.x(d) + off,
					y = ground(d, off) - 8,
					h = desert ? 10 + rand() * 13 : 9 + rand() * 8;
				let last = ring(x, y, -d, 8, 9, 0.18);
				for (let k = 1; k <= 9; k++) {
					const r = (8 - k * 0.49) * (k % 3 === 0 ? 0.87 : 1);
					const next = ring(x, y + (h * k) / 9, -d, r, 9, 0.14);
					join(last, next, desert ? [0xa34324, 0xd16a3c, 0xe58e59][k % 3]! : snow ? 0xa0bacc : 0x675b52);
					last = next;
				}
				for (let k = 0; k < 9; k++) tri(last[k]!, [x, y + h, -d], last[(k + 1) % 9]!, desert ? 0xed9858 : 0xbdbab4);
			}
		}
		if (desert)
			for (let j = 0; j < 36; j++) {
				const d = start + rand() * 48,
					off = (rand() < 0.5 ? -1 : 1) * (2.95 + rand() * 6);
				if (d < 1 && Math.abs(off) < 5) continue;
				const x = t.x(d) + off,
					y = ground(d, off);
				for (let i = -1; i <= 1; i++) {
					const u = x + i * 0.22,
						v = y + 0.25 + rand() * 0.55;
					join(ring(x, y - 0.15, -d, 0.09, 6), ring(u, v, -d, 0.19, 6), 0x4a6941);
					join(ring(u, v, -d, 0.19, 6), ring(u, v + 0.24, -d, 0.045, 6), 0x81a052);
				}
			}
		verge(t, start, tri);
		// Embedded chips at the edges, larger outcrops clear of the wheels.
		for (let i = 0; i < 175; i++) {
			const d = start + rand() * 48,
				side = rand() < 0.5 ? -1 : 1;
			const { line, left, right, ground: height, split, alternate, half } = profile(t, d);
			const off = line + side * ((side < 0 ? left : right) * 0.69 + rand() ** 2 * 6);
			if (split > 0.22 && Math.abs(off - alternate) < half + 0.12) continue;
			if (d < 1 && Math.abs(off) < 4.5) continue;
			const x = t.x(d) + off,
				y = height(off),
				z = -d;
			const r =
				Math.abs(off) < 2.65
					? 0.025 + rand() ** 2 * (Math.abs(off - line) < 0.8 ? 0.046 : 0.15)
					: Math.min(0.16 + rand() ** 3 * 1.6, (Math.abs(off) - 2.3) * 0.55);
			const stone = desert ? 0xc45a2d : snow ? 0x869aa0 : rand() < 0.5 ? 0x73645a : 0x998572;
			const mid = ring(x, y - r * (Math.abs(off) > 2.6 ? 1.45 : 0.38), z, r, 6, 0.52);
			const cap = ring(x + 0.16 * r, y + 0.32 * r, z, r * 0.68, 6, 0.42);
			join(mid, cap, stone);
			for (let j = 0; j < 6; j++) tri(cap[j]!, [x, y + 0.51 * r, z], cap[(j + 1) % 6]!, snow ? 0xd4e6ef : stone, 1.08);
		}
		for (let i = 0; i < (snow ? 240 : desert ? 490 : 1560); i++) {
			const d = start + 48 * rand(),
				side = rand() > 0.5 ? 1 : -1;
			const { line, left, right, ground: height, split, alternate, half } = profile(t, d);
			const margin = rand() ** 1.8 * 5 - 0.12;
			const off = line + side * ((side < 0 ? left : right) + margin);
			if (split > 0.22 && Math.abs(off - alternate) < half + 0.12) continue;
			if (d < 1 && Math.abs(off) < 4.5) continue;
			const x = t.x(d) + off,
				y = height(off) - 0.04,
				z = -d;
			const h = Math.min(1, 0.34 + Math.max(0, margin)) * (0.21 + rand() * 0.39);
			const tint = desert ? 0x809452 : snow ? 0x758471 : autumn ? (rand() < 0.5 ? 0xcb541f : 0xdb9133) : rand() < 0.4 ? 0x526b28 : 0x9fb33f;
			for (let j = -1; j <= 1; j++)
				tri(
					[x - 0.04, y, z],
					[x + 0.045, y, z + 0.06],
					[x + j * h * 0.58, y + h * (0.7 + rand() * 0.4), z + rand() * 0.16],
					tint,
					0.7 + rand() * 0.6,
				);
			if (autumn && i % 3 === 0) {
				const u = line + side * rand() * 1.1,
					v = height(u) + 0.024,
					w = t.x(d) + u;
				tri([w - 0.07, v, z], [w + 0.08, v + 0.01, z + 0.04], [w, v + 0.025, z - 0.09], tint);
			}
		}
		// Shallow, tapering roots exposed by erosion along the inside of a bend.
		if (!snow && !desert)
			for (let i = 0; i < 6; i++) {
				const d = start + rand() * 48,
					side = rand() < 0.5 ? -1 : 1;
				const { line, left, right, split } = profile(t, d);
				if (d < 3 || split > 0) continue;
				const tip = side * (side < 0 ? left : right);
				// Fork the thinner ends and sink them into the edge of the rut.
				for (const fork of [0, 1]) {
					const root = (k: number, s: number): Point => {
						const taper = (1 - k / 9) * (fork ? 0.62 : 1);
						const u = d + 0.065 * k + 0.055 * Math.sin(k * 1.65) + s * 0.092 * taper - fork * (k - 3) * 0.115;
						const off = line + tip * (1.67 - k * 0.17 + fork * (k - 3) * 0.04);
						return [t.x(u) + off, ground(u, off) + (s === 0 ? 0.13 : -0.045) * taper, -u];
					};
					for (let k = fork ? 3 : 0; k < 8; k++)
						for (const s of [-1, 1]) {
							const tint = s < 0 ? 0x492b1e : 0x946239;
							tri(root(k, s), root(k, 0), root(k + 1, s), tint);
							tri(root(k, 0), root(k + 1, s), root(k + 1, 0), tint);
						}
				}
			}
		function sign(d: number, side: number, id: number) {
			const x = t.x(d) + side * 2.68,
				y = ground(d, side * 2.68);
			pole(x, y - 0.2, -d, 0.049, 1.28, 0x16211d);
			const g = new T.PlaneGeometry(0.8, 0.8);
			const uv = g.getAttribute("uv");
			for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + (id % 2)) / 2, (uv.getY(i) + (id < 2 ? 1 : 0)) / 2);
			const board = new T.Mesh(g, boards);
			board.position.set(x, y + 1.28, -d);
			board.rotation.y = -Math.atan(t.slope(d));
			group.add(board);
		}
		// A pair of low striped markers frames the optional drop. Keep the
		// sightline to the easier trail clear at handlebar height.
		for (const drop of t.drops) {
			const { d, side } = drop;
			if (d < start || d >= start + 48) continue;
			// Double chevrons sit outside the tread. Use the existing vertex
			// batch so the sign and race tape add no textures or draw calls.
			const entry = d - 6;
			const outer = side * (dropOffset + dropHalfWidth + 0.38);
			const base = ground(entry, outer);
			const board = (u: number, v: number, z = 0): Point => [t.x(entry) + outer + u, base + v, -entry + z];
			const quad = (a: Point, b: Point, c: Point, e: Point, tint: number) => {
				tri(a, b, c, tint);
				tri(a, c, e, tint);
			};
			const ink = 0x101e21,
				lime = 0xc0ff04;
			quad(board(-0.045, -0.25), board(0.045, -0.25), board(0.045, 1), board(-0.045, 1), ink);
			quad(board(-0.38, 0.69), board(0.38, 0.69), board(0.38, 1.56), board(-0.38, 1.56), lime);
			for (const y of [1.1, 1.42])
				for (const x of [-0.3, 0.3]) {
					quad(board(0, y, 0.01), board(x, y - 0.18, 0.01), board(x, y - 0.35, 0.01), board(0, y - 0.17, 0.01), ink);
				}
			// Keep tape on the outside only, leaving the lower line open.
			const edge = (i: number, h: number): Point => {
				const u = d + 6 + i * 1.5;
				const offset = side * (dropOffset + 0.93);
				return [t.x(u) + offset, ground(u, offset) + h, -u];
			};
			for (let i = 0; i <= 9; i++) {
				if (i % 3 === 0) {
					const [x, y, z] = edge(i, 0);
					quad([x - 0.036, y - 0.2, z], [x + 0.036, y - 0.2, z], [x + 0.036, y + 0.7, z], [x - 0.036, y + 0.7, z], ink);
				}
				if (i === 9) break;
				const h = (j: number) => (j % 3 === 0 ? 0.62 : 0.53);
				quad(edge(i, h(i)), edge(i + 1, h(i + 1)), edge(i + 1, h(i + 1) - 0.14), edge(i, h(i) - 0.14), i % 3 === 1 ? ink : lime);
			}
			for (const s of [-1, 1]) {
				const off = side * dropOffset + s * (dropHalfWidth + 0.05);
				const x = t.x(d) + off,
					y = ground(d, off);
				pole(x, y - 0.14, -d, 0.055, 1.03, 0x202827);
				pole(x, y + 0.43, -d, 0.058, 0.42, 0xc0ff04);
				const corner: Point = [x + s * 0.3, y + 0.82, -d];
				tri([x, y + 0.54, -d], [x, y + 0.88, -d], corner, 0xc0ff04);
			}
			for (let j = 0; j < 8; j++) {
				const off = side * dropOffset + ((j - 3.5) * dropHalfWidth) / 4;
				const point = (u: number, x: number): Point => [t.x(u) + x, ground(u, x) + 0.03, -u];
				const a = point(d - 0.41, off - 0.066),
					b = point(d - 0.41, off + 0.066),
					c = point(d, off - 0.066),
					e = point(d, off + 0.066);
				const tint = j % 2 ? 0x21241f : 0xc0ff04;
				tri(a, b, c, tint);
				tri(c, b, e, tint);
			}
		}
		for (const f of t.features) {
			if (f.d >= start && f.d < start + 48) {
				if (pos.length) batch();
				for (const s of [-1, 1]) {
					const x = t.x(f.d) + across(f.x + s * 1.65),
						y = ground(f.d, across(f.x + s * 1.65)),
						z = -f.d;
					pole(x, y, z, 0.036, 2.17, 0x141c19);
					for (let i = 0; i < 10; i++) {
						const a = y + 0.47 + i * 0.17,
							b = a + 0.17,
							w = s * 0.43;
						const tint = i === 0 || i === 9 ? 0x101e21 : 0xc0ff04;
						tri([x, a, z], [x + w, a, z], [x, b, z], tint);
						tri([x, b, z], [x + w, a, z], [x + w, b, z], tint);
					}
					for (const h of [0.98, 1.52]) {
						tri([x + 0.38 * s, y + h - 0.21, z + 0.02], [x + 0.38 * s, y + h + 0.21, z + 0.02], [x + 0.08 * s, y + h, z + 0.02], 0x16211d);
					}
				}
				gates.push({ d: f.d, mesh: batch() });
			}
			const d = f.d + 30;
			if (d < start || d >= start + 48) continue;
			if (f.obstacle === "clear") continue;
			sign(d, Math.sign(f.side), f.obstacle === "ramp" ? 1 : 0);
			const cx = across(f.side * 1.35);
			if (f.obstacle === "ramp") {
				for (let j = 0; j < 15; j++) {
					const p = d - deckLength + j * 0.3;
					const v = (u: number, s: number): Point => [
						t.x(u) + cx + s * across(1.9),
						ground(u, cx + s * across(1.9)) + deckHeight(d - u),
						-u,
					];
					const a = v(p, -1),
						b = v(p, 1),
						c = v(p + 0.28, -1),
						e = v(p + 0.28, 1);
					const tint = j % 5 === 4 ? 0xd4ff12 : j % 2 ? 0x945330 : 0xb8753e;
					tri(a, b, c, tint);
					tri(c, b, e, tint);
					for (const [top, end] of [
						[a, c],
						[b, e],
					] as const) {
						const foot: Point = [top[0], ground(p, top[0] - t.x(p)), -p],
							toe: Point = [end[0], ground(p + 0.28, end[0] - t.x(p + 0.28)), -p - 0.28];
						tri(foot, top, end, 0x61311e);
						tri(foot, end, toe, 0x61311e);
					}
				}
			} else if (f.obstacle === "rock") {
				for (let i = -2; i <= 2; i++) {
					const o = cx + i * across(0.74),
						x = t.x(d) + o,
						y = ground(d, o);
					const rim = ring(x, y + 0.4, -d, 0.225, 7, 0.23);
					join(ring(x, y - 0.16, -d, 0.235, 7), rim, 0x413641);
					for (let j = 0; j < 7; j++) tri(rim[j]!, [x, y + 0.69, -d], rim[(j + 1) % 7]!, j % 2 ? 0xff5511 : 0x463541);
				}
			} else {
				const x = t.x(d) + cx;
				for (let j = 0; j < 12; j++) {
					const p = (s: number, k: number): Point => [
						x + s * across(1.9),
						ground(d, cx + s * across(1.9)) + 0.26 + 0.31 * Math.cos((k * tau) / 12),
						-d + 0.31 * Math.sin((k * tau) / 12),
					];
					const a = p(-1, j),
						b = p(1, j),
						c = p(-1, j + 1),
						e = p(1, j + 1);
					tri(a, b, c, 0x672e18);
					tri(b, c, e, 0x763920);
					for (const s of [-1, 1]) tri(p(s, j), p(s, j + 1), [x + s * across(1.9), ground(d, cx + s * across(1.9)) + 0.26, -d], 0xe4ad61);
				}
				for (let j = -3; j <= 3; j++) {
					const a = x + j * across(0.5),
						y = ground(d, cx + j * across(0.5)) + 0.26;
					tri([a - 0.1, y - 0.21, -d + 0.33], [a + 0.1, y - 0.21, -d + 0.33], [a + 0.08, y + 0.21, -d + 0.33], 0xff4308);
				}
			}
		}
		if (pos.length) batch();
	}
	const canvas = document.createElement("canvas");
	canvas.width = 768;
	canvas.height = 96;
	const ctx = canvas.getContext("2d")!;
	ctx.fillStyle = "#182126";
	ctx.fillRect(0, 0, 768, 96);
	ctx.fillStyle = "#ceff15";
	ctx.font = "italic 900 69px sans-serif";
	ctx.textAlign = "center";
	ctx.fillText("F I N I S H", 384, 73);
	for (let j = 0; j < 4; j++) for (let i = 0; i < 32; i++) if ((i < 6 || i > 25) && (i + j) % 2) ctx.fillRect(i * 24, j * 24, 24, 24);
	const flag = new T.CanvasTexture(canvas);
	flag.colorSpace = T.SRGBColorSpace;
	const banner = new T.Mesh(new T.PlaneGeometry(6, 0.75), new T.MeshBasicMaterial({ map: flag }));
	banner.position.set(t.x(finish), t.y(finish) + 4, -finish);
	const gantry = new T.Group();
	gantry.add(banner);
	scene.add(gantry);
	for (const s of [-1, 1]) {
		const post = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 5), new T.MeshStandardMaterial({ color: 0x19221c }));
		post.position.copy(banner.position);
		post.position.x += 2.94 * s;
		post.position.y -= 2;
		gantry.add(post);
	}
	return (d: number) => {
		gantry.visible = d < finish;
		for (const gate of gates) gate.mesh.visible = d < gate.d + 0.2;
		for (let i = 0; i < chunks.length; i++) chunks[i]!.visible = i * 48 - 48 < d + 120 && i * 48 > d - 9;
	};
}
