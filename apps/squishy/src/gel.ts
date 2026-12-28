import { Color, ShaderMaterial } from "three";

// Pearly gel with broad softbox reflections and an iridescent edge.
export const createGel = () =>
	new ShaderMaterial({
		uniforms: {
			dye: { value: new Color() },
			skin: { value: 0 },
			hat: { value: 0 },
			specs: { value: 0 },
			clothes: { value: 0 },
			sleeping: { value: 0 },
			mouth: { value: 0 },
			face: { value: 0 },
			blush: { value: 0 },
		},
		vertexShader: `
 varying vec3 N;
 varying vec2 local;
 void main(){
   local=vec2(-cos(uv.x*6.2831853)*sin(uv.y*3.141593),-cos(uv.y*3.141593));
   N=normalMatrix*normal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
		fragmentShader: `
 varying vec3 N;
 varying vec2 local;
 uniform vec3 dye;
 uniform float face,blush;
 uniform float skin;
 uniform float hat,specs;
 uniform float clothes;
 uniform float sleeping;
 uniform float mouth;

 float spot(vec2 q,vec2 size){return 1.-smoothstep(.88,1.,length(q/size));}
 float fill(float d){return 1.-smoothstep(-.009,.009,d);}
 // Garments use the un-stretched surface coordinates, so every seam, button and
 // pleat follows the skin without a second mesh intersecting the moving body.
 vec3 dress(vec3 gel,vec2 p,float light){
 float x=p.x;
 float y=p.y-.22*x*x;
 float neck=y+.345;
 vec3 fabric;
 float cover;
 if(clothes==1.){
   // Denim bib with double-stitched seams, brass clasps and pocket.
   float strap=abs(x-(.39+1.14*(y+.43)))-.08;
   float bib=max(x-.51,neck);
   float seam=min(y+.615,min(strap,bib));
   cover=fill(seam);
   fabric=vec3(.052,.18,.62);
   fabric+=.028*cos(p.y*150.+x*60.);
   fabric+=.21*fill(abs(seam+.032)-.005)*step(.2,fract((x+y)*30.));
   float pocket=max(y+.52,length(vec2(x,y+.52)*vec2(1.15,.9))-.26);
   fabric=mix(fabric,vec3(.14,.4,.87),fill(pocket));
   fabric+=fill(abs(pocket+.025)-.006)*.35;
   vec2 badge=vec2(x,(y+.628)*.72);
   float heart=length(badge-vec2(.034,.018))-.05;
   fabric=mix(fabric,vec3(1.,.18,.46),fill(min(heart,max(badge.x-.071-badge.y,badge.y))));
   fabric+=.58*spot(badge-vec2(.036,.035),vec2(.016,.013));
   vec2 pin=vec2(x-.39,y+.44);
   fabric=mix(fabric,vec3(1.,.46,.068),spot(pin,vec2(.055,.077)));
   fabric+=.79*spot(pin-vec2(-.012,.021),vec2(.02,.027));
 }else if(clothes==2.){
   // Ribbed collar, cuffs and mint-and-ivory knitted bands.
   cover=fill(neck);
   float cuff=max(neck+.125,-neck-.50);
   vec3 band=mix(vec3(.103,.73,.74),vec3(1.,.95,.85),smoothstep(-.08,.08,cos(23.*y)));
   fabric=mix(band,vec3(.02,.37,.42)+.08*cos(x*139.),fill(-cuff));
   fabric+=.05*sin(x*190.)*sin(y*140.);
   fabric+=.22*fill(abs(neck+.105)-.012);
 }else{
   // Scalloped skirt with a sash and a double-loop satin bow.
   float pleat=cos(29.*x);
   cover=fill(neck-.038*cos(17.*x));
   fabric=vec3(.94,.084,.43)*(.82+.21*pleat);
   fabric+=.31*fill(abs(y+.795-.033*pleat)-.039);
   fabric=mix(fabric,vec3(.46,.015,.2),fill(abs(y+.537)-.06));
   float loop=length(vec2(x-.111,y+.53)*vec2(1.15,1.04))-.118;
   fabric=mix(fabric,vec3(1.,.49,.8),fill(loop));
   fabric+=.45*fill(abs(loop+.02)-.007);
   fabric=mix(fabric,vec3(1.,.08,.34),spot(vec2(x,y+.53),vec2(.065,.098)));
   fabric+=.49*spot(vec2(x,y+.513),vec2(.023,.04));
 }
 float edge=exp(-abs(neck)*38.);
 return mix(gel*(1.-.31*edge),max(vec3(.01),fabric)*(.42+.49*light+.48*max(N.z,0.))+.09*edge,cover);
 }
 void main(){
 vec3 n=normalize(N+vec3(.0001));
 float rim=pow(1.-clamp(n.z,0.,1.),2.);
 float light=dot(n,normalize(vec3(-.42,.85,.6)));
 vec3 colour=dye;
 if(skin==1.){
 vec3 sheen=.5+.5*cos(vec3(0.,2.1,4.2)+6.*n.y+3.*n.x+3.*rim);
 colour=mix(dye,.5*sheen+.55,.52);
 }else if(skin==2.){
 float stripe=smoothstep(.03,.11,cos(local.y*15.+local.x*5.+.7*sin(local.x*7.)));
 colour=mix(dye,vec3(1.,.89,.99),stripe*.58);
 }else if(skin==3.){
 vec2 uv=local*vec2(4.4,3.2);
 uv.x+=.5*mod(floor(uv.y),2.);
 float dotMask=1.-smoothstep(.21,.24,length(fract(uv)-.5));
 colour=mix(dye,vec3(1.),dotMask*.81);
 }
 // Leave a soft clear patch for the face under every pattern.
 if(face>0.) colour=mix(dye,colour,smoothstep(.75,1.2,length((local+vec2(0.,.045))/vec2(.63,.36))));
 // A broad key, cool edge light and warm reflected light from the pad.
 float facing=clamp(n.z,0.,1.);
 float wrapped=clamp((light+.48)/1.48,0.,1.);
 vec3 c=colour*(vec3(.105,.037,.21)+wrapped*wrapped*.98+facing*.15)+vec3(.01,.004,.022);
 c+=mix(vec3(.33,.18,.59),vec3(.1,.62,.72),.5+.5*n.x)*rim;
 c+=vec3(.4,.09,.18)*smoothstep(.54,.99,-n.y);
 c+=vec3(.19,.14,.28)*pow(max(light,0.),6.);
 vec2 q=mat2(.88,.48,-.48,.88)*n.xy;
 // Glaze the curved rim and let the key fade into a saturated core.
 c+=vec3(.41,.24,.58)*pow(1.-facing,5.);
 c+=vec3(.47,.32,.5)*exp(-16.*dot(q-vec2(-.54,.32),q-vec2(-.54,.32)));
 c+=.75*spot(q-vec2(-.52,.29),vec2(.216,.073));
 c+=.77*spot(q-vec2(-.8,.29),vec2(.035,.05));
 c+=vec3(.55,.88,1.)*spot(q-vec2(.47,.66),vec2(.055,.22));
 // Reflect a curved strip of the studio window around the upper edge.
 float strip=abs(n.y-.82+.51*n.x*n.x);
 c+=vec3(.34,.45,.66)*exp(-strip*42.)*smoothstep(.2,.52,n.y);
 c+=vec3(.21,.16,.34)*pow(max(0.,1.-abs(facing-.35)),14.);
 if(hat>0.){
 vec2 h=(local-(hat==3.?vec2(.54,.75):vec2(.21,.89)))/vec2(.31,.13);
 c*=1.-.43*exp(-dot(h,h));
 }
 if(specs>0.){
 vec2 d=(vec2(abs(local.x-.025),local.y)-vec2(.3,-.014))*vec2(1.,.74);
 c*=1.-.23*exp(-abs(length(d)-.205)*28.);
 }
 if(face>0.){
 vec2 p=vec2(abs(local.x),local.y);
 if(clothes>0.)c=dress(c,p,light);
 vec2 eye=p-vec2(.301,.035);

 vec3 ink=vec3(.048,.013,.075);
 vec2 cheek=(p-vec2(.414,-.123))/(vec2(.116,.073)*(1.+.56*blush));
 c=mix(c,vec3(1.,.115,.31),.78*exp(-dot(cheek,cheek)));
 c+=.3*spot(cheek-vec2(.17,.22),vec2(.19,.22));
 if(sleeping>0.){
 float lid=abs(p.y-.035+(sleeping>1.?7.:-5.)*(p.x-.301)*(p.x-.301));
 c=mix(c,ink,(1.-smoothstep(.014,.034,lid))*(1.-smoothstep(.078,.092,abs(p.x-.301))));
 }else{
 vec2 shadow=(eye+vec2(-.004,.023))/vec2(.095,.14);
 c*=1.-.65*exp(-dot(shadow,shadow));
 }
 if(mouth>0.){
 vec2 lip=p-vec2(0.,-.13);
 float mask=spot(lip,vec2(.109,.04+.114*mouth));
 c=mix(c,mix(ink,vec3(1.,.19,.37),spot(lip+vec2(0.,.052+.095*mouth),vec2(.076,.079*mouth))),mask);
 }else{
 float smile=length((p-vec2(0.,-.04))*vec2(1.,.8));
 c=mix(c,ink,(1.-smoothstep(.009,.018,abs(smile-.083)))*(1.-smoothstep(-.069,-.05,p.y)));
 }
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
	});
