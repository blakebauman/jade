import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import decalUrl from "./assets/decal.webp?url";
import assetUrl from "./assets/hero.glb?url";
import { makeBike } from "./bike.ts";
import { contour, makeJersey, sleeve } from "./kit.ts";
import { bb, black, carbon, chrome, lime, Part, tau, violet, white } from "./parts.ts";
import { manualAngle, type Ride } from "./ride.ts";

const V = T.Vector3;
const crankLength = 0.168;

function makeLimb(parent: T.Group, material: T.Material, arm: boolean, s: number) {
	const { upper, lower, length } = sleeve(arm, s);
	const first = upper.bake(parent, material),
		second = lower.bake(parent, material);
	const across = new V(),
		normal = new V(),
		basis = new T.Matrix4();
	const axis = new V(),
		bend = new V(),
		joint = new V();
	function fit(mesh: T.Mesh, start: T.Vector3, end: T.Vector3) {
		axis.subVectors(end, start);
		mesh.position.copy(start);
		mesh.scale.y = axis.length() / length;
		// A fixed lateral reference keeps knee guards facing forward through the stroke.
		axis.normalize();
		normal.set(1, 0, 0).cross(axis).normalize();
		across.crossVectors(axis, normal);
		mesh.quaternion.setFromRotationMatrix(basis.makeBasis(across, axis, normal));
	}
	// Equal-length two-link IK. Elbows point back and out, knees forward.
	return (start: T.Vector3, end: T.Vector3) => {
		axis.subVectors(end, start);
		const height = Math.sqrt(Math.max(0, length * length - axis.lengthSq() * 0.25));
		axis.normalize();
		bend.set(s * (arm ? 0.8 : 0.21), 0, arm ? 1 : -1);
		bend.addScaledVector(axis, -axis.dot(bend)).normalize();
		joint.lerpVectors(start, end, 0.5).addScaledVector(bend, height);
		fit(first, start, joint);
		fit(second, joint, end);
	};
}

function makeSide(body: T.Group, mat: T.Material, s: number, bike: ReturnType<typeof makeBike>) {
	const arm = makeLimb(body, mat, true, s),
		leg = makeLimb(body, mat, false, s);
	const foot = new Part(),
		crank = new Part(),
		glove = new Part();
	foot.box(violet, [0, -0.087, 0], 0.122, 0.022, 0.111);
	// Flat-pedal shoe with a stepped sole, reinforced heel and crossed laces.
	foot.add(
		contour([
			[-0.081, 0.061, 0.14, 0.023],
			[-0.074, 0.068, 0.148, 0.024],
			[-0.054, 0.068, 0.151, 0.021],
			[-0.045, 0.066, 0.149, 0.021],
		]),
		white,
	);
	foot.add(
		contour([
			[-0.05, 0.067, 0.149, 0.021],
			[-0.034, 0.068, 0.148, 0.021],
			[-0.01, 0.059, 0.113, 0.054],
			[0.033, 0.054, 0.066, 0.095],
			[0.045, 0.047, 0.053, 0.093],
		]),
		carbon,
	);
	foot.oval(black, [0, -0.034, -0.064], 0.064, 0.026, 0.068);
	foot.oval(black, [0, 0.006, 0.117], 0.065, 0.05, 0.061);
	foot.box(lime, [0, 0.008, 0.173], 0.061, 0.018, 0.008);
	for (let i = 0; i < 3; i++) {
		foot.box(lime, [s * 0.064, -0.028, 0.036 + i * 0.024], 0.007, 0.035, 0.01, 0, 0.53);
		for (const k of [-1, 1]) {
			foot.tube(white, [k * 0.033, -0.009 + i * 0.012, -0.044 + i * 0.027], [-k * 0.033, 0.002 + i * 0.012, -0.021 + i * 0.027], 0.0036);
		}
	}
	for (let i = 0; i < 6; i++) foot.box(black, [0, -0.08, -0.087 + i * 0.043], 0.096, 0.009, 0.024);
	crank.tube(black, [0.083 * s, 0, 0], [0.083 * s, 0, crankLength], 0.017);
	crank.tube(chrome, [0.083 * s, 0, crankLength], [0.149 * s, 0, crankLength], 0.012);
	glove.oval(black, [0, 0, 0], 0.059, 0.045, 0.052);
	glove.oval(lime, [0, 0.03, 0], 0.056, 0.019, 0.045);
	for (let i = 0; i < 4; i++) {
		const x = (i - 1.5) * 0.024 * s;
		glove.oval(black, [x, -0.002, -0.031], 0.014, 0.034, 0.024);
		glove.box(carbon, [x, 0.034, -0.024], 0.016, 0.018, 0.021, 0, -0.35);
	}
	glove.oval(black, [-s * 0.041, -0.021, 0.013], 0.022, 0.023, 0.043);
	glove.box(black, [0, 0.048, 0], 0.054, 0.006, 0.012);

	const shoe = foot.bake(body, mat),
		pedal = crank.bake(body, mat),
		hand = glove.bake(body, mat);
	pedal.position.set(...bb);

	const hip = new V(),
		ankle = new V(),
		shoulder = new V();
	return (spine: T.Group, phase: number, effort: number, pressure: number, tuck: number) => {
		bike.grip(s, hand.position);
		hand.quaternion.copy(bike.steering.quaternion);
		const theta = phase + (s > 0 ? 0 : Math.PI);
		pedal.rotation.x = theta;
		// Rotate about the pedal spindle so the outsole stays on the platform.
		shoe.rotation.x = 0.065 + 0.138 * effort * Math.sin(theta) - pressure * 0.11 + tuck * 0.14;
		shoe.position.set(0.146 * s, 0.087, 0).applyQuaternion(shoe.quaternion);
		shoe.position.y += bb[1] - crankLength * Math.sin(theta);
		shoe.position.z += bb[2] + crankLength * Math.cos(theta);
		ankle.set(0, 0.012, 0.093).applyQuaternion(shoe.quaternion).add(shoe.position);
		hip
			.set(s * 0.11, 0, 0)
			.applyQuaternion(spine.quaternion)
			.add(spine.position);
		shoulder
			.set(s * 0.205, 0.47, 0)
			.applyQuaternion(spine.quaternion)
			.add(spine.position);
		leg(hip, ankle);
		arm(shoulder, hand.position);
	};
}

function helmetPart() {
	const p = new Part();
	p.oval(lime, [0, 0, 0], 0.158, 0.175, 0.182);
	p.oval(black, [0, -0.052, -0.005], 0.163, 0.123, 0.196);
	p.oval(violet, [0, 0, -0.126], 0.148, 0.064, 0.079);
	p.box(black, [0, 0.094, -0.144], 0.282, 0.018, 0.192, 0, 0.21);
	p.box(white, [0, 0, 0.166], 0.198, 0.029, 0.018);
	return p;
}

export function makeHero() {
	const root = new T.Group(),
		body = new T.Group();
	root.add(body);
	const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 });
	let disposed = false;
	const { spine, print } = makeJersey(body, mat);
	const decal = new T.TextureLoader().load(decalUrl, (texture) => {
		if (!disposed) print(texture.image as HTMLImageElement);
	});
	decal.colorSpace = T.SRGBColorSpace;
	decal.anisotropy = 4;
	const bike = makeBike(body, decal);
	const left = makeSide(body, mat, -1, bike),
		right = makeSide(body, mat, 1, bike);
	const head = new T.Group();
	body.add(head);
	const shell = helmetPart().bake(head, mat);
	new GLTFLoader().load(
		assetUrl,
		({ scene }) => {
			if (disposed) {
				scene.traverse((o) => {
					if (!(o instanceof T.Mesh)) return;
					o.geometry.dispose();
					for (const m of [o.material].flat()) {
						for (const slot of Object.values(m)) if (slot instanceof T.Texture) slot.dispose();
						m.dispose();
					}
				});
				return;
			}
			scene.rotation.y = Math.PI;
			const bounds = new T.Box3().setFromObject(scene);
			const scale = 0.37 / bounds.getSize(new V()).y;
			const offset = bounds.getCenter(new V()).multiplyScalar(-scale);
			scene.scale.multiplyScalar(scale);
			scene.position.add(offset);
			scene.traverse((o) => {
				o.castShadow = true;
			});
			head.add(scene);
			shell.visible = false;
		},
		undefined,
		() => {
			/* Keep the lightweight shell available offline. */
		},
	);
	let pressure = 0,
		effort = 0,
		phase = 0,
		lastDistance = 0;
	function update(distance: number, lean: number, air: number, load: number, speed: number, driving = false, braking = false, ride?: Ride) {
		const manual = ride?.manual ?? 0,
			whip = ride?.whip ?? 0;
		const travel = distance - lastDistance;
		const dt = travel / Math.max(1, speed);
		if (travel < 0 || distance === 0) {
			phase = pressure = effort = 0;
		} else {
			pressure = T.MathUtils.damp(pressure, braking && !air ? Math.min(1, speed / 10) : 0, 14, dt);
			effort = T.MathUtils.damp(effort, driving ? 1 : 0, 15, dt);
			const step = dt * Math.min(11, 4 + speed * 0.39);
			// The trailing foot comes up as the rider settles onto level pedals.
			const remaining = -phase % Math.PI;
			if (driving) phase -= step;
			else if (remaining > 0) phase -= Math.min(Math.PI - remaining, dt * 10);
			phase %= tau;
		}
		lastDistance = distance;
		const tuck = T.MathUtils.smoothstep(air, 0, 0.8);
		const brace = T.MathUtils.smoothstep(ride?.recovery ?? 0, 0, 0.6);
		const side = (ride?.crashSide ?? 0) * brace;
		const steerInput = ride?.steering ?? 0;
		const slip = ride?.slip ?? 0;
		const twist = Math.sin((ride?.spin ?? 0) * Math.PI);
		const steer =
			steerInput * (0.22 - 0.004 * speed) +
			lean * (0.08 - 0.3 * slip) +
			0.5 * (ride?.drift ?? 0) +
			0.34 * twist -
			0.45 * whip -
			0.42 * side;
		const suspension = Math.min(1, load + brace * 0.46);
		const travelY = bike.update(distance, suspension, steer, phase, ride?.rearTravel);
		// Rotate around the moving rear axle, including swingarm travel.
		const lift = manual * manualAngle;
		const rear = bike.rear.position;
		const bank = lean + whip * 0.25;
		body.rotation.set(lift, 0, -bank, "ZXY");
		const rise = rear.y * (1 - Math.cos(lift)) + rear.z * Math.sin(lift);
		body.position.set(rise * Math.sin(bank), rise * Math.cos(bank) + 0.035 * (1 - Math.cos(lean)) - travelY, 0);
		body.position.z += rear.z * (1 - Math.cos(lift)) - rear.y * Math.sin(lift);

		// Keep the head looking into the turn while the hips counterbalance the bike.
		const drive = effort * (1 - tuck) * (1 - brace);
		const sway = Math.sin(phase) * drive;
		const bob = 0.013 * drive * Math.cos(phase * 2);
		const crouch = load * 0.092 + 0.087 * tuck + pressure * 0.035 + brace * 0.083 + (ride?.pump ?? 0) * 0.028;
		spine.position.set(
			-lean * 0.16 + 0.026 * sway - side * 0.076,
			1.079 - crouch + bob - manual * 0.09,
			0.215 + manual * 0.125 + crouch * 0.31 + pressure * 0.078 - tuck * 0.042 - brace * 0.065,
		);
		spine.rotation.set(
			-0.83 - manual * 0.24 - crouch * 0.83 + pressure * 0.064 - brace * 0.17,
			-steer * 0.38 - 0.21 * twist - whip * 0.65,
			-0.058 * sway + lean * 0.45 + 0.36 * side,
			"ZXY",
		);
		head.position.set(0, 0.681, -0.063).applyQuaternion(spine.quaternion).add(spine.position);
		head.rotation.set(
			-0.12 - manual * 0.37 - crouch - brace * 0.255,
			-lean * 0.43 - steer * 0.72 - 0.42 * twist - whip,
			lean * 0.58 + 0.45 * side,
		);
		left(spine, phase, drive, pressure, tuck);
		right(spine, phase, drive, pressure, tuck);
	}
	update(0, 0, 0, 0, 0);
	return {
		root,
		update,
		dispose() {
			disposed = true;
		},
	};
}
