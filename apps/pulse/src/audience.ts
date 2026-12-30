import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from "three";
import { createSeededRandom } from "./utils/random.ts";

// Two rows of backlit silhouettes. The local outline of each fan stays rigid
// across aspect ratios. Only the centres spread to frame the stage.
export function makeAudience(metal: ShaderMaterial) {
	const rng = createSeededRandom(81027);
	const positions: number[] = [],
		people: number[] = [],
		edges: number[] = [],
		indices: number[] = [];
	for (const side of [-1, 1]) {
		for (let row = 0; row < 2; row++) {
			const count = row ? 19 : 25;
			for (let i = 0; i < count; i++) {
				const span = (i + rng() * 0.56) / count;
				const anchor = side * (0.403 + span * 0.622);
				const phase = rng() * 6.28;
				const shade = rng() > 0.5 ? 1 : 0;
				const depth = row * 0.35 + i * 0.01;
				const scale = (row ? 1.1 : 0.84) * (0.9 + rng() * 0.2);
				const head = 0.08 + 0.13 * rng() + 0.33 * span ** 2 - row * 0.13;
				// Rounded outlines have an interpolated rim. Four-point fans
				// make the rectangular phone screens and light stick handles.
				function shape(x: number, y: number, w: number, h: number, angle = 0, light = 0, sides = 12) {
					const base = positions.length / 3;
					const cos = Math.cos(angle),
						sin = Math.sin(angle);
					for (let n = -1; n < sides; n++) {
						const a = ((n + 0.5) * 2 * Math.PI) / sides;
						const size = n < 0 ? 0 : sides === 4 ? Math.SQRT2 : 1;
						const dx = w * size * Math.cos(a),
							dy = h * size * Math.sin(a);
						positions.push(scale * (x + dx * cos - dy * sin), head + scale * (y + dx * sin + dy * cos), depth + base * 0.000001);
						people.push(anchor, phase, shade, row);
						edges.push(n < 0 ? 0 : 1, (dx * sin + dy * cos) / Math.max(h, w), light);
						if (n >= 0) indices.push(base, base + n + 1, base + 1 + ((n + 1) % sides));
					}
				}
				shape(0, -0.31, 0.235, 0.206);
				shape(0, -0.122, 0.064, 0.105);
				shape(0, 0, 0.117, 0.135, phase * 0.055);
				shape(-0.105, -0.024, 0.023, 0.04);
				shape(0.105, -0.024, 0.023, 0.04);
				if (rng() < 0.35) shape(0.065, 0.115, 0.066, 0.063);
				else if (rng() < 0.44) shape(-0.016, 0.054, 0.134, 0.117);
				if (span < 0.14 || rng() > 0.29 - 0.1 * row + 0.45 * span ** 3) continue;
				const dir = rng() > 0.5 ? 1 : -1;
				const x = dir * (0.19 + rng() * 0.14),
					y = 0.19 + rng() * 0.105;
				function limb(ax: number, ay: number, bx: number, by: number, r: number) {
					shape((ax + bx) / 2, (ay + by) / 2, r, Math.hypot(ax - bx, ay - by) * 0.5 + 0.023, Math.atan2(ax - bx, by - ay), 0, 4);
				}
				const elbow = dir * 0.25;
				limb(dir * 0.135, -0.2, elbow, -0.066, 0.057);
				limb(elbow, -0.066, x, y, 0.038);
				shape(x, y, 0.056, 0.066);
				const prop = rng();
				if (prop < 0.23) {
					shape(x, y + 0.092, 0.069, 0.11, -0.1, 0, 4);
					shape(x, y + 0.094, 0.051, 0.081, -0.1, 0.8, 4);
					shape(x, y + 0.097, 0.047, 0.047, -0.1, 0.34, 4);
				} else if (prop < 0.65) {
					shape(x + dir * 0.029, y + 0.155, 0.021, 0.131, -dir * 0.19, 1, 4);
				} else {
					for (let finger = -2; finger <= 2; finger++) {
						const len = finger === -2 ? 0.068 : 0.125 - Math.abs(finger) * 0.01;
						limb(x + finger * 0.017, y + 0.024, x + finger * 0.039, y + len, 0.011);
					}
				}
			}
		}
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
	geometry.setAttribute("person", new Float32BufferAttribute(people, 4));
	geometry.setAttribute("edge", new Float32BufferAttribute(edges, 3));
	geometry.setIndex(indices);
	const uniforms = {
		mint: metal.uniforms.mint!,
		orchid: metal.uniforms.orchid!,
		extent: { value: 0 },
		rhythm: { value: 0 },
		strength: { value: 0 },
		exposure: { value: 0 },
	};
	const material = new ShaderMaterial({
		side: DoubleSide,
		uniforms,
		vertexShader: `
			attribute vec4 person;
			attribute vec3 edge;
			uniform float extent,rhythm,strength;
			varying vec3 contour;
			varying vec2 dye;
			void main(){
				float t=rhythm*3.141593+person.y;
				float y=position.y;
				float sway=sin(t)*strength;
				float lift=strength*(.042*cos(2.*t)+.035*sin(t));
				float x=person.x*extent+position.x+sway*(.04+.087*y);
				y+=lift-.24*(1.-smoothstep(.4,.57,abs(person.x)));
				contour=edge;
				dye=person.zw;
				gl_Position=projectionMatrix*modelViewMatrix*vec4(x,y,position.z,1.);
			}
		`,
		fragmentShader: `
			uniform vec3 mint,orchid;
			uniform float exposure;
			varying vec3 contour;
			varying vec2 dye;
			void main(){
				vec3 tint=mix(mint,orchid,dye.x);
				float rim=smoothstep(.76,1.,contour.x)*max(0.,contour.y+.14);
				vec3 base=mix(vec3(.075,.063,.125),vec3(.021,.019,.055),dye.y);
				vec3 c=base+tint*rim*exposure*.49+tint*contour.z*exposure;
				gl_FragColor=vec4(c,1.);
			}
		`,
	});
	const mesh = new Mesh(geometry, material);
	mesh.name = "Front row";
	mesh.position.set(0, -5, 4);
	mesh.frustumCulled = false;
	return {
		mesh,
		draw(aspect: number, beat: number, tier: number, motion: boolean, flash: boolean) {
			mesh.visible = aspect >= 1.28;
			uniforms.extent.value = aspect * 5;
			uniforms.rhythm.value = motion ? beat : 0;
			uniforms.strength.value = motion ? 0.28 + tier * 0.13 : 0;
			uniforms.exposure.value = flash ? 0.53 + tier * 0.058 + 0.13 * metal.uniforms.kick!.value : 0.57;
		},
	};
}
