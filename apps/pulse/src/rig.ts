import {
	BoxGeometry,
	BufferAttribute,
	type BufferGeometry,
	LatheGeometry,
	Mesh,
	RingGeometry,
	ShaderMaterial,
	TorusGeometry,
	Vector2,
	Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Positive values through one are metallic reflectance. Larger values drive LEDs.
const perforated = -1,
	weave = -2,
	ribs = -3,
	enamel = -4,
	rubber = -5,
	levelStrip = 5;
export function rigMaterial() {
	return new ShaderMaterial({
		uniforms: {
			mint: { value: new Vector3() },
			orchid: { value: new Vector3() },
			power: { value: 0 },
			detailLevel: { value: 1 },
			kick: { value: 0 },
			drums: { value: new Vector3() },
			encore: { value: new Vector3() },
			chase: { value: 0 },
			excursion: { value: new Vector2() },
		},
		vertexShader: `
 attribute float finish;
 attribute float driver;
 uniform vec2 excursion;
 varying vec3 n;
 varying float f;
 varying vec2 surface;
 void main(){
   vec4 local=vec4(position,1.);
   #ifdef USE_INSTANCING
     local=instanceMatrix*local;
   #endif
   // The voice coil and badge move together. The flexible surround stays
   // attached to the baffle at the outer edge, including on the rebound.
   vec3 facing=normal;
   if(driver>.5){
     float stroke=driver<1.5 ? excursion.x : excursion.y;
     float radius=length(position.xy);
     float u=clamp((radius-.38)/.46,0.,1.);
     local.z+=stroke*(1.-u*u*(3.-2.*u));
     facing.xy+=normal.z*stroke*6.*u*(1.-u)*position.xy/(.46*max(.001,radius));
   }
   n=normalMatrix*facing;
   f=finish;
   surface=position.xy;
   gl_Position=projectionMatrix*modelViewMatrix*local;
 }`,
		fragmentShader: `
 uniform vec3 mint,orchid;
 uniform float power,kick,chase,detailLevel;
 // snare, hat, clap and hold release, precision, reveal.
 uniform vec3 drums,encore;
 varying vec3 n;
 varying float f;
 varying vec2 surface;
 void main(){
   vec3 N=normalize(n+vec3(1e-5));
   vec3 c;
   float d=length(surface);
   float footprint=length(fwidth(surface));
   if(f>14.5){
     vec2 pixel=vec2(surface.x*9.,(surface.y+.46-.061*surface.x*surface.x)*12.);
     float index=floor(pixel.x);
     float wave=.5+.5*sin(index*.43-4.*chase)*cos(index*.14+3.*chase);
     float gain=.12+wave*(.31+.28*power)+kick*.27+.17*drums.x+.1*encore.y;
     float h=floor(pixel.y)*.1;
     vec2 cell=abs(fract(pixel)-.5);
     float led=1.-smoothstep(.28,.48,max(cell.x,cell.y));
     vec3 lamp=mix(mint,orchid,smoothstep(.13,.84,h));
     c=vec3(.045,.049,.093)+lamp*(.06+led*.66)*(.1+.9*step(h,gain));
   }else if(f>9.5){
     // Three animated finishes on the venue sculpture. The angle and radial
     // distance are local to each platter so opposite sides can turn together.
     float a=atan(surface.y,surface.x+.00001)*.159155;
     float scan=.5+.5*cos((a*3.-chase*.4)*6.283185);
     float lit=smoothstep(.44,.98,scan);
     vec3 ink=mix(mint,orchid,.5+.5*sin(a*12.56637+chase*1.4));
     if(f<10.5){
       float filterWidth=detailLevel>1.5 ? 1.-smoothstep(.012,.04,footprint) : 1.;
       float groove=sin(d*124.)*.018*filterWidth+sin(d*24.)*.012;
       float fan=pow(abs(cos(a*6.283185+.68)),18.);
       c=vec3(.042,.038,.079)+ink*(groove+.14*fan+.07*lit+.03*power);
     }else if(f<11.5){
       c=ink*(.26+.39*power+.18*lit+.19*kick+.16*encore.x);
     }else if(f<12.5){
       c=mix(orchid,mint,lit)*(.14+.27*power+.28*lit+.20*drums.z);
     }else if(f<13.5){
       float id=fract(f*10.);
       vec3 glass=mix(orchid,mint,id);
       float veins=.07*sin(surface.y*10.+surface.x*6.+id);
       c=vec3(.045,.04,.095)+glass*(.075+.39*id+.13*power*lit+veins+.12*drums.x);
     }else{
       c=ink*(.08+.46*lit+.1*power)+vec3(.18*lit);
     }
   }else if(f>5.5){
     // Addressable strips in the two wings. A running pair of points
     // traces the slats from hub to tip, with the release on the lower row.
     float row=f-6.;
     float wave=fract(surface.x*.82+row*.14-chase);
     float sweep=1.-smoothstep(.04,.28,abs(wave-.5));
     float accent=row<.5 ? drums.y : (row<1.5 ? drums.z : encore.x);
     vec3 lamp=mix(mint,orchid,clamp(row*.5+.27*sweep,0.,1.));
     c=lamp*(.29+.27*encore.z+.31*sweep+.22*accent)+vec3(.16*accent+.1*encore.y);
   }else if(f>4.5){
     // Segmented VU arcs climb from the bottom on both sides of the cone.
     float bar=floor(acos(clamp(-surface.y/max(d,.001),-1.,1.))*10.186)/32.;
     float on=1.-smoothstep(.0,.065,bar-(.17+.27*power+.36*kick+.2*drums.x+.12*encore.z));
     c=mix(mint,orchid,smoothstep(.3,.78,bar))*(.15+.85*on);
   }else if(f>1.){
     vec3 lamp= f<2.5 ? mint : orchid;
     if(f>3.5) lamp=mix(mint,vec3(1.),.53);
     float hit=f<2.5 ? drums.y : drums.z;
     c=lamp*(.72+.12*power+.08*kick+.18*hit)+vec3(.08+.07*hit+.09*encore.y);
   }else{
     // Anisotropic brushing under a ceiling softbox and two side strips.
     vec3 r=reflect(vec3(0.,0.,-1.),N);
     float grain=fract(sin(dot(floor(surface*vec2(24.,300.)),vec2(12.9898,78.233)))*43758.5453);
     float softbox=smoothstep(.23,.88,r.y-r.x*.2);
     float bounce=smoothstep(.2,.95,-r.y);
     float strips=1.-smoothstep(.015,.14,abs(abs(r.x)-.77));
     float rim=1.-clamp(N.z,0.,1.);
     vec3 color=mix(mint,orchid,smoothstep(-.3,.3,N.x));
     float finishStrength=max(f,0.);
     c=vec3(.036,.038,.072)+finishStrength*(.19+.055*grain+softbox*.66+strips*.42)
       +color*(.09+finishStrength)*(.11+.39*rim+.22*strips+.22*softbox+.18*kick*rim+.28*bounce);
     // The steel trim picks up a narrow silver horizon and a darker
     // reflection of the baffle below it. Break up broad planar side panels.
     float horizon=1.-smoothstep(.025,.15,abs(r.y-.26-.16*r.x));
     float sheen=smoothstep(.14,.53,abs(N.x))*exp2(-abs(surface.y-.67)*2.2);
     c+=finishStrength*(vec3(.37,.41,.47)*horizon+color*.32*sheen);
     if(f<-.5){
       // Fade the fine patterns below pixel resolution on the phone rig.
       float detail=1.-smoothstep(.016,.042,footprint);
       if(f> -1.5){
         vec2 q=surface*17.;
         q.x+=mod(floor(q.y),2.)*.5;
         float aa=detailLevel>1.5 ? clamp(footprint*7.,.025,.15) : .075;
         float hole=smoothstep(.315-aa,.315+aa,length(fract(q)-.5));
         c=vec3(.11,.116,.16)*mix(.68,hole,detail);
         c+=color*.16*hole*smoothstep(.84,1.33,d)*(.5+.5*surface.y);
       }else if(f> -3.5){
         vec2 yarn=surface*106.;
         float thread=sin(yarn.x+yarn.y)*sin(yarn.x-yarn.y);
         float rings=cos(d*103.);
         float relief=f> -2.5 ? .08*thread*detail : .085*rings*(.35+.65*detail);
         float roll=1.-smoothstep(.68,.83,d);
         float spec=softbox*.36+bounce*.28+strips*.11;
         c=(vec3(.092,.089,.135)+color*(spec+.12*grain+relief))*roll;
         c+=mix(orchid,mint,.5)*(.2+.14*kick)*smoothstep(.42,.72,d)*roll;
         c+=vec3(.22)*exp2(-abs(d-.72)*100.);
       }else if(f> -4.5){
         float glint=exp2(-22.*abs(r.y+.34*r.x-.55));
         c=mix(vec3(.037,.016,.07),orchid*.47,smoothstep(-.06,.21,-surface.y));
         c+=vec3(.32*glint+.13*softbox)+mint*(.18*rim+.2*drums.x)+orchid*.18*encore.x;
       }else{
         c=vec3(.047,.041,.068)+color*(.055*softbox+.09*strips+.048*bounce);
       }
     }
     // Narrow pools of reflected light trace the cone, gasket and milled bezel.
     vec3 light=orchid*exp2(-abs(d-.864)*19.)+mint*exp2(-abs(d-1.074)*22.);
     light+=mint*exp2(-abs(d-.34)*18.);
     c+=light*(f<-.5 ? .11+.07*kick : .28+.13*kick);
     c+=color*rim*(.16*encore.z+.22*encore.x);
     if(detailLevel>.5){
       float etch=(1.-smoothstep(.005,.016,footprint))*sin(surface.y*310.);
       c+=finishStrength*(.04*etch+.09*exp2(-38.*abs(r.x+.36*r.y-.28)));
       if(detailLevel>1.5){
          float lens=exp2(-65.*abs(r.y-.37*cos(r.x*4.+chase)));
          c+=mix(mint,orchid,.5+.5*r.x)*lens*(.14+.23*finishStrength);
       }
     }
   }
   // Keep stage highlights below the note caps, even on the downbeat.
   float peak=max(c.r,max(c.g,c.b));
   gl_FragColor=vec4(c*(.83/max(1.,peak)),1.);
 }`,
	});
}

export class Assembly {
	driver = 0;
	private pieces: BufferGeometry[] = [];
	part(shape: BufferGeometry, f: number) {
		const g = shape.index ? shape.toNonIndexed() : shape;
		g.deleteAttribute("uv");
		g.setAttribute("finish", new BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(f), 1));
		g.setAttribute("driver", new BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(this.driver), 1));
		this.pieces.push(g);
	}
	plate(x: number, y: number, z: number, w: number, h: number, d: number, f: number, r = 0, angle = 0) {
		const shape = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new BoxGeometry(w, h, d);
		this.part(shape.rotateZ(angle).translate(x, y, z), f);
	}
	fastener(x: number, y: number, z: number, r: number) {
		this.part(new RingGeometry(0, r * 1.38, 12).translate(x, y, z), 0.02);
		this.part(new RingGeometry(0, r, 8).translate(x, y, z + 0.003), 0.8);
		this.part(new RingGeometry(0, r * 0.56, 6).translate(x, y, z + 0.006), 0.035);
	}
	ring(radius: number, thickness: number, z: number, f: number) {
		this.part(new TorusGeometry(radius, thickness, 6, 48).translate(0, 0, z), f);
	}
	arc(radius: number, width: number, z: number, f: number, count: number, fill: number) {
		const step = (Math.PI * 2) / count;
		for (let i = 0; i < count; i++) {
			this.part(
				new RingGeometry(radius - width, radius, Math.max(2, Math.ceil(64 / count)), 1, i * step, step * fill).translate(0, 0, z),
				f,
			);
		}
	}
	dish(profile: [number, number][], f: number) {
		this.part(
			new LatheGeometry(
				profile.reverse().map(([r, z]) => new Vector2(r, z)),
				64,
			).rotateX(Math.PI / 2),
			f,
		);
	}
	build(material: ShaderMaterial, name: string) {
		const mesh = new Mesh(mergeGeometries(this.pieces), material);
		mesh.name = name;
		return mesh;
	}
}

export function makeCabinet(material: ShaderMaterial, sub: boolean) {
	const b = new Assembly();
	// Keep all three baffle layers behind the deepest subwoofer rebound.
	b.plate(0, 0, -0.655, 2.41, 2.68, 0.84, 0.32, 0.14);
	b.plate(0, 0, -0.29, 2.32, 2.61, 0.18, 0.6, 0.08);
	b.plate(0, 0, -0.227, 2.25, 2.55, 0.087, perforated, 0.04);
	for (const side of [-1, 1]) {
		// Deep corner shoes and the recessed split vents on each end.
		for (const y of [-1, 1]) {
			b.plate(side * 1.057, y * 1.188, -0.029, 0.31, 0.275, 0.23, 0.62, 0.055);
			b.plate(side * 0.928, y * 1.025, 0.027, 0.38, 0.105, 0.067, 0.52, 0.022, -side * y * 0.76);
			b.fastener(side * 1.054, y * 1.185, 0.093, 0.078);
			b.plate(side * 0.53, y * 1.192, 0.008, 0.637, 0.142, 0.057, 0.62, 0.028);
			b.plate(side * 0.53, y * 1.192, 0.039, 0.606, 0.113, 0.012, 0.01);
			for (let i = -3; i <= 3; i++) b.plate(side * (0.53 + 0.076 * i), y * 1.192, 0.057, 0.028, 0.105, 0.036, 0.48, 0, -side * 0.29);
		}
		b.plate(side * 1.157, 0, -0.012, 0.068, 1.795, 0.073, 0.09, 0.025);
		for (let i = -1; i <= 1; i++) b.plate(side * 1.158, i * 0.531, 0.036, 0.029, 0.472, 0.029, i === 0 ? 2 : 3);
		b.plate(0, side * 1.19, 0.024, 0.34, 0.13, 0.083, 0.06, 0.035);
		for (let j = -2; j <= 2; j++) b.plate(j * 0.055, side * 1.19, 0.072, 0.033, 0.092 - 0.028 * Math.abs(j), 0.018, sub ? 3 : 2);
	}
	// Cast frame, segmented light guide and compliant roll surround.
	b.ring(1.004, 0.091, 0.072, 0.6);
	b.ring(1.012, 0.052, 0.137, rubber);
	b.arc(1.084, 0.04, 0.173, sub ? 3 : 2, 12, 0.77);
	b.arc(1.021, 0.056, 0.197, levelStrip, 64, 0.69);
	for (let i = 0; i < 12; i++) {
		const a = ((i - 0.115) * Math.PI) / 6;
		b.fastener(1.057 * Math.cos(a), 1.057 * Math.sin(a), 0.18, 0.036);
	}
	b.ring(0.946, 0.018, 0.164, 0.79);
	b.ring(0.853, 0.089, 0.121, rubber);
	b.ring(0.87, 0.013, 0.209, 0.51);
	b.ring(0.8, 0.012, 0.193, sub ? 2 : 3);
	b.driver = sub ? 2 : 1;
	b.dish(
		[
			[0.001, 0.137],
			[0.16, 0.12],
			[0.25, 0.088],
			[0.307, 0.011],
			[0.351, -0.014],
		],
		enamel,
	);
	b.dish(
		[
			[0.33, -0.015],
			[0.388, -0.049],
			[0.5, -0.012],
			[0.65, 0.047],
			[0.742, 0.109],
			[0.788, 0.157],
			[0.84, 0.153],
		],
		sub ? ribs : weave,
	);
	b.ring(0.356, 0.032, 0.003, rubber);
	b.ring(0.325, 0.018, 0.034, sub ? 3 : 2);
	b.ring(0.274, 0.013, 0.082, 0.84);
	b.arc(0.245, 0.014, 0.105, sub ? 2 : 3, 4, 0.81);
	if (sub) {
		b.dish(
			[
				[0.001, 0.205],
				[0.102, 0.19],
				[0.17, 0.16],
				[0.208, 0.11],
			],
			0.81,
		);
		b.ring(0.212, 0.014, 0.122, rubber);
	} else {
		for (let i = -2; i <= 2; i++) b.plate(i * 0.061, 0, 0.15, 0.038, 0.291 - 0.087 * Math.abs(i), 0.028, 4);
	}
	return b.build(material, sub ? "Ribbed subwoofer" : "Woven monitor");
}

// One merged rack below each floor stack. The perforated bed sits behind
// the moving casework. The steel lip and isolation feet stay parallel to the floor.
export function makeCradle(material: ShaderMaterial) {
	const b = new Assembly();
	b.plate(0, 0.31, -0.87, 2.11, 0.55, 0.46, perforated, 0.06);
	b.plate(0, 0, -0.32, 2.89, 0.286, 1.12, 0.33, 0.058);
	b.plate(0, 0, 0.247, 2.78, 0.19, 0.022, rubber);
	b.plate(0, 0.106, 0.257, 2.63, 0.024, 0.028, 0.82);
	b.plate(0, -0.103, 0.257, 2.63, 0.017, 0.028, 0.61);
	for (const side of [-1, 1]) {
		b.plate(side * 0.74, 0.325, -0.49, 0.22, 0.51, 0.25, 0.45);
		for (let i = 0; i < 4; i++) b.plate(side * 0.74, 0.195 + 0.077 * i, -0.46, 0.31, 0.041, 0.26, 0.6);
		b.plate(side * 1.05, -0.171, -0.17, 0.55, 0.096, 0.76, rubber, 0.033);
		b.plate(side * 1.28, 0, 0.26, 0.193, 0.247, 0.066, 0.66, 0.027);
		b.fastener(side * 1.28, 0.041, 0.298, 0.04);
		b.plate(side * 1.28, -0.065, 0.294, 0.115, 0.043, 0.012, 3);
		b.plate(side * 0.79, -0.012, 0.27, 0.71, 0.052, 0.021, 2);
		b.plate(side * 0.79, 0.015, 0.27, 0.71, 0.012, 0.021, 4);
	}
	for (let i = -4; i <= 4; i++) b.plate(i * 0.083, 0, 0.272, 0.037, 0.141, 0.04, 0.48, 0, -0.35);
	return b.build(material, "Monitor suspension rack");
}

export function makeMarquee(material: ShaderMaterial) {
	const b = new Assembly();
	b.dish(
		[
			[0.001, 0],
			[0.69, 0],
			[0.74, 0.03],
			[0.79, 0.01],
		],
		0.06,
	);
	b.ring(0.77, 0.07, 0.04, 0.72);
	b.ring(0.65, 0.018, 0.033, 3);
	b.arc(0.87, 0.051, 0.12, 2, 8, 0.9);
	for (let i = -4; i <= 4; i++) {
		b.plate(0.11 * i, 0, 0.073, 0.066, [0.68, 0.41, 0.56, 0.31, 0.19][Math.abs(i)] ?? 0.2, 0.05, 4, 0.023);
	}
	return b.build(material, "Waveform medallion");
}

export function makeShutters(material: ShaderMaterial) {
	const b = new Assembly();
	for (let i = 0; i < 24; i++) {
		const a = (i * Math.PI) / 12;
		const r = i % 3 === 0 ? 1.12 : 1.01;
		b.plate(Math.sin(a) * r, Math.cos(a) * r, -0.155, 0.18, 2 * (r - 0.78), 0.22, 0.5, 0.03, -a);
		b.plate(Math.sin(a) * r, Math.cos(a) * r, -0.01, 0.036, 2 * (r - 0.84), 0.08, i % 3 === 0 ? 2 : 3, 0, -a);
	}
	return b.build(material, "Motorised crown");
}

// The mirrored banks slide out from under the medallion. Their geometry is
// normalized to the distance to the monitor so the smallest portrait rig
// still reveals each joint without extending over the first falling notes.
export function makeWings(material: ShaderMaterial) {
	const b = new Assembly();
	for (let row = 0; row < 3; row++) {
		const y = (1 - row) * 0.27;
		const length = 0.94 - row * 0.105;
		const angle = 0.105;
		const x = length * 0.5;
		b.plate(x, y, -0.04, length, 0.219, 0.125, 0.52, 0.025, angle);
		b.plate(x, y, 0.029, length - 0.025, 0.164, 0.023, rubber, 0, angle);
		const step = (length - 0.136) / 10;
		for (let i = 0; i < 10; i++) {
			const u = 0.046 + (i + 0.5) * step;
			b.plate(u, y + (u - x) * Math.tan(angle), 0.05, step * 0.84, 0.084, 0.026, 6 + row, 0, angle);
		}
		b.plate(length - 0.05, y + x * 0.1, 0.047, 0.048, 0.173, 0.058, 0.85, 0, -0.28);
	}
	return b.build(material, "Telescoping ribbon lights");
}
