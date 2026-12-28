import { FINISH, glossy } from "@jade/gloss";
import * as T from "three";
import type { BallPosition } from "./pet";

// The toy and snack share the pet's lights and depth buffer.
export function makeProps(scene: T.Scene, signal: AbortSignal) {
	const gloss = { specular: 0xaaa0b6, shininess: 48 };
	const globe = new T.SphereGeometry(1, 64, 32);
	const colour = new T.Color();
	const panels = [0xff3996, 0xfff3ff, 0x28decb, 0x9157ff, 0xffb6e5, 0xfff3ff, 0x34c8ea, 0xff8ddd];
	const rgb = [];
	for (let i = 0; i < globe.attributes.uv!.count; i++) {
		const u = globe.attributes.uv!.getX(i);
		const v = globe.attributes.uv!.getY(i);
		colour.set(Math.abs(v - 0.5) > 0.42 ? 0xfffaff : panels[Math.floor(8 * u) % 8]!);
		rgb.push(colour.r, colour.g, colour.b);
	}
	globe.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
	const ball = new T.Mesh(globe, glossy(new T.MeshPhongMaterial({ ...gloss, vertexColors: true }), FINISH.wet));
	const donut = new T.Group();
	const dough = new T.Mesh(new T.TorusGeometry(32, 18, 24, 72), glossy(new T.MeshPhongMaterial({ color: 0xd57430 }), FINISH.wet));
	const icing = new T.Mesh(
		new T.TorusGeometry(32, 18.5, 24, 72),
		glossy(new T.MeshPhongMaterial({ ...gloss, color: 0xff489c }), FINISH.wet),
	);
	const pos = icing.geometry.attributes.position!;
	for (let i = 0; i < pos.count; i++) {
		const a = Math.atan2(pos.getY(i), pos.getX(i));
		const drip = Math.max(0, Math.cos(a * 9 + 0.6 * Math.sin(a * 5))) ** 4;
		pos.setZ(i, Math.max(pos.getZ(i), -2 - 7 * drip));
	}
	icing.geometry.computeVertexNormals();
	icing.position.z = 2;
	const candy = new T.InstancedMesh(new T.CapsuleGeometry(1.5, 5, 4, 8), glossy(new T.MeshPhongMaterial(gloss), FINISH.wet), 36);
	const piece = new T.Object3D();
	for (let i = 0; i < candy.count; i++) {
		const angle = i * 2.4,
			r = 32 + 11 * Math.sin(i * 7.3);
		piece.position.set(Math.cos(angle) * r, Math.sin(angle) * r, 2.6 + Math.sqrt(18.5 ** 2 - (r - 32) ** 2));
		piece.rotation.z = angle * 3;
		piece.updateMatrix();
		candy.setMatrixAt(i, piece.matrix);
		candy.setColorAt(i, colour.set(panels[i % panels.length]!));
	}
	donut.add(dough, icing, candy);
	scene.add(ball, donut);
	signal.addEventListener(
		"abort",
		() => {
			for (const m of [ball, dough, icing, candy]) {
				m.geometry.dispose();
				m.material.dispose();
			}
			candy.dispose();
		},
		{ once: true },
	);
	const mouth = new T.Vector3();
	return (
		camera: T.PerspectiveCamera,
		toy: BallPosition | null,
		feedAge: number | null,
		anchor: (x: number, y: number, out: T.Vector3) => void,
		pet: T.Group,
	) => {
		ball.visible = !!toy;
		if (toy) {
			// Convert from the button's screen coordinates to a plane in front of the pet.
			const z = 274 + toy.arc * 90;
			const span = (2 * (camera.position.z - z) * Math.tan(T.MathUtils.degToRad(camera.fov / 2))) / camera.zoom;
			ball.position.set((toy.x - 0.5) * span, (0.5 - toy.y) * span, z);
			ball.rotation.set(0.96, toy.turn, 0.56);
			const radius = span * (0.087 + 0.014 * toy.arc);
			ball.scale.set(radius * (1 + toy.squash), radius * (1 - toy.squash), radius);
		}
		donut.visible = feedAge !== null && feedAge < 1.97;
		if (feedAge !== null && donut.visible) {
			anchor(0, -0.13, mouth);
			pet.localToWorld(mouth);
			const approach = T.MathUtils.smoothstep(feedAge, 0.25, 1.5);
			const bite = T.MathUtils.smoothstep(feedAge, 1.32, 1.97);
			donut.position.copy(mouth);
			donut.position.x += 151 * (1 - approach);
			donut.position.y += -48 * (1 - approach) + 54 * Math.sin(approach * Math.PI);
			donut.position.z += Math.max(0, 242 - mouth.z) * (1 - bite);
			donut.rotation.set(0.52 * (1 - approach), -0.34, feedAge * 2.6);
			donut.scale.setScalar(T.MathUtils.smoothstep(feedAge, 0, 0.35) * (1 - bite));
		}
	};
}
