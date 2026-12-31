import {
	Color,
	DataTexture,
	DoubleSide,
	LinearFilter,
	type Material,
	MeshStandardMaterial,
	NearestFilter,
	RGBAFormat,
	ShaderMaterial,
	type Texture,
	Vector2,
	Vector3,
} from "three";
import { N, SIZE } from "../sim/data.ts";

/** What every surface in the city reads each frame. One object, shared, so setting it once lights them all. */
export const world = {
	time: { value: 0 },
	/** 0 by day, 1 at night. */
	night: { value: 0 },
	/** What the map says about each tile: see `writeTiles`. */
	tiles: { value: tileTexture() as Texture },
	/** 1 while a map is laid over the city. */
	lens: { value: 0 },
	/** 1 when the map is about the roads themselves. */
	lensRoad: { value: 0 },
	lensLow: { value: new Color(0x2a3350) },
	lensMid: { value: new Color(0x57c7c0) },
	lensHigh: { value: new Color(0xe8d667) },
	/** The lot lines, while something is being placed. */
	grid: { value: 0 },
	/** Rows of windows are drawn finer on a good screen. */
	fine: { value: 1 },
	storm: { value: 0 },
	sun: { value: new Vector3(0.4, 0.8, 0.3) },
	sky: { value: new Color(0x9fd0e6) },
	horizon: { value: new Color(0xf6dcc0) },
	glow: { value: 0 },
	view: { value: new Vector2(1, 1) },
};

function tileTexture() {
	const t = new DataTexture(new Uint8Array(SIZE * 4), N, N, RGBAFormat);
	t.magFilter = NearestFilter;
	t.minFilter = NearestFilter;
	t.needsUpdate = true;
	return t;
}
/** The same map, blurred between tiles, for colours that shouldn't look blocky. */
export const softTiles = { value: softTexture() as Texture };
function softTexture() {
	const t = new DataTexture(new Uint8Array(SIZE * 4), N, N, RGBAFormat);
	t.magFilter = LinearFilter;
	t.minFilter = LinearFilter;
	t.needsUpdate = true;
	return t;
}

const HASH = /* glsl */ `
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
`;
const CLOUD = /* glsl */ `
// Slow cloud shadows, by day.
float cloudy(vec2 p){ float n=vnoise(p*.05+time*vec2(.02,.012))*.66+vnoise(p*.13-time*vec2(.012,.02))*.34; return 1.-.38*smoothstep(.5,.7,n)*(1.-night); }
`;
const LENS = /* glsl */ `
vec3 lensRamp(float v){ return v<.5?mix(lensLow,lensMid,v*2.):mix(lensMid,lensHigh,v*2.-1.); }
`;

/**
 * The one material every building, car, drone and tree shares. Windows are drawn here, by the wall's own size, so they
 * stay sharp at any distance and cost no triangles. `live` is per building: a seed, whether it has power, how full it
 * is, and a flash from being built or upgraded.
 */
export function cityMaterial(kind: "instanced" | "ghost" = "instanced") {
	const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04, side: kind === "ghost" ? DoubleSide : 0 });
	m.customProgramCacheKey = () => `lumen-city-${kind}`;
	m.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, world, { soft: softTiles });
		s.vertexShader = s.vertexShader
			.replace(
				"#include <common>",
				`#include <common>
attribute float part; attribute vec2 wall; attribute vec4 live;
varying float vPart; varying vec2 vWall; varying vec4 vLive; varying vec3 vWorld; varying float vHeight;
uniform float time;`,
			)
			.replace(
				"#include <begin_vertex>",
				`#include <begin_vertex>
vPart=part; vWall=wall; vLive=live; vHeight=position.y;
if(part>4.5&&part<5.5){ float a=time*(1.1+fract(live.x*7.)*.5)*(.2+live.y)+live.x*20.; float c=cos(a),s2=sin(a); vec2 q=transformed.xy-vec2(0.,1.52); transformed.xy=vec2(q.x*c-q.y*s2,q.x*s2+q.y*c)+vec2(0.,1.52); }
if(part>3.5&&part<4.5){ transformed.x+=sin(time*1.3+instanceMatrix[3].x*2.+position.y*3.)*.012*position.y; }`,
			)
			.replace(
				"#include <project_vertex>",
				`#include <project_vertex>
vWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`,
			);
		s.fragmentShader = s.fragmentShader
			.replace(
				"#include <common>",
				`#include <common>
varying float vPart; varying vec2 vWall; varying vec4 vLive; varying vec3 vWorld; varying float vHeight;
uniform float time,night,lens,fine,storm; uniform vec3 lensLow,lensMid,lensHigh; uniform sampler2D soft;
${HASH}${CLOUD}${LENS}
float pane,lit,glassy,bulb;
// 1 on a line every whole step of x, as wide as w, however far off it is.
float rule(float x,float w){ float d=fwidth(x); float f=abs(fract(x-.5)-.5); return (1.-smoothstep(w,w+d*1.2,f))*clamp(1.6-d*3.,0.,1.); }`,
			)
			.replace(
				"#include <color_fragment>",
				`#include <color_fragment>
pane=0.; lit=0.; glassy=0.; bulb=1.;
if(vPart>.5&&vPart<1.5){
 // Every building gets its own render, brick or glass, and one of four ways of setting its windows.
 float pale=smoothstep(.4,.75,dot(diffuseColor.rgb,vec3(.3,.55,.15))); float pick=fract(vLive.x*7.31)*7.;
 vec3 coat=pick<1.?vec3(.98,.66,.5):pick<2.?vec3(1.,.86,.6):pick<3.?vec3(.7,.86,.74):pick<4.?vec3(.66,.8,.95):pick<5.?vec3(.96,.74,.74):vec3(1.);
 vec3 dye=pick<2.?vec3(.7,1.15,1.1):pick<3.5?vec3(1.25,.85,1.1):pick<5.?vec3(.75,.95,1.4):vec3(1.);
 diffuseColor.rgb*=mix(dye,coat,pale);
 float way=fract(vLive.x*31.7); vec2 cells=way<.78?vec2(12.,13.):vec2(6.,8.);
 vec2 lo=way<.32?vec2(.14,.2):way<.56?vec2(.015,.3):way<.78?vec2(.2,.04):vec2(.06,.12);
 vec2 hi=way<.32?vec2(.88,.8):way<.56?vec2(.985,.82):way<.78?vec2(.8,.97):vec2(.95,.86);
 vec2 g=vWall*cells; vec2 w=fwidth(g); vec2 f=fract(g);
 vec2 e=max(w,vec2(.02));
 vec2 on=smoothstep(lo-e*.5,lo+e*.5,f)*(1.-smoothstep(hi-e*.5,hi+e*.5,f));
 float blur=clamp(max(w.x,w.y)*1.3-.35,0.,1.);
 pane=mix(on.x*on.y,(hi.x-lo.x)*(hi.y-lo.y)*.95,blur);
 float seed=floor(vLive.x*97.); float h=hash12(floor(g)+seed);
 // Some places are busy after dark and some have gone to bed. Now and then a light goes on or off.
 float busy=mix(.07,.6,pow(fract(vLive.x*5.37),1.35))*(.3+.7*vLive.z);
 float shift=hash12(floor(g)+seed+floor(time*.045+h*9.)); float story=step(.9,hash12(vec2(floor(g.y),seed)))*step(.35,h);
 float home=max(step(shift,busy),story*step(.25,busy));
 lit=pane*mix(home,busy*.8,blur); bulb=mix(.45+1.25*h*h,.8,blur);
 vec3 glassTone=mix(diffuseColor.rgb*.3,vec3(.1,.24,.3),.62);
 diffuseColor.rgb=mix(diffuseColor.rgb,glassTone*(.8+.4*h*(1.-blur)),pane*.94);
 glassy=pane;
}
if(vPart>2.5&&vPart<3.5){ glassy=.9; vec2 g=vWall*vec2(9.); vec2 w=fwidth(g); vec2 f=abs(fract(g)-.5); float mull=smoothstep(.44-w.x,.46,f.x)*step(w.x,.5); diffuseColor.rgb=mix(diffuseColor.rgb*.7,vec3(.75),mull*.5); lit=.2; }
if(vPart>5.5&&vPart<6.5){
 // A flat roof: felt laid in sheets, a colour of its own, stains where the rain sits, and what's let into it.
 float far=clamp(max(fwidth(vWall.x),fwidth(vWall.y))*26.-.25,0.,1.);
 float kind=fract(vLive.x*17.3)*6.; float grey=dot(diffuseColor.rgb,vec3(.3,.55,.15));
 vec3 felt=kind<1.?vec3(.3,.19,.15):kind<2.?vec3(.2,.27,.25):kind<3.?vec3(.4,.39,.36):kind<4.?vec3(.17,.21,.27):kind<5.?vec3(.31,.29,.26):vec3(.22,.23,.25);
 diffuseColor.rgb=mix(felt,diffuseColor.rgb,smoothstep(.3,.6,grey)*.75);
 vec2 s=vWall*vec2(3.4,7.); s.x+=hash12(vec2(floor(s.y),7.))*.9; float sheet=hash12(floor(s)+floor(vLive.x*61.));
 diffuseColor.rgb*=mix(.84+.3*sheet,1.,far*.7);
 diffuseColor.rgb*=1.-.3*max(rule(s.y,.05),rule(s.x,.025));
 float worn=vnoise(vWorld.xz*5.)*.65+vnoise(vWorld.xz*17.)*.35;
 diffuseColor.rgb*=.8+.42*worn; diffuseColor.rgb*=1.+.22*(hash12(floor(vWall*150.))-.5)*(1.-far);
 float pool=smoothstep(.6,.72,vnoise(vWorld.xz*3.3+9.)); diffuseColor.rgb*=1.-.32*pool; glassy=pool*(.3+.6*storm);
 // Skylights, grilles and hatches, each with the shadow it would throw.
 vec2 q=vWall*6.; vec2 id=floor(q); vec2 f=fract(q); vec2 w=fwidth(q); float h=hash12(id+floor(vLive.x*43.)*3.);
 if(h>.72){
  vec2 half_=h>.88?vec2(.36,.22):h>.8?vec2(.24,.24):vec2(.16,.3);
  vec2 d=abs(f-.5)-half_; float box=1.-smoothstep(-w.x,w.x*.5,max(d.x,d.y)); vec2 e=abs(f-vec2(.57,.58))-half_; float shade=1.-smoothstep(-.02,.06,max(e.x,e.y));
  diffuseColor.rgb*=1.-.45*shade*(1.-box);
  float rim=box*smoothstep(-.07,-.04,max(d.x,d.y));
  if(h>.88){ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.2,.24),box); lit=(box-rim)*step(.35,fract(h*91.))*.8; glassy=max(glassy,box-rim); }
  else if(h>.8) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.43,.42)*(.45+.55*step(.5,fract(f.y*9.))*(1.-far)+.27*far),box);
  else diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.49,.45),box);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.56,.53),rim);
 }
}
if(vPart>6.5){
 // Ribbed metal in sheets, painted once and rained on since.
 float kind=fract(vLive.x*23.1)*6.; vec3 coat=kind<1.?vec3(1.12,.8,.56):kind<2.?vec3(.6,.86,1.1):kind<3.?vec3(.74,1.02,.82):kind<4.?vec3(1.,.98,.92):kind<5.?vec3(.72,.98,1.02):vec3(.88,.95,1.02);
 float grey=dot(diffuseColor.rgb,vec3(.3,.55,.15)); diffuseColor.rgb=mix(diffuseColor.rgb,coat*max(grey*1.08,.34),.8);
 float rib=vWall.x*44.; float rw=fwidth(rib); diffuseColor.rgb*=1.+.2*sin(rib*6.2832)*clamp(1.-rw*1.8,0.,1.);
 vec2 s=vec2(vWall.x*5.5,vWall.y*7.); diffuseColor.rgb*=.9+.18*hash12(floor(s)+floor(vLive.x*53.)); diffuseColor.rgb*=1.-.35*max(rule(s.y,.035),rule(s.x,.02));
 float run=vnoise(vec2(vWall.x*26.,vWall.y*2.2+vLive.x*30.))*.6+vnoise(vec2(vWall.x*70.,vWall.y*4.))*.4;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.22,.15),smoothstep(.6,.9,run)*.4);
 float grime=vnoise(vWorld.xz*9.+vWorld.y*7.); diffuseColor.rgb*=(.88+.16*grime)*mix(.72,1.,smoothstep(0.,.25,vHeight));
}
// Settled dust low down on the walls, and a little unevenness, so nothing is flat.
if(vPart<1.5){ float grime=vnoise(vWorld.xz*9.+vWorld.y*7.); diffuseColor.rgb*=.93+.1*grime; diffuseColor.rgb*=mix(.8,1.,smoothstep(0.,.22,vHeight)); }
if(vPart>3.5&&vPart<4.5){ diffuseColor.rgb*=.72+.5*smoothstep(0.,.5,fract(vHeight*2.3))+.16*vnoise(vWorld.xz*14.); }
diffuseColor.rgb*=cloudy(vWorld.xz-vWorld.y*.4);
// An empty or cut-off place goes dull.
// Down between towers less of the sky gets in.
{ vec2 u=(vWorld.xz+${(N / 2).toFixed(1)})/${N}.; float near=0.;
 for(int k=0;k<4;k++){ vec2 o=vec2(k<2?float(k*2-1):0.,k<2?0.:float(k*2-5))*.95/${N}.; near+=max(texture2D(soft,u+o).a*5.1-vWorld.y,0.); }
 diffuseColor.rgb*=mix(1.,.42,1.-exp(-near*.24)); }
// Pale roofs in full sun would burn out, so they take a little less of it.
{ float up=max(inverseTransformDirection(normalize(vNormal),viewMatrix).y,0.); float pale=smoothstep(.45,.95,dot(diffuseColor.rgb,vec3(.3,.55,.15))); diffuseColor.rgb*=1.-.42*up*pale; }
float alive=clamp(vLive.y*.55+vLive.z*.8,0.,1.);
diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15)))*.62,diffuseColor.rgb,.25+.75*alive);
if(lens>.001){ vec4 t=texture2D(soft,(vWorld.xz+${(N / 2).toFixed(1)})/${N}.); vec3 c=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),lensRamp(t.g),.72); diffuseColor.rgb=mix(diffuseColor.rgb,c*.95,lens); }`,
			)
			.replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(roughness,.12,glassy);")
			.replace("#include <metalnessmap_fragment>", "float metalnessFactor=mix(vPart>6.5?.22:metalness,.55,glassy);")
			.replace(
				"#include <emissivemap_fragment>",
				`#include <emissivemap_fragment>
float on=vLive.y; float dusk=max(night,storm*.8);
float tone=fract(vLive.x*13.7); vec3 lamp=tone<.5?vec3(1.,.68,.36):tone<.74?vec3(1.,.84,.6):tone<.92?vec3(.66,.88,1.):vec3(1.,.55,.72);
if(vPart>2.5&&vPart<3.5) lamp=vec3(.05,.24,.23);
totalEmissiveRadiance+=lamp*lit*bulb*on*dusk*1.3*(1.-lens*.8);
if(vPart>1.5&&vPart<2.5) totalEmissiveRadiance+=vColor.rgb*on*(.3+dusk*1.5)*(1.-lens*.6)*min(1.,.42/dot(vColor.rgb,vec3(.25,.65,.1)));
// A sweep of light climbs it as it's built or grows.
float sweep=smoothstep(.16,0.,abs(vHeight-(1.-vLive.w)*5.2))*step(.001,vLive.w);
totalEmissiveRadiance+=vec3(.34,.94,.75)*sweep*2.2;
// City light from the streets, near the ground.
totalEmissiveRadiance+=diffuseColor.rgb*vec3(.5,.62,.75)*dusk*on*.3*exp(-vHeight*2.2);`,
			);
		if (kind === "ghost")
			s.fragmentShader = s.fragmentShader.replace(
				"#include <opaque_fragment>",
				`#include <opaque_fragment>
float scan=.6+.4*sin(vWorld.y*46.-time*5.); vec3 tint=vLive.y>.5?vec3(.36,1.,.78):vec3(1.,.38,.68);
gl_FragColor=vec4(mix(outgoingLight,tint,.62)*(.75+.35*scan),.72);`,
			);
	};
	if (kind === "ghost") {
		m.transparent = true;
		m.depthWrite = false;
	}
	return m;
}

/** The generated models carry a picture instead of paint. Their teal glass lights up after dark. */
export function modelMaterial(map: Texture | null) {
	const m = new MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.06 });
	m.customProgramCacheKey = () => "lumen-model";
	m.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, world, { soft: softTiles });
		s.vertexShader = s.vertexShader
			.replace(
				"#include <common>",
				"#include <common>\nattribute vec4 live; varying vec4 vLive; varying vec3 vWorld; varying float vHeight;",
			)
			.replace(
				"#include <project_vertex>",
				"#include <project_vertex>\nvLive=live; vHeight=position.y; vWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;",
			);
		s.fragmentShader = s.fragmentShader
			.replace(
				"#include <common>",
				`#include <common>\nvarying vec4 vLive; varying vec3 vWorld; varying float vHeight; uniform float night,lens,storm,time; uniform vec3 lensLow,lensMid,lensHigh; uniform sampler2D soft;${HASH}${CLOUD}${LENS}\nfloat glassy;`,
			)
			.replace(
				"#include <color_fragment>",
				`#include <color_fragment>
diffuseColor.rgb*=cloudy(vWorld.xz-vWorld.y*.4); vec3 raw=diffuseColor.rgb; glassy=smoothstep(.02,.16,min(raw.g,raw.b)-raw.r)*step(raw.g*.8,raw.b);
diffuseColor.rgb=mix(vec3(dot(raw,vec3(.33)))*.6,raw,.3+.7*vLive.y);
// Pale roofs in full sun would burn out, so they take a little less of it.
{ float up=max(inverseTransformDirection(normalize(vNormal),viewMatrix).y,0.); float pale=smoothstep(.45,.95,dot(diffuseColor.rgb,vec3(.3,.55,.15))); diffuseColor.rgb*=1.-.45*up*pale; }
if(lens>.001){ vec4 t=texture2D(soft,(vWorld.xz+${(N / 2).toFixed(1)})/${N}.); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(dot(raw,vec3(.33))),lensRamp(t.g),.78)*.95,lens); }`,
			)
			.replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(roughness,.14,glassy);")
			.replace("#include <metalnessmap_fragment>", "float metalnessFactor=mix(metalness,.5,glassy);")
			.replace(
				"#include <emissivemap_fragment>",
				`#include <emissivemap_fragment>
float dusk=max(night,storm*.8);
totalEmissiveRadiance+=mix(vec3(.34,.94,.78),vec3(1.,.8,.52),.45)*glassy*dusk*vLive.y*1.1*(1.-lens);
totalEmissiveRadiance+=raw*vec3(.5,.62,.75)*dusk*vLive.y*.26;
float sweep=smoothstep(.16,0.,abs(vHeight-(1.-vLive.w)*3.))*step(.001,vLive.w);
totalEmissiveRadiance+=vec3(.34,.94,.75)*sweep*2.2;`,
			);
	};
	return m;
}

/**
 * Roads, one slab a tile. `road` is per tile: which sides carry on (1 south, 2 east, 4 north, 8 west), its tier, how
 * full it is and whether it has power.
 */
export function roadMaterial() {
	const m = new MeshStandardMaterial({ roughness: 0.7, metalness: 0.08 });
	m.customProgramCacheKey = () => "lumen-road";
	m.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, world);
		s.vertexShader = s.vertexShader
			.replace(
				"#include <common>",
				"#include <common>\nattribute vec4 road; varying vec4 vRoad; varying vec2 vAt; varying float vUp; varying vec2 vMap;",
			)
			.replace(
				"#include <begin_vertex>",
				"#include <begin_vertex>\nvRoad=road; vAt=position.xz; vUp=normal.y; vMap=(instanceMatrix*vec4(position,1.)).xz;",
			);
		s.fragmentShader = s.fragmentShader
			.replace(
				"#include <common>",
				`#include <common>\nvarying vec4 vRoad; varying vec2 vAt; varying float vUp; varying vec2 vMap; uniform float time,night,lens,lensRoad,storm; uniform vec3 lensLow,lensMid,lensHigh; ${HASH}${CLOUD}${LENS}
float has(float bit){ return step(1.,mod(floor(vRoad.x/bit),2.)); }
vec3 laneGlow; float wet;`,
			)
			.replace(
				"#include <color_fragment>",
				`#include <color_fragment>
laneGlow=vec3(0.);
{
 vec2 p=vAt; float s=has(1.),e=has(2.),n=has(4.),w=has(8.); float hw=.34;
 // How far inside the roadway this is: the middle square, plus an arm to each side that carries on.
 float mid=max(abs(p.x),abs(p.y))-hw;
 float d=mid;
 if(s>.5) d=min(d,max(abs(p.x)-hw,-p.y)); if(n>.5) d=min(d,max(abs(p.x)-hw,p.y));
 if(e>.5) d=min(d,max(abs(p.y)-hw,-p.x)); if(w>.5) d=min(d,max(abs(p.y)-hw,p.x));
 float a=fwidth(vAt.x)+fwidth(vAt.y)+.002;
 float inside=1.-smoothstep(-a,a,d);
 float edge=(1.-smoothstep(.012,.012+a,abs(d+.03)));
 float fast=step(1.5,vRoad.y);
 float grain=vnoise(vMap*26.)*.5+vnoise(vMap*7.)*.5;
 vec3 walk=vec3(.61,.62,.62)*(.88+.16*grain); vec2 slabs=abs(fract(vMap*5.)-.5); walk*=1.-.14*smoothstep(.46,.49,max(slabs.x,slabs.y))*step(a,.05);
 vec3 tar=mix(vec3(.13,.15,.19),vec3(.17,.16,.24),fast)*(.85+.3*grain);
 vec3 c=mix(walk,tar,inside);
 // Dashes down the middle of a straight, and stop bars at a crossing.
 float arms=s+e+n+w; float ns=step(1.5,s+n)*step(e+w,.5), ew=step(1.5,e+w)*step(s+n,.5);
 float dash=ns*(1.-smoothstep(.013,.013+a,abs(p.x)))*step(.5,fract(p.y*4.+.25))+ew*(1.-smoothstep(.013,.013+a,abs(p.y)))*step(.5,fract(p.x*4.+.25));
 float zebra=0.;
 if(arms>2.5){ float r=max(abs(p.x),abs(p.y)); float t=abs(p.x)>abs(p.y)?p.y:p.x; float side=abs(p.x)>abs(p.y)?(p.x>0.?e:w):(p.y>0.?s:n); zebra=side*step(.37,r)*step(r,.46)*step(.5,fract(t*11.))*step(abs(t),hw-.05); }
 c=mix(c,vec3(.86,.88,.86),(dash*.8+zebra*.7)*inside);
 float up=step(.5,vUp);
 vec3 strip=mix(vec3(.28,.95,.74),vec3(.66,.5,1.),fast);
 float flow=.65+.35*sin((p.x+p.y+vMap.x+vMap.y)*9.-time*(3.+fast*4.));
 c=mix(c,strip*.55,edge*up*.8);
 laneGlow=strip*edge*up*vRoad.w*(.25+1.5*max(night,storm*.7))*flow+vec3(1.,.8,.55)*inside*up*vRoad.w*max(night,storm*.7)*.045;
 // Tail lights smear along a busy road after dark.
 laneGlow+=vec3(1.,.42,.6)*inside*up*night*vRoad.w*clamp(vRoad.z,0.,1.4)*.16*(ns*exp(-pow((p.x-.15)*14.,2.))+ew*exp(-pow((p.y-.15)*14.,2.)));
 diffuseColor.rgb=mix(vec3(.5,.51,.52),c,up);
 if(lens>.001){ float v=clamp(vRoad.z/1.3,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.2,.22,.27),lensRamp(v),inside*lensRoad),lens); laneGlow*=1.-lens*.8; }
 diffuseColor.rgb*=cloudy(vMap); wet=storm*inside;
}`,
			)
			.replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(roughness,.2,wet);")
			.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=laneGlow;");
	};
	return m;
}

/** The land: grass, sand and paving, with what's been zoned, what's owned and any map drawn straight on it. */
export function landMaterial(shore: Texture) {
	const m = new MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
	m.customProgramCacheKey = () => "lumen-land";
	m.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, world, { soft: softTiles, shore: { value: shore } });
		s.vertexShader = s.vertexShader
			.replace("#include <common>", "#include <common>\nvarying vec3 vWorld;")
			.replace("#include <begin_vertex>", "#include <begin_vertex>\nvWorld=position;");
		s.fragmentShader = s.fragmentShader
			.replace(
				"#include <common>",
				`#include <common>\nvarying vec3 vWorld; uniform sampler2D tiles,soft,shore; uniform float time,night,lens,grid; uniform vec3 lensLow,lensMid,lensHigh; ${HASH}${CLOUD}${LENS}\nvec3 marks;`,
			)
			.replace(
				"#include <color_fragment>",
				`#include <color_fragment>
marks=vec3(0.);
{
 vec2 q=vWorld.xz; float big=vnoise(q*.13),mid=vnoise(q*.7),small=vnoise(q*5.),grit=vnoise(q*19.);
 vec3 grass=mix(vec3(.13,.3,.13),vec3(.3,.42,.14),big*.6+mid*.4); grass*=.82+.24*small+.16*grit;
 vec3 rock=mix(vec3(.38,.36,.36),vec3(.55,.51,.47),mid)*(.8+.3*small);
 // Woods lie over the hills in patches, darker in the folds.
 float wood=smoothstep(.36,.5,vnoise(q*.07+7.)*.7+mid*.3)*smoothstep(.2,1.3,vWorld.y); float crowns=.55+.45*smoothstep(.2,.8,vnoise(q*2.6)*.6+small*.4);
 grass=mix(grass,vec3(.05,.15,.09)*(.55+1.1*crowns),wood*.92);
 vec3 c=mix(grass,rock,smoothstep(6.,13.,vWorld.y+mid*4.)*(1.-wood*.5)*.85);
 c=mix(c,vec3(.93,.95,.98),smoothstep(13.,17.,vWorld.y+small*2.));
 c=mix(vec3(.83,.75,.58)*(.86+.2*grit),c,smoothstep(-.34,-.1,vWorld.y-.1*mid));
 vec2 uv=(q+${(N / 2).toFixed(1)})/${N}.;
 if(uv.x>0.&&uv.y>0.&&uv.x<1.&&uv.y<1.){
  vec4 t=texture2D(tiles,uv); vec4 b=texture2D(soft,uv);
  float code=floor(t.r*255.+.5); vec2 f=fract(q); float a=fwidth(q.x)+fwidth(q.y);
  vec2 r=abs(f-.5); float box=max(r.x,r.y);
  float line=smoothstep(.5-a*.9,.5-a*.2,box)*(1.-smoothstep(.15,.5,a));
  vec3 zone=code<1.5?vec3(0.):code<2.5?vec3(.2,.86,.64):code<3.5?vec3(.6,.45,1.):vec3(.74,.9,.2);
  if(code>.5&&code<1.5) c=mix(c,vec3(.56,.57,.56)*(.86+.2*grit),.9); // paved
  if(code>1.5&&code<4.5){ float rim=smoothstep(.40-a,.40,box)*(1.-smoothstep(.45,.45+a,box)); float hatch=step(.72,fract((q.x+q.y)*3.));
   c=mix(c,mix(vec3(.5,.48,.4),zone,.45)*(.85+.2*grit),.72); c=mix(c,zone,rim*.85+hatch*.13*(1.-step(.4,box))); marks+=zone*(rim*.5+.05)*(.25+night*.55); }
  if(code>4.5) c=mix(c,vec3(.33,.31,.31)*(.7+.6*small),.85); // rubble
  float own=t.b; float near=texture2D(soft,uv).b;
  c=mix(mix(vec3(dot(c,vec3(.33))),c,.45)*.74,c,smoothstep(.45,.55,own));
  float fence=(1.-smoothstep(.0,.07+a,abs(near-.5)))*step(.02,near)*step(near,.98)*step(.45,fract((q.x+q.y)*1.5-time*.12));
  marks+=vec3(.9,.95,1.)*fence*.4;
  c=mix(c,c*1.5+.07,line*grid*.65*step(.5,own));
  if(lens>.001){ vec3 g=mix(lensRamp(b.g),vec3(.16,.18,.24),.12); g=mix(vec3(.15,.17,.22),g,step(.5,own)); g*=1.-line*.18; c=mix(c,g,lens); marks*=1.-lens; }
 }
 diffuseColor.rgb=c*mix(cloudy(q),1.,lens)*mix(1.,mix(.5,1.,exp(-texture2D(soft,uv).a*5.1*.4)),(1.-lens)*step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.));
}`,
			)
			.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=marks;");
	};
	return m;
}

/** The bay. Ripples, sun glitter, foam along the shore, and the spire's light lying on it at night. */
export function waterMaterial(shore: Texture, rings: { value: number }) {
	return new ShaderMaterial({
		uniforms: { ...world, shore: { value: shore }, rings, fogColor: { value: new Color() }, fogNear: { value: 1 }, fogFar: { value: 1 } },
		fog: true,
		vertexShader: `varying vec3 vWorld; varying float vFogDepth; void main(){ vec4 w=modelMatrix*vec4(position,1.); vWorld=w.xyz; vec4 v=viewMatrix*w; vFogDepth=-v.z; gl_Position=projectionMatrix*v; }`,
		fragmentShader: `
varying vec3 vWorld; varying float vFogDepth; uniform float time,night,storm,rings,lens; uniform vec3 sun,sky,horizon,fogColor; uniform float fogNear,fogFar; uniform sampler2D shore;
${HASH}
float wave(vec2 p){ float t=time*.35; return vnoise(p*1.1+vec2(t,t*.6))*.5+vnoise(p*2.7-vec2(t*.8,t*1.1))*.3+vnoise(p*6.3+vec2(t*1.6,-t))*.2; }
void main(){
 vec2 p=vWorld.xz; float far=clamp(vFogDepth/110.,0.,1.);
 float e=.12+far*.5; float rough=(.55+storm*.9)*(1.-far*.92);
 float h=wave(p),hx=wave(p+vec2(e,0.)),hz=wave(p+vec2(0.,e));
 vec3 n=normalize(vec3((h-hx)*rough/e*.35,1.,(h-hz)*rough/e*.35));
 vec3 v=normalize(cameraPosition-vWorld); float fres=.04+.9*pow(1.-max(dot(n,v),0.),4.);
 float edge=(p.y+${(N / 2).toFixed(1)})-texture2D(shore,vec2((p.x+80.)/160.,.5)).r;
 vec3 deep=mix(vec3(.035,.2,.27),vec3(.012,.035,.075),night); vec3 shallow=mix(vec3(.17,.52,.5),vec3(.03,.1,.14),night);
 vec3 c=mix(shallow,deep,smoothstep(.2,5.5,edge+h));
 vec3 r=reflect(-v,n); vec3 up=mix(horizon,sky,clamp(r.y*1.7,0.,1.));
 c=mix(c,up,fres*.8);
 float g=pow(max(dot(r,sun),0.),190.)*1.7+pow(max(dot(r,sun),0.),24.)*.14; c+=mix(vec3(1.,.86,.62),vec3(.55,.68,.95),night)*g*(1.-storm);
 float foam=smoothstep(.62,.9,h+.55*exp(-abs(edge-.35-.2*sin(time*.6+p.x*.4))*3.2)); c=mix(c,vec3(.92,.97,.97)*mix(1.,.28,night),foam*.75*step(-1.,edge)*mix(1.,smoothstep(6.,1.,edge),far));
 // Light from the town and the spire, pulled into long shaking streaks.
 float shake=(h-.5)*2.4; float town=exp(-max(edge,0.)*.16)*night*(.35+.65*vnoise(vec2(p.x*1.4+shake,3.)));
 c+=mix(vec3(1.,.7,.42),vec3(.4,.9,.85),vnoise(vec2(p.x*.6,8.)))*town*.2*(.4+h);
 float sx=p.x+shake*.5-(-8.); c+=vec3(.36,1.,.8)*exp(-sx*sx*.5)*exp(-max(edge,0.)*.07)*night*rings*.17*(.35+h);
 c=mix(c,vec3(dot(c,vec3(.33)))*.55,lens*.75);
 float fog=smoothstep(fogNear,fogFar,vFogDepth); c=mix(c,fogColor,fog);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
	});
}

/** The sky: a sun or moon, slow clouds, stars and an aurora that grows with the spire. */
export function skyMaterial(rings: { value: number }) {
	return new ShaderMaterial({
		side: 1,
		depthWrite: false,
		depthTest: false,
		uniforms: { ...world, rings },
		vertexShader: `varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
		fragmentShader: `
varying vec3 vDir; uniform float time,night,storm,rings; uniform vec3 sun,sky,horizon;
${HASH}
void main(){
 vec3 d=normalize(vDir); float y=max(d.y,0.);
 vec3 c=mix(horizon,sky,pow(clamp(y*1.9,0.,1.),.6));
 float s=max(dot(d,sun),0.); c+=mix(vec3(1.,.78,.5),vec3(.5,.62,.9),night)*(pow(s,900.)*8.+pow(s,60.)*.35+pow(s,7.)*.13)*(1.-storm*.9);
 vec2 q=d.xz/(y+.16); float cl=vnoise(q*1.2+time*.008)*.6+vnoise(q*3.1-time*.012)*.28+vnoise(q*7.)*.12;
 float cover=smoothstep(.56-storm*.4,.86-storm*.3,cl)*smoothstep(.0,.16,y);
 c=mix(c,mix(mix(vec3(1.),horizon,.45),vec3(.1,.13,.22),max(night,storm*.75)),cover*.72);
 if(night>.02){ vec2 g=q*42.; float st=hash12(floor(g)); vec2 f=fract(g)-.5; c+=vec3(.8,.9,1.)*step(.985,st)*smoothstep(.16,.0,length(f))*night*(1.-cover)*(.6+.4*sin(time*2.+st*90.))*step(.05,y);
  float band=vnoise(vec2(q.x*.8+time*.02,q.y*.25)); float curtain=smoothstep(.45,.7,band)*(1.-smoothstep(.7,.95,band)); float ray=.6+.4*vnoise(vec2(q.x*9.+time*.1,1.));
  c+=mix(vec3(.2,.95,.65),vec3(.55,.35,1.),smoothstep(.12,.5,y))*curtain*ray*smoothstep(.03,.2,y)*night*(.1+rings*.075)*(1.-storm); }
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
	});
}

export function dropMaterial(m: Material | Material[]) {
	for (const x of Array.isArray(m) ? m : [m]) x.dispose();
}
