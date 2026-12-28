import { Color, ShaderMaterial } from "three";

// A translucent body with opaque facial features and fabric.
export const createGel = () =>
	new ShaderMaterial({
		transparent: true,
		uniforms: {
			dye: { value: new Color() },
			radiusZ: { value: 1 },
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
 uniform float radiusZ;
 varying vec3 N,toCamera;
 varying float thickness;
 varying vec2 local;
 void main(){
   local=vec2(-cos(uv.x*6.2831853)*sin(uv.y*3.141593),-cos(uv.y*3.141593));
   N=normalMatrix*normal;
   vec4 positionVS=modelViewMatrix*vec4(position,1.);
   toCamera=isOrthographic?vec3(0.,0.,1.):-positionVS.xyz;
   thickness=abs(position.z)/radiusZ;
   gl_Position=projectionMatrix*positionVS;
 }`,
		fragmentShader: `
 varying vec3 N,toCamera;
 varying float thickness;
 varying vec2 local;
 uniform vec3 dye;
 uniform float face,blush;
 uniform float skin;
 uniform float hat,specs;
 uniform float clothes;
 uniform float sleeping;
 uniform float mouth;

 float softbox(vec2 p,vec2 halfSize,float radius){
   vec2 d=abs(p)-halfSize+radius;
   return 1.-smoothstep(-.014,.014,length(max(d,0.))+min(max(d.x,d.y),0.)-radius);
 }
 float bubble(vec2 p,vec2 grid,float seed){
   vec2 cell=p*grid+seed;
   vec3 h=fract(vec3(floor(cell).xyx)*vec3(.1031,.103,.0973)+seed);
   h+=dot(h,h.yzx+33.33);
   h=fract((h.xxy+h.yzz)*h.zyx);
   vec2 d=(fract(cell)-.22-.56*h.xy)/(.057+.14*h.x*h.x);
   float r=length(d);
   float edge=1.-smoothstep(.06,.28,abs(r-.85));
   float glint=1.-smoothstep(.12,.46,length(d-vec2(-.35,.45)));
   return step(.64,h.z)*(edge*(.22-.18*d.y)+glint-.07*(1.-smoothstep(.3,.95,r)));
 }
 float spot(vec2 q,vec2 size){return 1.-smoothstep(.88,1.,length(q/size));}
 float fill(float d){return 1.-smoothstep(-.009,.009,d);}
 // Garments use the un-stretched surface coordinates, so every seam, button and
 // pleat follows the skin without a second mesh intersecting the moving body.
 vec3 dress(vec3 gel,vec2 p,float light,inout float alpha){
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
 alpha=mix(alpha,1.,cover);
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
 // The mesh already deforms on the CPU. Use its view-space normal for
 // reflections and its deformed front-to-centre distance for gel density.
 vec3 view=normalize(toCamera);
 float facing=clamp(dot(n,view),0.,1.);
 float depth=clamp(mix(facing,thickness,.55),0.,1.);
 float fresnel=pow(1.-facing,3.);
 vec3 reflection=reflect(-view,n);
 vec2 q=reflection.xy/sqrt(max(.01,2.+2.*reflection.z));
 float faceMask=face*(1.-smoothstep(.68,1.,length((local+vec2(0.,.05))/vec2(.7,.39))));

 // A longer path absorbs more of the dye's complementary colours.
 vec3 transmitted=pow(max(colour,vec3(.012)),vec3(1.04+depth*.89));
 float sky=smoothstep(-.8,.8,n.y-.24*n.x);
 vec3 c=transmitted*(.28+.71*sky)+colour*(.12+.13*sky);
 // Internal reflection along the edge and a pool of focused light at the base.
 float band=exp(-95.*(facing-.29)*(facing-.29));
 float pool=smoothstep(.2,.94,-n.y)*(.56+.44*smoothstep(-.8,.5,n.x));
 c*=.58+.42*smoothstep(.15,.68,facing);
 c+=transmitted*(band*.26+pool*.68);
 float caustic=abs(facing-.46-.06*reflection.x);
 c+=mix(colour,vec3(1.),.32)*pool*exp(-caustic*25.)*.53;
 c+=vec3(1.,.67,.53)*pool*pool*.23+vec3(.14,.24,.34)*fresnel;
 c+=vec3(.2,.19,.38)*smoothstep(.28,.96,reflection.y)*.26;

 // Two depths of tiny trapped bubbles. Surface coordinates carry them
 // through a stretch while the normal offsets the deeper layer by parallax.
 float bubbleWeight=(1.-faceMask)*smoothstep(.08,.36,facing);
 c+=bubbleWeight*(bubble(local+.067*n.xy,vec2(5.,3.4),.19)*.85+
           bubble(local+.125*n.xy,vec2(9.,6.),.37)*.4);

 // Rounded studio window, a cool strip light and warm bounce from the pad.
 vec2 key=mat2(.89,.456,-.456,.89)*(q-vec2(-.43,.54));
 float windowLight=softbox(key,vec2(.18,.074),.069);
 float gleam=softbox(key-vec2(-.233,.002),vec2(.034,.055),.029);
 float strip=softbox(vec2(q.x-.735+.4*q.y*q.y,q.y-.28),vec2(.034,.143),.034);
 float arch=exp(-115.*abs(length(q*vec2(1.,.93))-.78))*smoothstep(.18,.58,q.y);
 float glow=exp(-20.*dot(key,key));
 float shine=(.82*windowLight+.78*gleam+.26*glow+.34*arch)*(1.-.85*faceMask);
 c+=vec3(1.,.96,.91)*shine+vec3(.58,.87,1.)*.6*strip*(1.-faceMask);
 c+=mix(vec3(.65,.84,1.),vec3(1.,.8,.89),sky)*fresnel*fresnel*.76;
 float alpha=mix(.51,.92,depth);
 alpha=mix(alpha,1.,clamp(faceMask+fresnel*fresnel+shine+strip,0.,1.));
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
 if(clothes>0.)c=dress(c,p,light,alpha);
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
 gl_FragColor=vec4(c,alpha);
 #include <colorspace_fragment>
 }`,
	});
