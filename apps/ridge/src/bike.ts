import * as T from "three";
import { axle, bar, bb, black, carbon, chrome, lime, Part, type Point, rubber, tau, violet, white } from "./parts.ts";

import { halfWheelbase as dropout } from "./ride.ts";

const gold = 0xf1a64a;

const steerSlope = 0.423;
const up = new T.Vector3(0, 1, 0);
const headAxis = new T.Vector3(0, 1, steerSlope).normalize();
const axlePoint = new T.Vector3(0, axle, -dropout);

function cable(part: Part, color: number, radius: number, ...points: Point[]) {
	const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
	part.add(new T.TubeGeometry(path, points.length * 3, radius, 5, false), color);
}

// The rims carry split race stripes, crossed spokes and a six-arm floating rotor.
function wheelPart() {
	const wheel = new Part();
	wheel.ring(rubber, 0.333, 0.035);
	wheel.ring(black, 0.293, 0.016);
	wheel.tube(black, [-0.074, 0, 0], [0.074, 0, 0], 0.024);
	wheel.ring(chrome, 0.097, 0.007, -0.05);
	for (const side of [-1, 1]) {
		wheel.tube(violet, [side * 0.03, 0, 0], [side * 0.037, 0, 0], 0.032);
		for (let j = 0; j < 3; j++) {
			const angle = (j * tau) / 3;
			wheel.ring(j === 0 ? white : lime, 0.295, 0.004, side * 0.016, 0.45, angle);
			wheel.ring(white, 0.295, 0.004, side * 0.016, 0.09, angle + 0.5);
			wheel.ring(0x79766f, 0.326, 0.0025, side * 0.035, 0.34, angle);
		}
	}
	for (let i = 0; i < 6; i++) {
		const a = (i * tau) / 6;
		wheel.tube(
			chrome,
			[-0.05, 0.02 * Math.cos(a), 0.02 * Math.sin(a)],
			[-0.05, 0.095 * Math.cos(a + 0.31), 0.095 * Math.sin(a + 0.31)],
			0.007,
		);
		wheel.tube(
			black,
			[-0.059, 0.08 * Math.cos(a + 0.24), 0.08 * Math.sin(a + 0.24)],
			[-0.04, 0.08 * Math.cos(a + 0.24), 0.08 * Math.sin(a + 0.24)],
			0.006,
		);
	}
	for (let i = 0; i < 32; i++) {
		const a = (i * tau) / 32;
		const side = i % 2 ? 1 : -1;
		const lacing = a + (i % 4 < 2 ? 0.49 : -0.49);
		wheel.tube(
			0x555568,
			[side * 0.037, 0.024 * Math.cos(lacing), 0.024 * Math.sin(lacing)],
			[0, 0.282 * Math.cos(a), 0.282 * Math.sin(a)],
			0.0017,
		);
		for (const s of [-1, 1]) {
			wheel.box(black, [0.026 * s, 0.355 * Math.cos(a), 0.355 * Math.sin(a)], 0.017, 0.019, 0.032, 0, a);
			const b = a + 0.09;
			wheel.add(
				new T.BoxGeometry(0.022, 0.014, 0.022)
					.rotateY(0.42 * s)
					.translate(s * 0.01, 0.364, 0)
					.rotateX(b),
				0x16161b,
			);
		}
	}
	return wheel;
}

function framePart() {
	const f = new Part();
	const seat: Point = [0, 0.737, 0.202],
		crown: Point = [0, 0.888, -0.386];
	// Hydroformed tube with black impact protection below and angled team graphics.
	const axis = new T.Vector3(...crown).sub(new T.Vector3(...bb));
	const length = axis.length(),
		orientation = new T.Quaternion().setFromUnitVectors(up, axis.normalize());
	function downtube(color: number, a: number, b: number, r: number, t: number) {
		f.add(
			new T.CylinderGeometry(t, r, (b - a) * length, 8, 1, false, Math.PI / 8)
				.scale(0.84, 1, 1)
				.translate(0, ((a + b) * length) / 2, 0)
				.applyQuaternion(orientation)
				.translate(...bb),
			color,
		);
	}
	downtube(carbon, 0, 0.21, 0.046, 0.054);
	downtube(lime, 0.21, 0.3, 0.054, 0.056);
	downtube(black, 0.3, 0.69, 0.056, 0.059);
	downtube(white, 0.69, 0.73, 0.059, 0.06);
	downtube(lime, 0.73, 1, 0.06, 0.068);
	for (const s of [-1, 1]) {
		for (let j = 0; j < 3; j++) {
			f.add(
				new T.BoxGeometry(0.003, 0.028, 0.079)
					.rotateX(-0.48)
					.translate(0.045 * s, length * (0.586 - j * 0.078), 0)
					.applyQuaternion(orientation)
					.translate(...bb),
				j === 0 ? white : lime,
			);
		}
	}
	f.tube(lime, [0, 0.834, -0.405], [0, 0.972, -0.35], 0.056, 0.038);
	f.tube(lime, seat, [0, 0.913, -0.245], 0.021, 0.032);
	f.oval(lime, [0, 0.913, -0.245], 0.032, 0.032, 0.032);
	// Upper shock clevis and seat tube brace.
	for (const side of [-1, 1]) {
		const x = side * 0.027;
		f.tube(carbon, [x, 0.801, -0.123], [x * 0.38, 0.894, -0.206], 0.021, 0.028);
		f.tube(carbon, [x, 0.801, -0.123], [x * 0.38, 0.842, -0.065], 0.021, 0.023);
		f.tube(chrome, [0, 0.801, -0.123], [x * 1.87, 0.801, -0.123], 0.015);
		f.tube(violet, [x * 1.87, 0.801, -0.123], [x * 1.95, 0.801, -0.123], 0.008);
	}

	f.tube(lime, [0, 0.913, -0.245], [0, 0.925, -0.37], 0.032, 0.051);
	f.tube(black, bb, seat, 0.038, 0.022);
	f.tube(black, seat, [0, 0.825, 0.226], 0.018);
	f.tube(violet, [0, 0.725, 0.2], [0, 0.745, 0.204], 0.029);
	f.oval(black, [0, 0.842, 0.221], 0.065, 0.024, 0.148);
	f.oval(carbon, [0, 0.851, 0.287], 0.074, 0.019, 0.082);
	f.tube(black, [-0.072, 0.36, 0.14], [0.072, 0.36, 0.14], 0.045);
	for (const s of [-1, 1]) {
		f.tube(black, [s * 0.04, 0.824, 0.182], [s * 0.04, 0.817, 0.304], 0.007);
		f.tube(lime, [s * 0.04, 0.849, 0.312], [s * 0.04, 0.851, 0.363], 0.006);
	}
	return f;
}

function chainring() {
	const f = new Part();
	f.ring(black, 0.082, 0.012, 0.071);
	f.pieces.at(-1)?.translate(...bb);
	for (let i = 0; i < 5; i++) {
		const a = (i * tau) / 5;
		const y = bb[1] + Math.cos(a) * 0.077,
			z = bb[2] + Math.sin(a) * 0.077;
		f.tube(black, [0.067, bb[1], bb[2]], [0.067, y, z], 0.018, 0.01);
		f.tube(chrome, [0.076, y, z], [0.083, y, z], 0.005);
	}
	for (const g of f.pieces) g.translate(-bb[0], -bb[1], -bb[2]);
	return f;
}

function cockpit() {
	const f = new Part();
	f.tube(black, [-0.405, bar[1], bar[2]], [0.405, bar[1], bar[2]], 0.015);
	for (const s of [-1, 1]) {
		const x = s * 0.071;
		const fork = (y: number): Point => [x, y, -dropout + (y - axle) * steerSlope];
		f.tube(gold, fork(0.658), fork(0.83), 0.021);
		f.tube(black, fork(0.82), fork(1), 0.026);
		f.tube(carbon, fork(0.834), [0, 0.834, -0.403], 0.032);
		f.tube(black, fork(0.984), bar, 0.027);
		f.tube(violet, fork(0.997), fork(1.016), 0.024);
		f.tube(chrome, fork(1.016), fork(1.02), 0.013);
		f.tube(violet, [s * 0.28, 1.02, -0.4], [s * 0.41, 1.02, -0.4], 0.021);
		f.tube(black, [s * 0.254, 1.02, -0.4], [s * 0.279, 1.02, -0.4], 0.023);
		f.tube(lime, [s * 0.401, 1.02, -0.4], [s * 0.413, 1.02, -0.4], 0.023);
		f.tube(carbon, [s * 0.258, 1.02, -0.4], [s * 0.243, 1.01, -0.451], 0.012);
		f.tube(chrome, [s * 0.243, 1.01, -0.451], [s * 0.352, 1.008, -0.47], 0.007);
		cable(
			f,
			black,
			0.005,
			[s * 0.243, 1.01, -0.451],
			[s * 0.18, 0.991, -0.539],
			[s * 0.09, 0.868, -0.579],
			[-s * 0.078, 0.792, -0.515],
			[-s * 0.064, 0.743, -0.45],
		);
	}
	cable(f, black, 0.005, [-0.064, 0.743, -0.45], [-0.082, 0.55, -0.502], [-0.074, 0.448, -0.557]);
	return f;
}

function forkPart() {
	const f = new Part();
	for (const s of [-1, 1]) {
		const point = (y: number): Point => [s * 0.071, y, -dropout + (y - axle) * steerSlope];
		f.tube(black, point(axle), point(0.699), 0.027, 0.032);
		f.tube(lime, point(0.452), point(0.576), 0.031);
		f.tube(black, point(0.502), point(0.539), 0.032);
		f.tube(white, point(0.549), point(0.56), 0.032);
		f.tube(violet, point(0.683), point(0.697), 0.034);
		f.tube(black, point(0.697), point(0.708), 0.034);
		f.tube(chrome, [0, axle, -dropout], [s * 0.099, axle, -dropout], 0.012);
	}
	f.box(black, [-0.055, 0.441, -0.55], 0.039, 0.046, 0.064, 0, 0.69);
	cable(
		f,
		black,
		0.014,
		[-0.071, 0.68, -0.478],
		[-0.058, 0.736, -0.502],
		[0, 0.766, -0.521],
		[0.058, 0.736, -0.502],
		[0.071, 0.68, -0.478],
	);
	return f;
}

// Concentric bottom-bracket pivot keeps chain length fixed throughout travel.
function swingArmPart() {
	const f = new Part();
	for (const s of [-1, 1]) {
		const rear: Point = [s * 0.08, axle, dropout];
		f.tube(black, rear, [s * 0.054, 0.36, 0.14], 0.016, 0.027);
		f.tube(lime, rear, [s * 0.054, 0.558, 0.207], 0.014, 0.025);
		for (const u of [0.56, 0.64, 0.72]) {
			const point = (t: number): Point => [s * (0.08 - 0.026 * t), axle + 0.188 * t, dropout - 0.398 * t];
			f.tube(u === 0.56 ? white : black, point(u), point(u + 0.055), 0.016 + 0.011 * u);
		}
		f.tube(carbon, [s * 0.054, 0.558, 0.207], [s * 0.054, 0.36, 0.14], 0.024, 0.029);
		f.tube(chrome, [0, 0.558, 0.207], [s * 0.082, 0.558, 0.207], 0.014);
		f.tube(violet, [s * 0.081, 0.558, 0.207], [s * 0.086, 0.558, 0.207], 0.009);
		f.tube(chrome, [0, axle, dropout], [s * 0.099, axle, dropout], 0.012);
	}
	f.box(black, [-0.054, 0.426, 0.535], 0.038, 0.042, 0.066, 0, -0.54);
	for (let i = 0; i < 6; i++) {
		const r = 0.077 - i * 0.008;
		f.tube(i % 2 ? chrome : carbon, [0.036 + i * 0.006, axle, dropout], [0.042 + i * 0.006, axle, dropout], r);
	}
	f.tube(carbon, [0.067, 0.444, 0.14], [0.067, 0.407, 0.605], 0.006);
	f.tube(carbon, [0.067, 0.276, 0.14], [0.067, 0.234, 0.565], 0.006);
	f.tube(black, [0.073, 0.354, 0.607], [0.073, 0.25, 0.565], 0.016);
	f.tube(chrome, [0.061, 0.252, 0.565], [0.078, 0.252, 0.565], 0.023);
	f.tube(black, [0.067, 0.253, 0.57], [0.067, 0.367, 0.642], 0.007);
	for (const g of f.pieces) g.translate(-bb[0], -bb[1], -bb[2]);
	return f;
}

function shockPart() {
	const f = new Part();
	f.tube(chrome, [0, 0, 0], [0, 1, 0], 0.014);
	f.tube(black, [0, 0.305, 0], [0, 0.89, 0], 0.023);
	for (const y of [0.215, 0.83]) f.tube(black, [0, y, 0], [0, y + 0.047, 0], 0.046);
	f.tube(gold, [0, 0.165, 0], [0, 0.217, 0], 0.034);
	f.tube(carbon, [0, 0.89, 0], [0, 0.948, 0], 0.031);
	const spring = Array.from({ length: 113 }, (_, i) => {
		const angle = (i * tau) / 14;
		return new T.Vector3(Math.cos(angle) * 0.036, 0.26 + (i * 0.57) / 112, Math.sin(angle) * 0.036);
	});
	f.add(new T.TubeGeometry(new T.CatmullRomCurve3(spring), 112, 0.007, 6, false), violet);
	return f;
}

// Race plate follows the crowns. Tilt it back so the print reads from above.
function racePlate(parent: T.Group, decal: T.Texture, paint: T.Material) {
	const plate = new T.Group();
	plate.position.set(0, 0.943, -0.505);
	plate.rotation.x = 0.36;
	parent.add(plate);
	const mount = new Part();
	mount.box(black, [0, 0, 0], 0.193, 0.186, 0.014);
	mount.box(violet, [0, -0.085, -0.008], 0.191, 0.009, 0.003);
	for (const s of [-1, 1]) {
		mount.tube(black, [s * 0.073, 0, 0], [s * 0.073, 0, 0.136], 0.009);
		for (const h of [-0.072, 0.072]) mount.tube(chrome, [s * 0.084, h, 0], [s * 0.084, h, -0.011], 0.005);
	}
	mount.bake(plate, paint);
	const print = new T.Mesh(new T.PlaneGeometry(0.157, 0.157), new T.MeshStandardMaterial({ map: decal, roughness: 0.46 }));
	print.position.z = -0.008;
	print.rotation.y = Math.PI;
	plate.add(print);
}

export function makeBike(body: T.Group, decal?: T.Texture) {
	const paint = new T.MeshPhysicalMaterial({
		vertexColors: true,
		roughness: 0.34,
		metalness: 0.18,
		clearcoat: 0.49,
		clearcoatRoughness: 0.27,
	});
	const tire = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
	const alloy = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.44 });
	const steering = new T.Group();
	body.add(steering);
	const rear = wheelPart().bake(body, tire),
		front = rear.clone();
	steering.add(front);
	framePart().bake(body, paint);
	cockpit().bake(steering, paint);
	if (decal) racePlate(steering, decal, paint);
	const drive = chainring().bake(body, alloy);
	drive.position.set(...bb);
	const fork = forkPart().bake(steering, paint);
	const swing = swingArmPart().bake(body, paint);
	swing.position.set(...bb);
	const shock = shockPart().bake(body, alloy);
	const top = new T.Vector3(0, 0.801, -0.123),
		axis = new T.Vector3();
	const rearRadius = Math.hypot(dropout - bb[2], axle - bb[1]);
	const restAngle = Math.asin((axle - bb[1]) / rearRadius);
	function grip(side: number, position: T.Vector3) {
		return position
			.set(side * 0.348, bar[1] + 0.005, bar[2])
			.applyQuaternion(steering.quaternion)
			.add(steering.position);
	}
	function update(distance: number, compression: number, steer = 0, phase = 0, rearDistance = distance) {
		// Rotate around the raked head tube. The fork slides on this same axis.
		steering.quaternion.setFromAxisAngle(headAxis, -steer);
		steering.position.copy(axlePoint).applyQuaternion(steering.quaternion).negate().add(axlePoint);
		drive.rotation.x = phase;
		const travel = 0.065 * compression;
		fork.position.set(0, travel, steerSlope * travel);
		front.position.set(0, axle + travel, -dropout + fork.position.z);
		const angle = Math.asin((axle + travel - bb[1]) / rearRadius);
		swing.rotation.x = restAngle - angle;
		rear.position.set(0, axle + travel, bb[2] + Math.cos(angle) * rearRadius);
		front.rotation.x = -distance / axle;
		rear.rotation.x = -rearDistance / axle;
		shock.position
			.set(0, 0.558 - bb[1], 0.207 - bb[2])
			.applyQuaternion(swing.quaternion)
			.add(swing.position);
		axis.subVectors(top, shock.position);
		shock.scale.y = axis.length();
		shock.quaternion.setFromUnitVectors(up, axis.normalize());
		return travel;
	}
	update(0, 0);
	return { update, front, rear, shock, steering, grip, drive, fork };
}
