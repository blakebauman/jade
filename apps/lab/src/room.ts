import * as THREE from "three";
import chamberUrl from "./assets/room/chamber.webp?url";
import tallUrl from "./assets/room/tall.webp?url";
import { type Floor, finish } from "./floors";
import { landscape } from "./scenery";
import { toys } from "./workshop";

const shell = 0x172330;
const recess = 0x070e17;
const steel = 0x324355;
const rim = 0x647f92;
const stripe = 0xd1ee54;

// Orthographic elevation. Keep the deck lip exactly aligned with the physics plane.
export function makeRoom(scene: THREE.Scene, signal: AbortSignal) {
	const chamber = new THREE.Group();
	chamber.name = "Test chamber 03";
	scene.add(chamber);

	const map = new THREE.TextureLoader().load(chamberUrl);
	map.colorSpace = THREE.SRGBColorSpace;
	const wall = new THREE.Mesh(new THREE.PlaneGeometry(24.2, 10.6), new THREE.MeshBasicMaterial({ map, color: 0xc4d5ed }));
	wall.position.set(0, 5.3, -5);
	chamber.add(wall);
	const tall = new THREE.TextureLoader().load(tallUrl);
	tall.colorSpace = THREE.SRGBColorSpace;
	const portrait = matchMedia("(orientation: portrait)");
	let custom: THREE.CanvasTexture | undefined;
	let ratio = 1;
	let selected = "lab",
		photo: HTMLImageElement | undefined;
	const setWall = () => {
		custom?.dispose();
		custom = undefined;
		if (selected !== "lab") {
			custom = new THREE.CanvasTexture(landscape(selected, ratio, photo));
			custom.colorSpace = THREE.SRGBColorSpace;
		}
		wall.material.map = custom ?? (portrait.matches ? tall : map);
		const bubbles = chamber.getObjectByName("Coolant bubbles");
		if (bubbles) bubbles.visible = !custom;
	};
	setWall();

	signal.addEventListener(
		"abort",
		() => {
			custom?.dispose();
			map.dispose();
			tall.dispose();
		},
		{ once: true },
	);

	// Batch all painted steel, recessed trim, screw heads and deck markings together.
	const parts: { transform: THREE.Matrix4; color: THREE.Color }[] = [];
	function beam(color: number, x: number, y: number, z: number, width: number, height: number, angle = 0) {
		const transform = new THREE.Matrix4().makeRotationZ(angle);
		transform.scale(new THREE.Vector3(width, height, 0.035));
		transform.setPosition(x, y, z);
		parts.push({ transform, color: new THREE.Color(color) });
	}
	beam(recess, 0, 0, -6, 100, 100);
	beam(shell, 0, 10.65, -4, 24, 0.11);
	beam(steel, 0, 10.61, -3.95, 24, 0.025);
	for (let i = -4; i < 4; i++) {
		const x = i * 3 + 1.5;
		// Truss, cooling fins and cable chase beneath each removable section.
		beam(shell, x, -0.86, -1, 2.93, 0.92);
		beam(recess, x, -0.88, -0.9, 2.71, 0.72);
		for (let j = -7; j <= 7; j++) beam(0x121c26, x + j * 0.16, -0.89, -0.8, 0.065, 0.61, -0.26);
		beam(steel, x, -0.57, -0.74, 2.6, 0.03);
		beam(0x121c26, x, -1.44, -0.8, 2.98, 0.11);
		beam(shell, x, -1.39, -0.7, 2.98, 0.02);
		for (const s of [-1, 1]) {
			beam(shell, x + s * 1.43, -1.17, -0.6, 0.14, 1.32);
			beam(steel, x + s * 1.43, -0.71, -0.5, 0.1, 0.39);
			beam(steel, x + s * 1.2, -0.76, -0.4, 0.11, 0.76, s * 0.68);
			beam(shell, x + s * 1.18, -0.76, -0.3, 0.11, 0.76, s * 0.68);
		}

		// The service stripe is interrupted by lamps and fasteners at each join.
		beam(shell, x, -0.23, -0.23, 2.976, 0.46);
		beam(steel, x, -0.12, -0.17, 2.955, 0.21);
		beam(rim, x, -0.065, -0.1, 2.95, 0.1);
		beam(0xc8e6ee, x, -0.016, -0.05, 2.94, 0.032);
		beam(recess, x, -0.295, 0, 2.54, 0.24);
		beam(0x485868, x, -0.436, 0, 2.8, 0.018);
		for (const s of [-1, 1]) {
			const bolt = x + s * 1.374;
			beam(recess, bolt, -0.29, 0, 0.085, 0.085, Math.PI / 4);
			beam(rim, bolt, -0.28, 0.05, 0.04, 0.04, Math.PI / 4);
			for (let j = 0; j < 4; j++) beam(stripe, x + s * (0.53 + j * 0.2), -0.295, 0.06, 0.087, 0.253, -0.72);
		}
		beam(0x205470, x, -0.297, 0.05, 0.63, 0.114);
		beam(0x81d8ef, x, -0.297, 0.1, 0.58, 0.057);
		beam(0xf0ffff, x, -0.297, 0.15, 0.56, 0.025);
	}

	for (const s of [-1, 1]) {
		// Segmented vertical door tracks frame the playable area.
		beam(shell, s * 12.24, 5, -2, 0.6, 11.25);
		beam(steel, s * 11.953, 5, -1.9, 0.04, 11.25);
		for (let i = 0; i < 6; i++) {
			const y = 0.9 + i * 1.8;
			beam(recess, s * 12.2, y, -1.82, 0.39, 1.72);
			beam(steel, s * 12.2, y, -1.75, 0.32, 1.41);
			beam(shell, s * 12.18, y, -1.65, 0.32, 1.34);
			beam(0x79c5d6, s * 12.06, y, -1.6, 0.03, 0.4);
		}
	}
	const trim = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), parts.length);
	trim.name = "Deck, cable trays and tracks";
	parts.forEach(({ transform, color }, i) => {
		trim.setMatrixAt(i, transform);
		trim.setColorAt(i, color);
	});
	chamber.add(trim);
	// Keep the original steel deck visible until a different finish is chosen.
	const lip = new THREE.PlaneGeometry(24, toys.floor[2]);
	const uv = lip.getAttribute("uv");

	const floor = new THREE.Mesh(lip, finish("deck"));
	floor.position.set(0, -toys.floor[2] / 2, 0.2);
	floor.visible = false;
	chamber.add(floor);
	addBubbles(chamber);
	return {
		resize(width: number, height: number) {
			ratio = width / Math.max(1, height);
			// Chamber art stretches on rotation. Keep each 3 × 0.5 swatch at its native aspect.
			const repeats = (ratio * 10.5) / toys.floor[1];
			for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) ? repeats : 0);
			uv.needsUpdate = true;
			setWall();
		},
		changeFloor(style: Floor) {
			floor.visible = style !== "deck";
			floor.material = finish(style);
		},
		changeScene(name: string, image?: HTMLImageElement) {
			selected = name;
			photo = image;
			setWall();
		},
	};
}

function addBubbles(room: THREE.Group) {
	// Each tiny glass ring takes a different path, with the reset hidden in the end caps.
	const bubbles = new THREE.InstancedMesh(
		new THREE.RingGeometry(0.55, 1, 10),
		new THREE.MeshBasicMaterial({ color: 0xa7f6ff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }),
		60,
	);
	bubbles.name = "Coolant bubbles";
	bubbles.frustumCulled = false;
	const matrix = new THREE.Matrix4();
	const reduced = matchMedia("(prefers-reduced-motion: reduce)");
	const animate = () => {
		const tall = innerHeight > innerWidth;
		const t = reduced.matches ? 0 : performance.now() / 1000;
		for (let i = 0; i < bubbles.count; i++) {
			const phase = (i * 0.618 + t * (0.12 + 0.015 * (i % 11))) % 1;
			const radius = (0.012 + 0.006 * (i % 6)) * Math.min(1, 12 * phase, 12 * (1 - phase));
			const x = (i % 2 ? (tall ? 10.55 : 10.29) : tall ? -10.55 : -10.29) + Math.sin(i * 30.8) * 0.51 + 0.058 * Math.sin(t * 2 + i);
			matrix.makeScale(radius, radius, 1).setPosition(x, tall ? 0.95 + phase * 1.4 : 2.29 + phase * 3.16, -4);
			bubbles.setMatrixAt(i, matrix);
		}
		bubbles.instanceMatrix.needsUpdate = true;
	};
	animate();
	bubbles.onBeforeRender = animate;
	room.add(bubbles);
}
