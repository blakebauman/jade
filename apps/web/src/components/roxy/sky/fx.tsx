import type { Vec } from "@jade/core/roxy";
import { useFrame } from "@react-three/fiber";
import { type RefObject, useImperativeHandle, useMemo, useRef } from "react";
import {
	AdditiveBlending,
	Color,
	DoubleSide,
	type Group,
	InstancedMesh,
	MeshBasicMaterial,
	Object3D,
	ShaderMaterial,
	Shape,
	ShapeGeometry,
} from "three";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { useWake } from "../world/pace.tsx";

/**
 * The sky city's effects. Every burst shares one pool of little shapes (one draw call for stars, one for puffs), so a
 * busy room costs no more than a quiet one; the beam is one cylinder, there only while someone arrives or leaves.
 */

export type Burst = "land" | "crumbs" | "fizz" | "wear" | "made" | "secret" | "hello";
export type Fx = { burst: (kind: Burst, at: Vec, colour?: string) => void; beam: (at: Vec) => void };

type Bit = {
	life: number;
	age: number;
	x: number;
	y: number;
	z: number;
	vx: number;
	vy: number;
	vz: number;
	g: number;
	size: number;
	spin: number;
	star: boolean;
	colour: Color;
};
const POOL = 110;
const SHOW: Record<Burst, { n: number; star: boolean; up: number; out: number; g: number; life: number; size: number; colours: string[] }> =
	{
		land: { n: 7, star: false, up: 0.5, out: 1.3, g: 0.5, life: 0.45, size: 0.09, colours: ["#ffffff", "#fff4e3"] },
		crumbs: { n: 9, star: false, up: 1.6, out: 1, g: 6, life: 0.6, size: 0.05, colours: ["#e0aa6a", "#ffdf92"] },
		fizz: { n: 14, star: false, up: 1.9, out: 0.5, g: -0.6, life: 0.9, size: 0.07, colours: ["#ffd3e0", "#c9b8ff", "#a9fff5"] },
		wear: { n: 10, star: true, up: 1.4, out: 1.5, g: 2, life: 0.8, size: 0.13, colours: ["#fff1bd", "#ffc6e0", "#ffffff"] },
		made: { n: 26, star: true, up: 3.4, out: 2.1, g: 4.5, life: 1.15, size: 0.17, colours: ["#fff1bd", "#ffc6e0", "#c9b8ff", "#a9fff5"] },
		secret: { n: 30, star: true, up: 2.2, out: 1.6, g: 1.2, life: 1.6, size: 0.15, colours: ["#fff1bd", "#ffffff", "#c9b8ff"] },
		hello: { n: 6, star: true, up: 1.5, out: 0.7, g: 1.4, life: 0.7, size: 0.12, colours: ["#ffc6e0", "#fff1bd"] },
	};

function starShape() {
	const s = new Shape();
	for (let i = 0; i < 8; i++) {
		const a = (i / 8) * Math.PI * 2 + Math.PI / 2;
		const r = i % 2 ? 0.2 : 0.55;
		if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
		else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
	}
	return new ShapeGeometry(s);
}
function discShape() {
	const s = new Shape();
	s.absarc(0, 0, 0.5, 0, Math.PI * 2);
	return new ShapeGeometry(s, 9);
}

const BEAM_S = 0.95;
const beamMaterial = () =>
	new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		blending: AdditiveBlending,
		side: DoubleSide,
		uniforms: { k: { value: 0 }, t: { value: 0 } },
		vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
		fragmentShader: `
			uniform float k; uniform float t; varying vec2 vUv;
			void main() {
				// Bands climbing, a bright edge where the beam has got to, fading to nothing at the top.
				float bands = 0.55 + 0.45 * sin( vUv.y * 46.0 - t * 22.0 );
				float strands = 0.7 + 0.3 * sin( vUv.x * 75.4 + sin( vUv.y * 9.0 + t * 6.0 ) * 2.0 );
				float open = smoothstep( 0.0, 0.18, k ) * ( 1.0 - smoothstep( 0.6, 1.0, k ) );
				float a = open * bands * strands * pow( max( 0.0001, 1.0 - vUv.y ), 0.8 ) * 0.75;
				gl_FragColor = vec4( mix( vec3( 0.55, 0.95, 0.92 ), vec3( 1.0, 0.86, 0.95 ), vUv.y ) * a, a );
			}`,
	});

export function Effects({ ref }: { ref: RefObject<Fx | null> }) {
	const reduced = useMemo(prefersReducedMotion, []);
	const wake = useWake();
	const beam = useRef<Group>(null);
	const beamAt = useRef(-1);
	const seed = useRef(1);
	const { stars, puffs, bits, glow } = useMemo(() => {
		const mat = () => new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
		const mesh = (g: ShapeGeometry) => {
			const m = new InstancedMesh(g, mat(), POOL);
			m.frustumCulled = false;
			m.renderOrder = 4;
			m.userData.noShadow = true;
			m.count = 0;
			for (let i = 0; i < POOL; i++) m.setColorAt(i, new Color());
			return m;
		};
		const bits: Bit[] = Array.from({ length: POOL }, () => ({
			life: 0,
			age: 1,
			x: 0,
			y: 0,
			z: 0,
			vx: 0,
			vy: 0,
			vz: 0,
			g: 0,
			size: 0,
			spin: 0,
			star: false,
			colour: new Color(),
		}));
		return { stars: mesh(starShape()), puffs: mesh(discShape()), bits, glow: beamMaterial() };
	}, []);
	const next = useRef(0);
	const rand = () => {
		seed.current = (seed.current * 16807) % 2147483647;
		return seed.current / 2147483647;
	};
	useImperativeHandle(ref, () => ({
		burst: (kind, at, colour) => {
			if (reduced) return;
			const s = SHOW[kind];
			for (let i = 0; i < s.n; i++) {
				const b = bits[next.current]!;
				next.current = (next.current + 1) % POOL;
				const a = (i / s.n) * Math.PI * 2 + rand();
				const out = s.out * (0.5 + rand() * 0.6);
				b.age = 0;
				b.life = s.life * (0.7 + rand() * 0.5);
				b.x = at.x;
				b.y = at.y + 0.06;
				b.z = at.z;
				b.vx = Math.cos(a) * out;
				b.vz = Math.sin(a) * out;
				b.vy = s.up * (0.5 + rand() * 0.7);
				b.g = s.g;
				b.size = s.size * (0.7 + rand() * 0.7);
				b.spin = (rand() - 0.5) * 9;
				b.star = s.star;
				b.colour.set(colour && i % 2 ? colour : s.colours[i % s.colours.length]!);
			}
			wake();
		},
		beam: (at) => {
			if (reduced || !beam.current) return;
			beam.current.position.set(at.x, at.y, at.z);
			beamAt.current = 0;
			wake();
		},
	}));
	const o = useMemo(() => new Object3D(), []);
	useFrame(({ camera }, raw) => {
		const dt = Math.min(raw, 0.05);
		let s = 0;
		let p = 0;
		for (const b of bits) {
			if (b.age >= b.life) continue;
			b.age += dt;
			b.vy -= b.g * dt;
			b.x += b.vx * dt;
			b.y += b.vy * dt;
			b.z += b.vz * dt;
			b.vx *= 1 - dt * 1.8;
			b.vz *= 1 - dt * 1.8;
			const k = Math.min(1, b.age / b.life);
			o.position.set(b.x, b.y, b.z);
			o.quaternion.copy(camera.quaternion);
			o.rotateZ(b.spin * b.age);
			// Out fast, held, then gone.
			o.scale.setScalar(b.size * Math.min(1, k * 7) * (1 - k * k * k) * (b.star ? 1.5 : 1.8));
			o.updateMatrix();
			const mesh = b.star ? stars : puffs;
			const i = b.star ? s++ : p++;
			mesh.setMatrixAt(i, o.matrix);
			mesh.setColorAt(i, b.colour);
		}
		for (const [mesh, n] of [
			[stars, s],
			[puffs, p],
		] as const) {
			mesh.count = n;
			mesh.visible = n > 0;
			if (!n) continue;
			mesh.instanceMatrix.needsUpdate = true;
			if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
		}
		if (s + p) wake();
		const g = beam.current;
		if (g) {
			g.visible = beamAt.current >= 0;
			if (g.visible) {
				beamAt.current += dt / BEAM_S;
				const k = beamAt.current;
				glow.uniforms.k!.value = k;
				glow.uniforms.t!.value += dt;
				g.scale.set(1 - k * 0.35, 1, 1 - k * 0.35);
				if (k >= 1) beamAt.current = -1;
				wake();
			}
		}
	});
	return (
		<>
			<primitive object={stars} />
			<primitive object={puffs} />
			<group ref={beam} visible={false}>
				<mesh position={[0, 1.9, 0]} material={glow} renderOrder={3} userData={{ noShadow: true }}>
					<cylinderGeometry args={[0.62, 0.62, 3.8, 28, 1, true]} />
				</mesh>
			</group>
		</>
	);
}
