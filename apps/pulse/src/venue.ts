import { BufferGeometry, Float32BufferAttribute, RingGeometry, type ShaderMaterial } from "three";
import { Assembly } from "./rig.ts";

const tau = 2 * Math.PI;
function radial(b: Assembly, angle: number, r: number, z: number, w: number, h: number, f: number) {
	b.plate(Math.cos(angle) * r, Math.sin(angle) * r, z, w, h, 0.048, f, 0, angle);
}

// Vinyl Garden. A stamped platter with a milled lip, strobe marks and
// separate counter-rotating cue lamps. Shared by the left and right motors.
function turntable(material: ShaderMaterial) {
	const b = new Assembly();
	b.part(new RingGeometry(0.5, 2.58, 96), 10);
	b.ring(2.58, 0.05, 0, 0.66);
	b.ring(2.48, 0.018, 0.02, 11);
	b.arc(2.39, 0.15, 0.04, 12, 36, 0.9);
	b.arc(2.17, 0.033, 0.02, 11, 96, 0.65);
	b.ring(1.71, 0.027, 0.04, 0.7);
	b.arc(1.66, 0.11, 0.05, 11, 6, 0.95);
	for (let j = 0; j < 12; j++) {
		const angle = ((j + 0.5) * tau) / 12;
		radial(b, angle, 2.29, 0.09, 0.45, 0.084, 0.43);
		radial(b, angle, 2.27, 0.13, 0.23, 0.027, 11);
	}
	const shell = new Assembly();
	for (let j = 0; j < 24; j++) {
		const angle = (j * tau) / 24;
		radial(shell, angle, 2.74, 0, 0.27, 0.12, 0.49);
		radial(shell, angle, 2.74, 0.032, 0.145, 0.04, 12);
	}
	shell.arc(2.98, 0.16, 0, 0.32, 12, 0.975);
	shell.arc(2.96, 0.089, 0.016, 11, 12, 0.89);
	shell.arc(3.04, 0.035, 0.018, 14, 120, 0.63);
	return { core: b.build(material, "Grooved platter"), rim: shell.build(material, "Strobe drum") };
}

function warehouse(material: ShaderMaterial) {
	const b = new Assembly(),
		shell = new Assembly();
	// Braced frames with alternate depth, like two nested stage elevators.
	for (let j = 0; j < 4; j++) {
		const a = ((j + 0.5) * tau) / 4;
		radial(b, a, 1.89, 0, 0.34, 3.78, 0.29);
		radial(b, a, 1.89, 0.05, 0.25, 3.74, -1);
		radial(b, a, 1.79, 0.09, 0.045, 3.6, 11);
		radial(b, a, 2.14, 0.01, 0.07, 4.3, 12);
		radial(shell, a, 2.46, 0, 0.33, 4.91, 0.37);
		radial(shell, a, 2.46, 0.04, 0.26, 4.84, -5);
		radial(shell, a, 2.71, 0, 0.046, 5.4, 11);
		for (let k = -9; k <= 9; k++) {
			const x = Math.cos(a),
				y = Math.sin(a);
			b.plate(x * 1.93 - y * k * 0.194, y * 1.93 + x * k * 0.194, 0.11, 0.11, 0.15, 0.04, 14, 0, a);
			shell.plate(x * 2.46 - y * k * 0.25, y * 2.46 + x * k * 0.25, 0.1, 0.17, 0.178, 0.04, 12, 0, a + 0.25);
		}
	}
	return { core: b.build(material, "Warehouse diamond"), rim: shell.build(material, "Nested truss") };
}

function glacier(material: ShaderMaterial) {
	const b = new Assembly(),
		shell = new Assembly();
	const point = (a: number, r: number, z: number) => [Math.cos(a) * r, Math.sin(a) * r, z];
	function facet(builder: Assembly, vertices: number[], finish: number) {
		const g = new BufferGeometry();
		g.setAttribute("position", new Float32BufferAttribute(vertices, 3));
		g.computeVertexNormals();
		builder.part(g, finish);
	}
	for (let k = 0; k < 18; k++) {
		const a = (k * tau) / 18;
		const builder = k % 2 ? shell : b;
		const length = k % 2 ? 3.46 : 2.73;
		const left = point(a - 0.27, 1.47, 0),
			right = point(a + 0.27, 1.47, 0);
		const joint = point(a - 0.08, 2.14, 0.15),
			tip = point(a + 0.065, length, 0.05);
		facet(builder, [...left, ...tip, ...joint], 13.022);
		facet(builder, [...joint, ...tip, ...right], 13.069);
		facet(builder, [...left, ...joint, ...right], 13.043);
		const dx = tip[0]! - joint[0]!,
			dy = tip[1]! - joint[1]!;
		builder.plate((tip[0]! + joint[0]!) / 2, (tip[1]! + joint[1]!) / 2, 0.19, Math.hypot(dx, dy), 0.031, 0.04, 11, 0, Math.atan2(dy, dx));
		radial(builder, a + 0.03, length + 0.14, 0.09, 0.13, 0.065, 12);
	}
	b.arc(1.97, 0.063, 0.27, 11, 18, 0.85);
	b.ring(1.85, 0.055, 0.25, 0.58);
	shell.arc(2.94, 0.044, -0.1, 14, 9, 0.73);
	return { core: b.build(material, "Glacier prisms"), rim: shell.build(material, "Crystal spires") };
}

export function makeVenues(material: ShaderMaterial) {
	return [turntable(material), warehouse(material), glacier(material)];
}

// The truss is normalized to the view width. Lamp housings hang separately
// so the yokes can aim without scaling their lenses on wide screens.
export function makeTruss(material: ShaderMaterial) {
	const b = new Assembly();
	for (const h of [-0.155, 0.155]) {
		b.plate(0, h, 0, 20, 0.072, 0.12, 0.53);
		b.plate(0, h + 0.024, 0.065, 20, 0.013, 0.01, 0.88);
	}
	for (let j = -24; j < 24; j++) {
		b.plate(((j + 0.5) * 20) / 48, 0, -0.05, 0.52, 0.042, 0.04, 0.48, 0, j % 2 ? 0.64 : -0.64);
		if (j % 4 === 0) b.plate((j * 20) / 48, 0, 0.035, 0.083, 0.44, 0.1, 0.63);
	}
	return b.build(material, "Fly grid");
}
export function makeSpot(material: ShaderMaterial) {
	const b = new Assembly();
	b.plate(0, 0.21, 0, 0.42, 0.13, 0.27, 0.45, 0.03);
	b.plate(0, 0.02, 0, 0.37, 0.36, 0.34, 0.19, 0.06);
	for (const s of [-1, 1]) b.plate(s * 0.203, 0.08, 0.03, 0.048, 0.34, 0.12, 0.54);
	b.ring(0.127, 0.034, 0.19, 0.56);
	b.part(new RingGeometry(0, 0.115, 16).translate(0, 0, 0.2), 4);
	return b.build(material, "Moving head");
}

// Low strip of hinged meter panels on the back edge of the stage.
// The actual cells are shaded on the mesh to keep one draw per side.
export function makeRibbon(material: ShaderMaterial) {
	const b = new Assembly();
	for (let i = -3; i <= 3; i++) {
		const x = i * 0.86;
		const y = 0.045 * i * i;
		const slope = 0.105 * i;
		b.plate(x, y, 0, 0.86, 0.91, 0.11, 0.35, 0, slope);
		b.plate(x, y, 0.069, 0.815, 0.843, 0.034, 15, 0, slope);
		b.plate(x - 0.495 * Math.sin(slope), y + 0.495 * Math.cos(slope), 0.07, 0.85, 0.026, 0.046, 12, 0, slope);
	}
	return b.build(material, "Folded spectrum wall");
}

// Freestanding lighting towers fill the extra space beyond the two main stacks.
export function makeSideTower(material: ShaderMaterial) {
	const b = new Assembly();
	for (const side of [-1, 1]) {
		b.plate(side * 0.43, 0, 0, 0.085, 7.84, 0.18, 0.63);
		b.plate(side * 0.43, 0, 0.1, 0.024, 7.74, 0.03, 12);
	}
	for (let i = 0; i < 10; i++) {
		const y = (i - 4.5) * 0.77;
		b.plate(0, y, -0.07, 1.15, 0.06, 0.09, 0.46, 0, i % 2 ? 0.73 : -0.73);
		b.plate(0, y, 0.08, 0.55, 0.57, 0.16, 0.22, 0.06);
		b.plate(0, y, 0.18, 0.41, 0.43, 0.09, -5);
		for (let j = -1; j <= 1; j++) b.plate(0, y + j * 0.115, 0.24, 0.3, 0.052, 0.034, j === 0 ? 11 : 12, 0, -0.21);
	}
	b.plate(0, -3.96, 0, 1.23, 0.19, 0.65, 0.51, 0.06);
	return b.build(material, "Side lighting tower");
}
