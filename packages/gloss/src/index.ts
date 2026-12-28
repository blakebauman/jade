import { DataTexture, LinearFilter, type Material, MeshToonMaterial, type MeshToonMaterialParameters, RedFormat, Vector2 } from "three";

/**
 * The finish every game shares: glossy vinyl, like the toys on the home's tiles. A studio is drawn in the shader (a
 * softbox up to the left, a strip light down the right side, sky above and a warm floor below) and each surface
 * reflects it by its normal, so there's no picture to load, no extra pass and no extra draw call.
 *
 * `gloss` is how wet a surface looks, 0 to 1 (`FINISH` has the usual ones). `band` adds the ring of shine hair has.
 */

export const FINISH = {
	/** Shoes, cars, balls, slides, water. */
	wet: 1,
	/** Painted toys: most things. */
	vinyl: 0.72,
	/** Skin and fur: a soft glow at the edge and a faint highlight. */
	skin: 0.42,
	/** Clothes, cushions, foliage in the distance. */
	satin: 0.3,
	/** Grass, soil, roads, rugs. */
	matte: 0.08,
} as const;

type Shader = { vertexShader: string; fragmentShader: string; uniforms: Record<string, { value: unknown }> };

const STUDIO = /* glsl */ `
	// How brightly the studio shows at p, a point on the unit disc of reflections (up is the ceiling).
	float toyLights( vec2 p, float soft ) {
		vec2 q = mat2( 0.96, 0.28, -0.28, 0.96 ) * ( p - vec2( -0.36, 0.5 ) );
		vec2 d = abs( q ) - vec2( 0.15, 0.075 );
		float box = 1.0 - smoothstep( -soft, soft, length( max( d, 0.0 ) ) + min( max( d.x, d.y ), 0.0 ) - 0.03 );
		float strip = ( 1.0 - smoothstep( 0.0, soft + 0.05, abs( length( p ) - 0.8 ) ) ) * smoothstep( 0.25, 0.75, p.x ) * smoothstep( -0.6, 0.1, p.y );
		return box * 0.85 + strip * 0.3;
	}
	// Richer colour, as light through coloured vinyl: the shade keeps its hue instead of going grey.
	vec3 toyColour( vec3 c, float gloss ) {
		return max( vec3( 0.0 ), mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, 1.02 + 0.2 * gloss ) );
	}
	// How much light is falling here, whatever colour the surface is: at night, or in shade, there's less to reflect.
	float toyLit( vec3 lit, vec3 paint ) {
		vec3 w = vec3( 0.2126, 0.7152, 0.0722 );
		return clamp( ( dot( lit, w ) + 0.01 ) / ( dot( paint, w ) + 0.01 ), 0.0, 1.0 );
	}
	vec3 toyGloss( vec3 n, vec3 v, vec3 at, vec2 finish ) {
		vec3 r = reflect( -v, n );
		// The room is close by, so the reflection slides across a flat side instead of filling it.
		vec2 p = r.xy / sqrt( 2.0 * ( 1.0 + max( r.z, -0.98 ) ) ) + clamp( at.xy * 0.012, -0.12, 0.12 );
		float edge = pow( 1.0 - saturate( dot( n, v ) ), 3.0 );
		vec3 room = mix( vec3( 1.0, 0.9, 0.8 ), vec3( 0.86, 0.95, 1.0 ), smoothstep( -0.5, 0.6, p.y ) );
		float shine = toyLights( p, mix( 0.3, 0.03, sqrt( finish.x ) ) );
		// Hair: a ring of light round the crown, broken up a little where locks part.
		float wave = 0.025 * sin( n.x * 17.0 ) + 0.015 * sin( n.x * 41.0 );
		float ring = exp( -pow( ( n.y - 0.6 + wave ) / 0.075, 2.0 ) ) * smoothstep( -0.1, 0.5, n.z );
		return finish.x * ( room * ( edge * 0.3 + 0.015 ) + vec3( 1.0, 0.985, 0.96 ) * shine ) + vec3( 1.0, 0.95, 0.86 ) * ring * finish.y;
	}
`;

/** Adds the studio's reflections to one of three's lit shaders (toon, Lambert, Phong or standard). */
export function addGloss(shader: Shader, finish: { value: Vector2 }, perVertex = false) {
	if (perVertex)
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nattribute vec2 finish;\nvarying vec2 vFinish;")
			.replace("#include <begin_vertex>", "#include <begin_vertex>\nvFinish = finish;");
	else shader.uniforms.finish = finish;
	shader.fragmentShader = shader.fragmentShader
		.replace("#include <common>", `#include <common>\n${perVertex ? "varying vec2 vFinish;" : "uniform vec2 finish;"}\n${STUDIO}`)
		.replace(
			"#include <opaque_fragment>",
			`{
				vec2 toy = ${perVertex ? "vFinish" : "finish"};
				float toyLight = toyLit( outgoingLight, diffuseColor.rgb );
				outgoingLight = toyColour( outgoingLight, toy.x ) + toyGloss( geometryNormal, geometryViewDir, geometryPosition, toy ) * toyLight;
			}
			#include <opaque_fragment>`,
		);
}

/** The gloss on a material that isn't `ToyMaterial`, kept with whatever else has been done to its shader. */
export function glossy<T extends Material>(m: T, gloss: number = FINISH.vinyl): T {
	const before = m.onBeforeCompile.bind(m);
	const key = m.customProgramCacheKey.bind(m);
	const finish = { value: new Vector2(gloss, 0) };
	m.onBeforeCompile = (shader, renderer) => {
		before(shader, renderer);
		addGloss(shader, finish);
	};
	const id = `gloss|${key()}`;
	m.customProgramCacheKey = () => id;
	return m;
}

let ramp: DataTexture | undefined;
/** How light rolls round a toy: one soft turn from a bright shade to full light, with no hard steps. */
export function toyRamp() {
	if (!ramp) {
		const n = 64;
		const data = new Uint8Array(n);
		for (let i = 0; i < n; i++) {
			const t = Math.min(1, Math.max(0, (i / (n - 1) - 0.3) / 0.62));
			data[i] = 138 + 117 * t * t * (3 - 2 * t);
		}
		ramp = new DataTexture(data, n, 1, RedFormat);
		ramp.minFilter = ramp.magFilter = LinearFilter;
		ramp.needsUpdate = true;
	}
	return ramp;
}

export type ToyMaterialParameters = MeshToonMaterialParameters & {
	/** 0 to 1: see `FINISH`. */
	gloss?: number;
	/** Hair's ring of shine, 0 to 1. */
	band?: number;
};

/**
 * What nearly everything in the games is made of: soft-shaded colour with the studio reflected in it. `perVertex`
 * reads each vertex's own finish (the `finish` attribute, `vec2(gloss, band)`), for shapes baked together.
 */
export class ToyMaterial extends MeshToonMaterial {
	#finish = { value: new Vector2(FINISH.vinyl, 0) };
	#perVertex = false;
	#patches: { key: string; apply: (shader: Shader) => void }[] = [];

	constructor({ gloss, band, ...params }: ToyMaterialParameters = {}, perVertex = false) {
		super({ gradientMap: toyRamp(), ...params });
		this.#perVertex = perVertex;
		if (gloss !== undefined) this.gloss = gloss;
		if (band !== undefined) this.band = band;
	}
	get gloss() {
		return this.#finish.value.x;
	}
	set gloss(v: number) {
		this.#finish.value.x = v;
	}
	get band() {
		return this.#finish.value.y;
	}
	set band(v: number) {
		this.#finish.value.y = v;
	}
	/** Another change to the shader, before the gloss goes on. `key` tells apart materials with different ones. */
	patch(key: string, apply: (shader: Shader) => void) {
		this.#patches.push({ key, apply });
		return this;
	}
	override onBeforeCompile(shader: Shader) {
		for (const p of this.#patches) p.apply(shader);
		addGloss(shader, this.#finish, this.#perVertex);
	}
	override customProgramCacheKey() {
		return `toy|${this.#perVertex}|${this.#patches.map((p) => p.key)}`;
	}
	override copy(source: this) {
		super.copy(source);
		this.gloss = source.gloss;
		this.band = source.band;
		this.#perVertex = source.#perVertex;
		this.#patches = [...source.#patches];
		return this;
	}
}
