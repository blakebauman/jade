import type { Vec } from "@jade/core/roxy";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AdditiveBlending, type Group, Shape, ShapeGeometry } from "three";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { useWake } from "../world/pace.tsx";
import { findModel } from "./finds.ts";
import { Toy } from "./paint.tsx";

/** The things hidden in a place, each with a star that winks over it now and then so it can be told from a toy. */
export function Finds({ at, found }: { at: Readonly<Record<string, Vec & { turn?: number }>>; found: ReadonlySet<string> }) {
	const winks = useRef<Group>(null);
	const wake = useWake();
	const reduced = useMemo(prefersReducedMotion, []);
	const wink = useMemo(() => {
		const s = new Shape();
		for (let i = 0; i < 8; i++) {
			const a = (i / 8) * Math.PI * 2 + Math.PI / 2;
			const r = i % 2 ? 0.035 : 0.19;
			if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
			else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
		}
		return new ShapeGeometry(s);
	}, []);
	useEffect(() => () => wink.dispose(), [wink]);
	const left = Object.entries(at).filter(([id]) => !found.has(id));
	useFrame(({ camera, clock }) => {
		winks.current?.children.forEach((w, i) => {
			w.quaternion.copy(camera.quaternion);
			const k = reduced ? 0.4 : ((clock.elapsedTime + i * 1.3) % 3.6) / 0.9;
			w.scale.setScalar(Math.max(0.001, k < 1 ? Math.sin(k * Math.PI) : 0));
			if (!reduced) w.rotateZ(k * 0.7);
		});
		if (left.length && !reduced) wake("ambient");
	});
	return (
		<>
			{left.map(([id, p]) => {
				const model = findModel(id);
				return (
					model && (
						<group key={id} position={[p.x, p.y, p.z]} rotation={[0, p.turn ?? 0.6, 0]}>
							<Toy baked={model} />
						</group>
					)
				);
			})}
			<group ref={winks}>
				{left.map(([id, p]) => (
					<mesh key={id} geometry={wink} position={[p.x + 0.12, p.y + 0.36, p.z + 0.12]} renderOrder={4} userData={{ noShadow: true }}>
						<meshBasicMaterial color="#fff3c4" transparent depthWrite={false} blending={AdditiveBlending} />
					</mesh>
				))}
			</group>
		</>
	);
}
