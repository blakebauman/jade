import * as T from "three";
import type { Life } from "./living";

// Trace the existing 523 × 1080 portrait in its own pixel coordinates. Hide the
// overlapping joints under fur. All six cutouts share the portrait material
// and the model cache shares their geometry between actors.
export function windigo(material: T.Material, width: number, height: number) {
	const root = new T.Group(),
		upper = new T.Group();
	upper.name = "upper";
	root.add(upper);
	const x = width / 523,
		y = height / 1080;
	function piece(parent: T.Group, name: string, px: number, py: number, z: number, outline: number[]) {
		const points: T.Vector2[] = [];
		for (let i = 0; i < outline.length; i += 2) points.push(new T.Vector2(outline[i]!, -outline[i + 1]!));
		const geometry = new T.ShapeGeometry(new T.Shape(points));
		const uv = geometry.getAttribute("uv");
		for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 523, 1 + uv.getY(i) / 1080);
		geometry.translate(-px, py, 0).scale(x, y, 1);
		const mesh = new T.Mesh(geometry, material);
		mesh.position.set((px - 261.5) * x, (540 - py) * y, z);
		mesh.name = name;
		parent.add(mesh);
		return mesh;
	}
	piece(
		upper,
		"chest",
		260,
		465,
		0,
		[
			105, 205, 243, 147, 385, 179, 389, 248, 352, 275, 301, 420, 325, 484, 283, 535, 255, 550, 230, 529, 182, 490, 205, 420, 176, 279, 127,
			264,
		],
	);
	piece(upper, "skull", 316, 204, 0.13, [0, 0, 523, 0, 523, 200, 388, 224, 379, 295, 362, 275, 304, 229, 275, 180, 132, 139, 0, 140]);
	piece(upper, "rearArm", 165, 234, 0.025, [0, 192, 177, 188, 184, 287, 128, 433, 113, 963, 0, 960]);
	const arm = piece(upper, "arm", 363, 239, 0.06, [340, 215, 523, 239, 523, 970, 410, 970, 384, 441, 337, 279]);
	piece(root, "rearLeg", 223, 460, -0.03, [189, 457, 246, 451, 260, 525, 231, 1060, 211, 1080, 105, 1080, 116, 673]);
	piece(root, "leg", 286, 460, -0.04, [267, 451, 322, 457, 397, 797, 410, 1080, 282, 1080, 255, 525]);
	const palm = new T.Group();
	palm.name = "palm";
	palm.position.set((472 - 363) * x, (239 - 771) * y, 0.5);
	arm.add(palm);
	return root;
}

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const ease = (t: number) => T.MathUtils.smoothstep(t, 0, 1);

// Each foot supports a half-cycle (0.6 chamber units). While planted it
// travels back exactly as far as the body moves forward, then lifts to return.
function step(leg: T.Object3D, phase: number, walk: number, side: number) {
	const lift = phase > 0.5 ? Math.sin((phase - 0.5) * Math.PI * 2) : 0;
	const offset = (phase <= 0.5 ? 0.3 - 1.2 * phase : 0.6 * ease(phase * 2 - 1) - 0.3) * walk;
	const dx = side * 0.235,
		dy = 2.1;
	const tx = dx + offset,
		ty = dy - 0.22 * walk * lift;
	leg.rotation.z = Math.atan2(tx, ty) - Math.atan2(dx, dy);
	leg.scale.setScalar(Math.hypot(tx, ty) / Math.hypot(dx, dy));
}

export function pose(mesh: T.Group, a: Life, time: number) {
	const root = mesh.children[0]!;
	root.scale.x = a.facing;
	const phase = (a.stride / 1.2) % 1;
	step(root.getObjectByName("leg")!, phase, a.walk, 1);
	step(root.getObjectByName("rearLeg")!, (phase + 0.5) % 1, a.walk, -1);
	const upper = root.getObjectByName("upper")!;
	const arm = upper.getObjectByName("arm")!;
	const swing = Math.cos(phase * Math.PI * 2) * a.walk;
	const motion = reduced.matches ? 0 : 1;
	const breath = Math.sin(3 * time) * (1 - a.walk) * motion;
	const swipe = ease((a.attack - 0.26) / 0.1);
	const wind = ease(a.attack / 0.26) - swipe;
	const strike = swipe - ease((a.attack - 0.36) / 0.32);

	upper.position.y = 0.024 * breath - 0.045 * swing * swing * motion - 0.145 * strike;
	upper.rotation.z = 0.075 * wind - 0.22 * strike - 0.045 * a.walk * motion + 0.045 * swing * motion;
	// Lean around the waist so the hips stay attached.
	upper.position.x = 0.26 * upper.rotation.z;
	upper.getObjectByName("skull")!.rotation.z = 0.045 * breath + 0.1 * wind - 0.06 * strike;
	upper.getObjectByName("rearArm")!.rotation.z = 0.17 * swing - 0.48 * wind + 0.87 * strike;
	arm.rotation.z = -0.17 * swing + 0.04 * breath + 1.34 * wind + 0.59 * strike;
	const palm = arm.getObjectByName("palm")!;
	palm.rotation.z = -upper.rotation.z - arm.rotation.z - 0.48 + 0.55 * wind - 1.03 * strike;
	return palm;
}

// Standalone preview diagnostics. Compare the actual grip in world space
// against the palm, including body rotation, handedness and weapon scaling.
export function gearError(mesh: T.Group) {
	const item = mesh.getObjectByName("gear");
	if (!item) return;
	const grip = item.localToWorld(new T.Vector3(0, item.userData.variant === "mallet" ? -0.75 : -0.86, 0));
	return grip.distanceTo(mesh.getObjectByName("palm")!.getWorldPosition(new T.Vector3()));
}
