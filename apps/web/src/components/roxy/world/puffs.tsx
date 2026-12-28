import { useFrame } from "@react-three/fiber";
import { type Ref, useImperativeHandle, useLayoutEffect, useMemo, useRef } from "react";
import { DynamicDrawUsage, type InstancedMesh, Object3D } from "three";
import { useWake } from "./pace.tsx";

/** Kicks up `n` little puffs of dust at a spot on the ground. */
export type Puff = (x: number, z: number, n: number) => void;

const MOST = 24;
const LIFE = 0.45;

/**
 * Dust from footfalls and hop landings: soft balls that roll outward along the ground, swell and shrink away. One
 * instanced draw call from a fixed pool, nothing drawn (or woken) while there's none, and never used with reduced
 * motion.
 */
export function Puffs({ ref }: { ref: Ref<Puff> }) {
	const mesh = useRef<InstancedMesh>(null);
	const wake = useWake();
	const pool = useMemo(() => Array.from({ length: MOST }, () => ({ x: 0, z: 0, dx: 0, dz: 0, size: 0, age: LIFE })), []);
	const at = useMemo(() => new Object3D(), []);
	const turn = useRef(0);
	const next = useRef(0);
	useLayoutEffect(() => {
		if (!mesh.current) return;
		mesh.current.instanceMatrix.setUsage(DynamicDrawUsage);
		mesh.current.count = 0;
	}, []);
	useImperativeHandle(
		ref,
		() => (x, z, n) => {
			// A golden-angle turn from one puff to the next: evenly spread, without looking like a ring.
			for (let i = 0; i < n; i++) {
				const p = pool[next.current]!;
				next.current = (next.current + 1) % MOST;
				turn.current += 2.4;
				const speed = n > 2 ? 1.5 : 0.5;
				p.x = x;
				p.z = z;
				p.dx = Math.cos(turn.current) * speed;
				p.dz = Math.sin(turn.current) * speed;
				p.size = (n > 2 ? 0.11 : 0.07) * (0.8 + (i % 3) * 0.2);
				p.age = 0;
			}
			wake();
		},
		[pool, wake],
	);
	useFrame((_, dt) => {
		const m = mesh.current;
		if (!m) return;
		let n = 0;
		for (const p of pool) {
			if (p.age >= LIFE) continue;
			p.age += Math.min(dt, 0.1);
			const k = Math.min(1, p.age / LIFE);
			// Quick out, slow to settle.
			const out = (1 - (1 - k) ** 2) * LIFE * 0.8;
			at.position.set(p.x + p.dx * out, 0.05 + k * 0.1, p.z + p.dz * out);
			at.scale.setScalar(Math.max(0.001, p.size * Math.sin(Math.PI * (0.25 + 0.75 * k)) * 1.2));
			at.updateMatrix();
			m.setMatrixAt(n++, at.matrix);
		}
		if (n || m.count) wake();
		m.count = n;
		m.instanceMatrix.needsUpdate = true;
	});
	return (
		<instancedMesh ref={mesh} args={[undefined, undefined, MOST]} frustumCulled={false} userData={{ noCast: true, noShadow: true }}>
			<sphereGeometry args={[1, 10, 8]} />
			<meshBasicMaterial color="#fff8ea" transparent opacity={0.6} depthWrite={false} />
		</instancedMesh>
	);
}
