import {
	Color,
	DataArrayTexture,
	DataTexture,
	DataUtils,
	DoubleSide,
	EquirectangularReflectionMapping,
	HalfFloatType,
	LinearFilter,
	LinearMipmapLinearFilter,
	LinearSRGBColorSpace,
	Material,
	MeshStandardMaterial,
	RepeatWrapping,
	RGBAFormat,
	ShaderLib,
	type Texture,
	UnsignedByteType,
	Vector4,
	type WebGLProgramParametersWithUniforms,
} from "three";
import { softwareGl } from "../world/software.ts";

/**
 * What Roxy, her clothes and her pets are made of. One physically based material draws all of it: every vertex says
 * which surface it is (`SURFACES`: denim, knit, leather, skin…), so a whole limb with its sleeve, cuff, stitching and
 * hand is still one draw call.
 *
 * Fine detail (weave, stitches, strands, grain) is one small texture array made in code, a layer to a surface. Its
 * mipmaps average out to flat, so cloth close up in the studio turns to a plain matte in town instead of shimmering.
 * Metal, glass and wet things reflect a studio painted in code (`studio()`), dimmed with the light that's falling.
 */

// ── Surfaces ──

type Surface = {
	/** Detail layer, and how many tiles of it go across one unit of Roxy (she's 2.9 tall). */
	detail: Detail;
	per: number;
	rough: number;
	metal?: number;
	/** How deep the detail is pressed into the surface. */
	bump?: number;
	/** How much the detail darkens its hollows and lightens its ridges. */
	tint?: number;
	/** Soft light caught by fibres at the edge (cloth, fur). */
	fuzz?: number;
	/** How brightly it mirrors the studio, beside its roughness: 1 is ordinary, gems are more. */
	shine?: number;
	/** Light scattered under the surface, warm where it turns away (skin). */
	flesh?: number;
	/** The ring of light round combed hair. */
	ring?: number;
	/** Lit from inside. */
	glow?: number;
	/** Each facet catches the light its own way (sequins, glitter). */
	glint?: number;
};

type Detail = keyof typeof DETAIL;

export const SURFACES = {
	skin: { detail: "smooth", per: 1, rough: 0.5, flesh: 1, shine: 0.5 },
	hair: { detail: "strands", per: 3.2, rough: 0.44, bump: 0.8, tint: 0.55, ring: 0.42, shine: 0.55 },
	/** Clipped hair, and hair in tight coils. */
	nap: { detail: "nap", per: 9, rough: 0.72, bump: 0.7, tint: 0.4, fuzz: 0.35, shine: 0.4 },
	coils: { detail: "nap", per: 4.2, rough: 0.78, bump: 1.5, tint: 0.62, fuzz: 0.4, shine: 0.4 },
	cotton: { detail: "jersey", per: 5, rough: 0.92, bump: 0.55, tint: 0.3, fuzz: 0.5, shine: 0.4 },
	fleece: { detail: "nap", per: 4.5, rough: 0.96, bump: 0.7, tint: 0.24, fuzz: 0.9, shine: 0.3 },
	rib: { detail: "rib", per: 7, rough: 0.92, bump: 1.1, tint: 0.55, fuzz: 0.5, shine: 0.35 },
	denim: { detail: "twill", per: 9, rough: 0.86, bump: 0.75, tint: 0.62, fuzz: 0.25, shine: 0.45 },
	knit: { detail: "knit", per: 3.2, rough: 0.96, bump: 1.4, tint: 0.6, fuzz: 0.7, shine: 0.3 },
	canvas: { detail: "weave", per: 5.5, rough: 0.88, bump: 0.7, tint: 0.4, fuzz: 0.25, shine: 0.45 },
	nylon: { detail: "weave", per: 11, rough: 0.4, bump: 0.12, tint: 0.05, fuzz: 0.1, shine: 0.75 },
	satin: { detail: "weave", per: 14, rough: 0.48, bump: 0.2, tint: 0.1, fuzz: 0.45, shine: 0.5 },
	leather: { detail: "grain", per: 8, rough: 0.44, bump: 0.38, tint: 0.2, shine: 0.95 },
	patent: { detail: "smooth", per: 1, rough: 0.14, shine: 1.15 },
	rubber: { detail: "smooth", per: 1, rough: 0.5, shine: 0.8 },
	plastic: { detail: "smooth", per: 1, rough: 0.26, shine: 1 },
	metal: { detail: "smooth", per: 1, rough: 0.24, metal: 1, shine: 1.35 },
	pearl: { detail: "smooth", per: 1, rough: 0.2, shine: 1.6, fuzz: 0.4 },
	gem: { detail: "smooth", per: 1, rough: 0.06, shine: 3.2, glow: 0.12 },
	fur: { detail: "fur", per: 3, rough: 0.95, bump: 1, tint: 0.4, fuzz: 1, shine: 0.3 },
	scales: { detail: "scales", per: 7, rough: 0.4, bump: 0.8, tint: 0.4, shine: 0.9 },
	straw: { detail: "weave", per: 3.4, rough: 0.7, bump: 1.6, tint: 0.7, shine: 0.6 },
	sequin: { detail: "sequin", per: 3.4, rough: 0.22, metal: 0.55, bump: 1.2, tint: 0.5, shine: 1.3, glint: 1 },
	petal: { detail: "smooth", per: 1, rough: 0.72, fuzz: 0.5, shine: 0.5 },
	wood: { detail: "strands", per: 2, rough: 0.6, bump: 0.35, tint: 0.4, shine: 0.7 },
	/** Topstitching: a strip coloured like the cloth under it, with thread drawn along it. */
	stitch: { detail: "stitch", per: 1, rough: 0.8, bump: 0.9, tint: 0, shine: 0.4 },
	/** The same in thread of the cloth's own colour. */
	tack: { detail: "stitch", per: 1, rough: 0.85, bump: 0.9, tint: 0, shine: 0.3 },
	lit: { detail: "smooth", per: 1, rough: 0.4, glow: 0.9, shine: 0.8 },
} as const satisfies Record<string, Surface>;
export type SurfaceName = keyof typeof SURFACES;
const NAMES = Object.keys(SURFACES) as SurfaceName[];
export const surfaceIndex = (s: SurfaceName) => NAMES.indexOf(s);

// ── Detail: one texture array, a layer to a kind ──

const N = 128;
const TAU = Math.PI * 2;
const fract = (x: number) => x - Math.floor(x);
const hash = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
/** Smooth noise that repeats every `p` cells both ways, so tiles meet. */
function noise(x: number, y: number, px: number, py: number) {
	const ix = Math.floor(x);
	const iy = Math.floor(y);
	const f = (a: number) => a * a * (3 - 2 * a);
	const h = (i: number, j: number) => hash(((i % px) + px) % px, ((j % py) + py) % py);
	const fx = f(x - ix);
	const fy = f(y - iy);
	const a = h(ix, iy) + (h(ix + 1, iy) - h(ix, iy)) * fx;
	const b = h(ix, iy + 1) + (h(ix + 1, iy + 1) - h(ix, iy + 1)) * fx;
	return a + (b - a) * fy;
}
/** One V of a knitted stitch: two leaning loops, `w` wide and `h` tall. */
function stitchV(u: number, v: number, cols: number, rows: number) {
	const x = fract(u * cols);
	const side = x < 0.5 ? -1 : 1;
	const across = Math.abs(x - 0.5) * 2;
	const y = fract(v * rows + side * 0 + across * 0.55);
	const body = Math.sin(Math.PI * across) ** 0.6;
	return body * (0.35 + 0.65 * Math.sin(Math.PI * y) ** 0.7);
}

/** Heights from 0 to 1 across a tile (u, v from 0 to 1, repeating), v running up or along the piece. */
const DETAIL = {
	smooth: () => 0.5,
	jersey: (u: number, v: number) => stitchV(u, v, 10, 12),
	nap: (u: number, v: number) => 0.55 * noise(u * 22, v * 22, 22, 22) + 0.45 * noise(u * 40 + 7, v * 34, 40, 34),
	rib: (u: number, v: number) => {
		const x = fract(u * 5);
		return Math.min(1, Math.sin(Math.PI * x) * 1.35) ** 1.4 * (0.86 + 0.14 * Math.sin(v * TAU * 14));
	},
	twill: (u: number, v: number) => {
		// Diagonal ridges, each broken into short floats of thread.
		const d = fract((u + v) * 9);
		const ridge = Math.sin(Math.PI * d) ** 0.8;
		const float = 0.72 + 0.28 * Math.sin((u - v) * TAU * 9 + Math.floor((u + v) * 9) * 2.4);
		return ridge * float * (0.8 + 0.2 * noise(u * 30, v * 30, 30, 30));
	},
	knit: (u: number, v: number) => stitchV(u, v, 6, 7),
	weave: (u: number, v: number) => {
		const k = 10;
		const over = (Math.floor(u * k) + Math.floor(v * k)) % 2 === 0;
		const x = Math.sin(Math.PI * fract(u * k));
		const y = Math.sin(Math.PI * fract(v * k));
		return over ? x ** 0.6 * (0.55 + 0.45 * y) : y ** 0.6 * (0.55 + 0.45 * x);
	},
	grain: (u: number, v: number) => {
		// Pebbles: how far the nearest cell's edge is.
		const k = 11;
		let a = 9;
		let b = 9;
		const x = u * k;
		const y = v * k;
		for (let j = -1; j <= 1; j++)
			for (let i = -1; i <= 1; i++) {
				const cx = Math.floor(x) + i;
				const cy = Math.floor(y) + j;
				const wx = ((cx % k) + k) % k;
				const wy = ((cy % k) + k) % k;
				const d = Math.hypot(cx + hash(wx, wy) - x, cy + hash(wy + 31, wx) - y);
				if (d < a) {
					b = a;
					a = d;
				} else if (d < b) b = d;
			}
		return Math.min(1, (b - a) * 2.6);
	},
	strands: (u: number, v: number) =>
		0.5 * noise(u * 14, v * 2, 14, 2) + 0.32 * noise(u * 30 + 3, v * 3, 30, 3) + 0.18 * noise(u * 60, v * 4, 60, 4),
	fur: (u: number, v: number) => 0.6 * noise(u * 26 + Math.sin(v * TAU) * 0.8, v * 8, 26, 8) + 0.4 * noise(u * 52, v * 13, 52, 13),
	scales: (u: number, v: number) => {
		const k = 8;
		const row = Math.floor(v * k);
		const x = fract(u * k + (row % 2) * 0.5) - 0.5;
		const y = fract(v * k) - 0.5;
		return Math.max(0, 1 - (x * x + y * y) * 3.4) ** 0.6;
	},
	sequin: (u: number, v: number) => {
		const k = 8;
		const row = Math.floor(v * k);
		const x = fract(u * k + (row % 2) * 0.5) - 0.5;
		const y = fract(v * k) - 0.5;
		const r = Math.hypot(x, y);
		const cell = Math.floor(u * k + (row % 2) * 0.5) % k;
		// Each disc hangs at its own tilt.
		return r > 0.46 ? 0 : 0.6 + (hash(cell, row) - 0.5) * x * 1.5 + (hash(row + 9, cell) - 0.5) * y * 1.5;
	},
	stitch: (u: number, v: number) => {
		const x = fract(u) - 0.5;
		const y = (fract(v) - 0.5) / 0.34;
		return Math.abs(x) > 0.36 ? 0 : Math.sqrt(Math.max(0, 1 - y * y)) * Math.min(1, (0.36 - Math.abs(x)) * 9);
	},
} as const;
const LAYERS = Object.keys(DETAIL) as Detail[];

let detail: DataArrayTexture | undefined;
/** Each layer as slope (red, green), height (blue) and, in alpha, a random number for each disc of sequins. */
function detailTexture() {
	if (detail) return detail;
	const data = new Uint8Array(N * N * 4 * LAYERS.length);
	const h = new Float32Array(N * N);
	LAYERS.forEach((name, layer) => {
		const f = DETAIL[name] as (u: number, v: number) => number;
		let mean = 0;
		for (let y = 0; y < N; y++)
			for (let x = 0; x < N; x++) {
				const z = f((x + 0.5) / N, (y + 0.5) / N);
				h[y * N + x] = z;
				mean += z / (N * N);
			}
		// The middle grey is the average height, so detail far enough away to blur leaves the colour as it was.
		const at = (x: number, y: number) => h[((y + N) % N) * N + ((x + N) % N)]!;
		for (let y = 0; y < N; y++)
			for (let x = 0; x < N; x++) {
				const i = (layer * N * N + y * N + x) * 4;
				const to = (v: number) => Math.max(0, Math.min(255, Math.round(127.5 + v * 127.5)));
				data[i] = to((at(x - 1, y) - at(x + 1, y)) * 1.6);
				data[i + 1] = to((at(x, y - 1) - at(x, y + 1)) * 1.6);
				data[i + 2] = name === "stitch" ? Math.round(at(x, y) * 255) : to((at(x, y) - mean) * 1.1);
				data[i + 3] = Math.round(
					hash(Math.floor((x / N) * 8 + (Math.floor((y / N) * 8) % 2) * 0.5) % 8, Math.floor((y / N) * 8) + 3) * 255,
				);
			}
	});
	const t = new DataArrayTexture(data, N, N, LAYERS.length);
	t.format = RGBAFormat;
	t.type = UnsignedByteType;
	t.wrapS = t.wrapT = RepeatWrapping;
	t.magFilter = LinearFilter;
	t.minFilter = LinearMipmapLinearFilter;
	t.generateMipmaps = true;
	t.anisotropy = softwareGl() ? 1 : 4;
	t.needsUpdate = true;
	detail = t;
	return t;
}

// ── The studio it reflects ──

let room: DataTexture | undefined;
/** A photographer's room: soft daylight all round, two big softboxes, a strip light and a warm floor. */
function studio() {
	if (room) return room;
	const w = 256;
	const h = 128;
	const data = new Uint16Array(w * h * 4);
	const step = (a: number, b: number, x: number) => {
		const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
		return t * t * (3 - 2 * t);
	};
	// A rectangle of light, centred at an azimuth (0 is +x, a quarter turn is +z) and a height, in radians.
	const lamp = (az: number, el: number, a: number, e: number, hw: number, hh: number, soft: number) => {
		const da = Math.abs(((a - az + Math.PI * 3) % TAU) - Math.PI) * Math.cos(el);
		return (1 - step(hw - soft, hw + soft, da)) * (1 - step(hh - soft, hh + soft, Math.abs(e - el)));
	};
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const a = ((x + 0.5) / w - 0.5) * TAU;
			const e = ((y + 0.5) / h - 0.5) * Math.PI;
			const up = step(-0.25, 0.9, e);
			const lamps =
				lamp(Math.PI * 0.68, 0.75, a, e, 0.42, 0.3, 0.06) * 7 +
				lamp(Math.PI * 0.2, 0.5, a, e, 0.16, 0.5, 0.05) * 4 +
				lamp(-Math.PI * 0.55, 0.45, a, e, 0.7, 0.22, 0.1) * 3.4;
			const rgb = [0.4 + 0.24 * up, 0.34 + 0.36 * up, 0.31 + 0.47 * up].map((c, k) => c * 0.85 + lamps * [1, 0.97, 0.92][k]!);
			const i = (y * w + x) * 4;
			for (let k = 0; k < 3; k++) data[i + k] = DataUtils.toHalfFloat(rgb[k]!);
			data[i + 3] = DataUtils.toHalfFloat(1);
		}
	const t = new DataTexture(data, w, h, RGBAFormat, HalfFloatType);
	t.mapping = EquirectangularReflectionMapping;
	t.colorSpace = LinearSRGBColorSpace;
	t.magFilter = t.minFilter = LinearFilter;
	t.needsUpdate = true;
	room = t;
	return t;
}

// ── The material ──

const table = NAMES.flatMap((name) => {
	const s: Surface = SURFACES[name];
	return [
		new Vector4(LAYERS.indexOf(s.detail), s.rough, s.metal ?? 0, s.bump ?? 0),
		new Vector4(s.fuzz ?? 0, s.tint ?? 0, s.ring ?? 0, s.shine ?? 1),
		new Vector4(s.flesh ?? 0, s.glint ?? 0, s.glow ?? 0, name === "stitch" ? 0.72 : name === "tack" ? 0.2 : 0),
	];
});

const VERTEX_HEAD = /* glsl */ `
attribute vec2 surf;
attribute vec2 weave;
uniform vec4 uSurfaces[${table.length}];
flat varying vec4 vSurfA;
flat varying vec4 vSurfB;
flat varying vec4 vSurfC;
varying vec3 vWeave;
#ifdef ALL_ROUND
	uniform float uAllRound;
	varying vec3 vAt;
	varying vec3 vFacing;
#endif
`;
const VERTEX = /* glsl */ `
{
	int s = int( surf.x + 0.5 ) * 3;
	vSurfA = uSurfaces[ s ];
	vSurfB = uSurfaces[ s + 1 ];
	vSurfC = uSurfaces[ s + 2 ];
	vWeave = vec3( weave, surf.y );
	#ifdef ALL_ROUND
		vAt = position * uAllRound;
		vFacing = normal;
	#endif
}
`;

const FRAGMENT_HEAD = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray uDetail;
flat varying vec4 vSurfA;
flat varying vec4 vSurfB;
flat varying vec4 vSurfC;
varying vec3 vWeave;
#ifdef ALL_ROUND
	varying vec3 vAt;
	varying vec3 vFacing;
#endif
#ifdef FACE
	uniform sampler2D uRelief;
	uniform float uOpen;
#endif
// Which way the texture runs across the surface, from how it changes on screen.
mat3 weaveFrame( vec3 eye, vec3 n, vec2 uv ) {
	vec3 q0 = dFdx( eye );
	vec3 q1 = dFdy( eye );
	vec2 st0 = dFdx( uv );
	vec2 st1 = dFdy( uv );
	vec3 q1perp = cross( q1, n );
	vec3 q0perp = cross( n, q0 );
	vec3 t = q1perp * st0.x + q0perp * st1.x;
	vec3 b = q1perp * st0.y + q0perp * st1.y;
	float det = max( dot( t, t ), dot( b, b ) );
	float k = det == 0.0 ? 0.0 : inversesqrt( det );
	return mat3( t * k, b * k, n );
}
`;

/** Before the colour map: the detail under this pixel, and on a face how far into the eye we're looking. */
const DETAIL_AT = /* glsl */ `
	vec4 fine;
	#ifdef ALL_ROUND
		vec3 facing = abs( normalize( vFacing ) );
		facing = pow( facing, vec3( 6.0 ) );
		facing /= facing.x + facing.y + facing.z;
		fine = texture( uDetail, vec3( vAt.zy, vSurfA.x ) ) * facing.x + texture( uDetail, vec3( vAt.xz, vSurfA.x ) ) * facing.y + texture( uDetail, vec3( vAt.xy, vSurfA.x ) ) * facing.z;
	#else
		fine = texture( uDetail, vec3( vWeave.xy, vSurfA.x ) );
	#endif
	vec2 slope = fine.xy * 2.0 - 1.0;
	#ifdef FACE
		vec4 relief = texture2D( uRelief, vMapUv );
		float eyeball = relief.a * uOpen;
	#endif
`;
const FACE_MAP = /* glsl */ `
	#ifdef FACE
		// The iris sits behind a clear dome: look from the side and it slides, as a glass eye's does.
		vec3 toEye = isOrthographic ? vec3( 0.0, 0.0, 1.0 ) : normalize( vViewPosition );
		mat3 across = weaveFrame( - vViewPosition, normalize( vNormal ), vMapUv );
		vec2 sway = vec2( dot( toEye, normalize( across[ 0 ] ) ), dot( toEye, normalize( across[ 1 ] ) ) );
		vec4 painted = texture2D( map, vMapUv - sway * vec2( 0.03, 0.036 ) * eyeball , -1.2 );
		diffuseColor *= painted;
	#else
		#include <map_fragment>
	#endif
`;
const COLOUR = /* glsl */ `
	diffuseColor.rgb *= max( 0.0, 1.0 + ( fine.z * 2.0 - 1.0 ) * vSurfB.y );
	// Thread along a seam: cream over whatever the cloth is.
	if ( vSurfC.w > 0.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb, vec3( 0.9, 0.78, 0.58 ), vSurfC.w ), smoothstep( 0.1, 0.4, fine.z ) );
`;
const ROUGH = /* glsl */ `
	float roughnessFactor = clamp( vSurfA.y - ( fine.z - 0.5 ) * 0.16 * vSurfB.y, 0.05, 1.0 );
	#ifdef FACE
		roughnessFactor = mix( roughnessFactor, 0.07, relief.b * uOpen );
	#endif
`;
const NORMAL = /* glsl */ `
	{
		#ifdef FACE
			mat3 frame = across;
			vec2 tip = relief.xy * 2.0 - 1.0;
			tip *= 1.5;
		#else
			#ifdef ALL_ROUND
				mat3 frame = weaveFrame( - vViewPosition, normal, vAt.xy + vAt.zz );
			#else
				mat3 frame = weaveFrame( - vViewPosition, normal, vWeave.xy );
			#endif
			vec2 tip = slope * vSurfA.w;
		#endif
		normal = normalize( frame * vec3( tip, 1.0 ) );
	}
`;
/** How strongly it mirrors at all, lamps and studio alike; hair mirrors in its own colour. */
const MIRROR = /* glsl */ `
	#include <lights_physical_fragment>
	{
		float strength = vSurfB.w;
		vec3 tone = mix( vec3( 1.0 ), diffuseColor.rgb / max( 0.04, max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) ), vSurfB.z > 0.0 ? 0.75 : 0.0 );
		#ifdef FACE
			strength = mix( strength, 1.0, relief.b * uOpen );
		#endif
		material.specularColor *= strength * tone;
		material.specularColorBlended *= strength * tone;
		material.specularF90 *= min( 1.0, strength );
	}
`;
/** Stands in for three's: reflections only (the scene's own lights do the filling), dimmed in the dark and in creases. */
const REFLECT = /* glsl */ `
	#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
		float dayness = clamp( dot( irradiance, vec3( 0.2126, 0.7152, 0.0722 ) ) / 1.3, 0.0, 1.15 );
		float open = mix( 1.0, vWeave.z, 0.8 );
		vec3 seen = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
		// Sequins and glitter: each one catches a lamp of its own as she turns.
		float glint = smoothstep( 0.86, 1.0, fract( fine.a * 7.0 + dot( geometryViewDir + geometryNormal, vec3( 1.7, 2.3, 0.6 ) ) ) ) * vSurfC.y;
		radiance += ( seen + glint * 5.0 ) * dayness * open;
	#endif
`;
const FINISH_OFF = /* glsl */ `
	{
		vec3 w = vec3( 0.2126, 0.7152, 0.0722 );
		float shade = vWeave.z;
		vec3 lit = reflectedLight.directDiffuse * mix( 1.0, shade, 0.55 ) + reflectedLight.indirectDiffuse * shade;
		float bright = clamp( dot( lit, w ) / max( 0.02, dot( diffuseColor.rgb * ( 1.0 - metalnessFactor ), w ) ), 0.0, 1.1 );
		// The rooms and town are drawn bright, with little shade; she keeps her form but isn't dark beside them.
		lit *= pow( clamp( bright, 0.3, 1.0 ), -0.42 );
		float turned = 1.0 - saturate( dot( normal, geometryViewDir ) );
		// Skin glows warm where it turns away and in its shade.
		lit += diffuseColor.rgb * vec3( 0.34, 0.09, 0.05 ) * vSurfC.x * ( pow( turned, 2.0 ) + 0.35 * ( 1.0 - bright ) ) * ( 0.4 + 0.6 * bright );
		// Loose fibres catch the light at the edge.
		lit += mix( diffuseColor.rgb, vec3( 1.0 ), 0.25 ) * vSurfB.x * pow( turned, 2.6 ) * 0.55 * ( 0.25 + 0.75 * bright ) * shade;
		outgoingLight = lit + ( reflectedLight.directSpecular * mix( 1.0, shade, 0.6 ) + reflectedLight.indirectSpecular ) * 1.0 + totalEmissiveRadiance;
		// The band of light round combed hair, broken up by its strands.
		if ( vSurfB.z > 0.0 ) {
			vec3 up = normalize( ( viewMatrix * vec4( -0.16, 1.0, 0.12, 0.0 ) ).xyz );
			float at = dot( normal, up ) + ( fine.z - 0.5 ) * 0.34;
			float band = exp( - pow( ( at - 0.62 ) / 0.13, 2.0 ) ) + 0.35 * exp( - pow( ( at - 0.2 ) / 0.1, 2.0 ) );
			outgoingLight += mix( diffuseColor.rgb, vec3( 1.0, 0.94, 0.86 ), 0.42 ) * band * vSurfB.z * bright * shade * ( 0.55 + 0.9 * fine.z );
		}
		outgoingLight += diffuseColor.rgb * vSurfC.z;
		#ifdef FACE
			outgoingLight += diffuseColor.rgb * eyeball * 0.34 * bright;
		#endif
		// Roll the brightest tones off softly: whites keep their folds, and colours stay the colour that was picked.
		float top = max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) );
		if ( top > 0.72 ) outgoingLight *= ( 0.72 + 0.28 * tanh( ( top - 0.72 ) / 0.42 ) ) / top;
	}
	#include <opaque_fragment>
`;

/**
 * Without a graphics chip (`softwareGl`) she's drawn plainly: the same shapes, colours and weave in soft even light, with
 * no reflections and no relief. Working those out for every pixel on the processor takes half as long again as the scene.
 */
const PLAIN_AT = /* glsl */ `
	#ifdef ALL_ROUND
		vec4 fine = vec4( 0.5 );
	#else
		vec4 fine = texture( uDetail, vec3( vWeave.xy, vSurfA.x ) );
	#endif
	vec2 slope = vec2( 0.0 );
	#include <map_fragment>
`;
const PLAIN_OFF = /* glsl */ `
	{
		vec3 w = vec3( 0.2126, 0.7152, 0.0722 );
		outgoingLight *= mix( 1.0, vWeave.z, 0.7 );
		// Lifted in her shade, as the full version is, so she isn't dark beside the bright rooms.
		outgoingLight *= pow( clamp( dot( outgoingLight, w ) / max( 0.02, dot( diffuseColor.rgb, w ) ), 0.3, 1.0 ), -0.42 );
		outgoingLight += diffuseColor.rgb * vSurfC.z;
	}
	#include <opaque_fragment>
`;

type Shader = WebGLProgramParametersWithUniforms;

/** `allRound` lays the detail on from three sides by position, for generated models whose own texture map can't. */
export class RoxyMaterial extends MeshStandardMaterial {
	readonly #face: { uRelief: { value: Texture | null }; uOpen: { value: number } } | undefined;
	readonly #allRound: { value: number } | undefined;
	readonly #patch: { key: string; apply: (s: Shader) => void } | undefined;
	constructor(
		opts: {
			map?: Texture | null;
			relief?: boolean;
			allRound?: number;
			patch?: { key: string; apply: (s: Shader) => void };
			see?: boolean;
		} = {},
	) {
		super({
			vertexColors: true,
			map: opts.map ?? null,
			envMap: softwareGl() ? null : studio(),
			roughness: 1,
			metalness: 0,
			transparent: !!opts.see,
		});
		if (opts.relief) this.#face = { uRelief: { value: null }, uOpen: { value: 1 } };
		if (opts.allRound) this.#allRound = { value: opts.allRound };
		this.#patch = opts.patch;
		this.defines = { ...(!softwareGl() && { STANDARD: "" }), ...(opts.relief && { FACE: "" }), ...(opts.allRound && { ALL_ROUND: "" }) };
	}
	/** A face's bumps and hollows, and whether its eyes are open. */
	setFace(relief: Texture, open: boolean) {
		if (!this.#face) return;
		this.#face.uRelief.value = relief;
		this.#face.uOpen.value = open ? 1 : 0;
	}
	override onBeforeCompile(shader: Shader) {
		shader.uniforms.uSurfaces = { value: table };
		shader.uniforms.uDetail = { value: detailTexture() };
		if (this.#face) Object.assign(shader.uniforms, this.#face);
		if (this.#allRound) shader.uniforms.uAllRound = this.#allRound;
		const plain = softwareGl();
		if (plain) {
			shader.vertexShader = ShaderLib.lambert.vertexShader;
			shader.fragmentShader = ShaderLib.lambert.fragmentShader;
		}
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", `#include <common>\n${VERTEX_HEAD}`)
			.replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTEX}`);
		const head = `#include <normalmap_pars_fragment>\n${FRAGMENT_HEAD}`;
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <normalmap_pars_fragment>", head)
			.replace("#include <map_fragment>", plain ? PLAIN_AT : DETAIL_AT + FACE_MAP)
			.replace("#include <color_fragment>", `#include <color_fragment>\n${COLOUR}`)
			.replace("#include <opaque_fragment>", plain ? PLAIN_OFF : FINISH_OFF);
		if (!plain)
			shader.fragmentShader = shader.fragmentShader
				.replace("#include <roughnessmap_fragment>", ROUGH)
				.replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSurfA.z;")
				.replace("#include <normal_fragment_maps>", NORMAL)
				.replace("#include <lights_physical_fragment>", MIRROR)
				.replace("#include <lights_fragment_maps>", REFLECT);
		this.#patch?.apply(shader);
	}
	override customProgramCacheKey() {
		return `roxy|${!!this.#face}|${!!this.#allRound}|${this.#patch?.key ?? ""}`;
	}
}

let plain: RoxyMaterial | undefined;
const printed = new WeakMap<Texture, RoxyMaterial>();
/** The material baked parts share: one for everything plain, and one for each printed fabric. */
export function roxyMaterial(map: Texture | null) {
	if (!map) {
		plain ??= new RoxyMaterial();
		return plain;
	}
	let m = printed.get(map);
	if (!m) {
		m = new RoxyMaterial({ map });
		printed.set(map, m);
	}
	return m;
}

/** Lets go of a printed fabric's material along with its texture. */
export function forgetPrint(map: Texture) {
	printed.get(map)?.dispose();
	printed.delete(map);
}

/**
 * What a shape inside a `Part` is made of, before it's baked: a note of its colour, surface and print. It's never
 * drawn itself, so it costs the graphics chip nothing.
 */
export class Stuff extends Material {
	readonly isStuff = true;
	color = new Color("#ffffff");
	of: SurfaceName = "cotton";
	map: Texture | null = null;
	get both() {
		return this.side === DoubleSide;
	}
}
