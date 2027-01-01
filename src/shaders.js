// Bahan-bahan gang. Cahayanya murah: delapan lampu papan terdekat dihitung per piksel, tanpa bayangan dinamis.
export const air = `
uniform float T,uFront,uBolt,uHush,uBeat,uGain;uniform vec4 uL[8];uniform vec3 uC[8];uniform vec3 uEye;uniform vec3 uTint;
float hash(float n){return fract(sin(n*127.1)*43758.5453);}
// Listrik merambat dari depan ke ujung gang. Lampu di garis depan berkedip dulu sebelum menetap.
float power(float z,float seed){float d=z-uFront;float on=smoothstep(-.5,.5,d);float settle=smoothstep(0.,9.,d);
  float flick=step(.45,hash(floor(T*22.)+seed*31.));return on*mix(flick,1.,settle);}
vec3 spill(vec3 P,vec3 N){P.y=abs(P.y);vec3 s=vec3(0.);for(int i=0;i<8;i++){vec3 d=uL[i].xyz-P;float q=dot(d,d);s+=uC[i]*(max(dot(N,d)/sqrt(q),0.)*.75+.25)/(1.+q*uL[i].w);}return s;}
// Seluruh kota dicetak dengan tinta biru: gelap, biru, biru muda, putih. Hanya kotak lagu yang punya warna lain.
vec3 print(vec3 c){float l=1.-exp(-dot(c,vec3(.36,.42,.22))*uGain);l=mix(l,floor(l*7.+.5)/7.,.55);
  vec3 a=mix(vec3(.008,.02,.13),vec3(.045,.16,.86),smoothstep(0.,.42,l));a=mix(a,vec3(.16,.68,1.),smoothstep(.38,.7,l));return mix(a,vec3(.9,.98,1.),smoothstep(.68,.98,l));}
vec3 mist(vec3 c,vec3 P,float k){float d=distance(P,uEye);float f=1.-exp(-d*k);float p=power(P.z,0.)*.45+.55;
  return mix(c,uTint*p+vec3(.10,.13,.2)*uBolt,f);}
`
export const facade = {
  vertex: `attribute vec2 cell;attribute float seed;varying vec2 vU;varying vec3 vP,vN;varying float vS;
void main(){vU=vec2((uv.x+cell.x)*.25,uv.y);vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);vS=seed;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragment: air + `uniform sampler2D base,light;varying vec2 vU;varying vec3 vP,vN;varying float vS;
void main(){vec3 b=texture2D(base,vU).rgb,l=texture2D(light,vU).rgb;float y=abs(vP.y);
  float ao=smoothstep(0.,1.6,y)*.5+.5;vec3 s=spill(vP,vN);float on=power(vP.z,0.);vec3 c=b*b*1.25*(vec3(.13,.18,.30)*(3.1-2.1*on)+vec3(.5,.6,.85)*uBolt+s*s*.5*ao+s*.42*ao);
  float room=floor(vU.x*16.)+floor(vU.y*3.)*7.+vS*13.;c+=l*power(vP.z,room)*(.35+.5*hash(room))*(.55+l*.6);
  gl_FragColor=vec4(print(mist(c,vP,.021)),1.);}`
}
export const prop = {
  vertex: `varying vec3 vP,vN,vK;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);vK=instanceColor;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragment: air + `varying vec3 vP,vN,vK;void main(){vec3 c=vK*(vec3(.06,.085,.14)*(2.4-1.4*power(vP.z,0.))+vec3(.5,.6,.85)*uBolt+spill(vP,vN)*(vN.y>.5?.75:.5));gl_FragColor=vec4(print(mist(c,vP,.021)),1.);}`
}
export const decor = {
  vertex: `attribute vec4 cell;attribute float seed;varying vec2 vU;varying vec3 vP,vN;varying float vS,vF;
void main(){vec2 u=normal.z<-.5?vec2(uv.x,uv.y):uv;vU=cell.xy+u*cell.zw;vF=step(.5,abs(normal.z));vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);vS=seed;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragment: air + `uniform sampler2D map;varying vec2 vU;varying vec3 vP,vN;varying float vS,vF;
void main(){vec3 t=texture2D(map,vU).rgb;float on=power(vP.z,vS);if(fract(vS*7.13)<.12)on*=.55+.45*step(.3,hash(floor(T*13.)+vS));
  vec3 lit=t*(1.02+.12*uBeat)+t*t*.35;vec3 off=t*(vec3(.10,.13,.2)+vec3(.4,.5,.7)*uBolt+spill(vP,vN)*.35);
  vec3 c=mix(vec3(.04,.045,.055)*(1.+spill(vP,vN)*6.),mix(off,lit,on),vF);gl_FragColor=vec4(print(mist(c,vP,.0125)),1.);}`
}
export const road = {
  vertex: `varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragment: air + `uniform sampler2D noise,mirror;uniform vec2 R;varying vec3 vP;
void main(){vec2 g=vP.xz;vec3 n=texture2D(noise,g*.21).rgb,m=texture2D(noise,g*.045+.3).rgb;float far=distance(vP,uEye);
  // Dua lapis riak bergerak: tetes hujan mengacak pantulan.
  vec2 w=texture2D(noise,g*.33+vec2(T*.13,-T*.09)*uHush).gg+texture2D(noise,g.yx*.52-vec2(T*.11,T*.17)*uHush).gg-1.;
  float wet=smoothstep(.36,.6,m.r+(1.-smoothstep(0.,1.4,abs(abs(vP.x)-3.6)))*.14);
  vec2 s=gl_FragCoord.xy/R;float blur=mix(.03,.006,wet)*min(1.,9./far+.25);s+=w*vec2(.012,.03)*mix(1.6,.55,wet);
  vec3 r=texture2D(mirror,s).rgb*.3+(texture2D(mirror,s+vec2(0.,blur)).rgb+texture2D(mirror,s-vec2(0.,blur)).rgb)*.22+(texture2D(mirror,s+vec2(0.,blur*2.3)).rgb+texture2D(mirror,s-vec2(0.,blur*2.3)).rgb)*.13;
  vec3 v=normalize(uEye-vP);float f=.3+.7*pow(1.-max(v.y,0.),2.6);
  vec3 c=vec3(.10,.105,.12)*(.5+n.r*.9)*(vec3(.11,.15,.26)+vec3(.5,.6,.85)*uBolt+spill(vP,vec3(0.,1.,0.))*.6)+r*(.75+r*.7)*f*mix(.6,1.35,wet);
  c*=.72+.28*smoothstep(4.2,3.3,abs(vP.x));
  gl_FragColor=vec4(print(mist(c,vP,.015)),1.);}`
}
export const sky = {
  vertex: `varying vec2 vU;varying vec3 vP;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragment: air + `uniform sampler2D map;varying vec2 vU;varying vec3 vP;
void main(){vec3 t=texture2D(map,vU).rgb;float p=smoothstep(-40.,-90.,uFront);vec3 c=uTint*(.5+t.b*(.9+.5*p))+vec3(.35,.42,.6)*t.b*uBolt;
  c=mix(c,uTint*.42,step(.3,t.r)*.8);c+=mix(vec3(1.,.72,.4),vec3(.5,.85,1.),step(.5,fract(vU.x*41.)))*step(.4,t.g)*p*.5;gl_FragColor=vec4(print(c*1.5),1.);}`
}
export const glow = {
  vertex: `attribute vec3 at,tone;attribute vec4 box;varying vec2 vU;varying vec3 vK;` + air + `
void main(){vU=uv*2.-1.;vK=vec3(.10,.42,1.)*dot(tone,vec3(.6))*power(at.z,box.w)*(.8+.3*uBeat);vec4 v=viewMatrix*modelMatrix*vec4(at,1.);v.xy+=position.xy*box.xy;v.xyz+=normalize(-v.xyz)*box.z;gl_Position=projectionMatrix*v;}`,
  fragment: `varying vec2 vU;varying vec3 vK;void main(){float d=max(1.-length(vU),0.);gl_FragColor=vec4(vK*d*d*d,1.);}`
}
export const rain = {
  vertex: `attribute vec4 drop;uniform float uFall;uniform vec3 uEye;uniform float uLean;varying float vA;
void main(){vec3 p=vec3(drop.x*13.-6.5,mod(drop.y*11.-uFall*(1.+drop.w*.35),11.),uEye.z+1.-mod(drop.z*34.+uEye.z,34.));
  vec4 v=viewMatrix*vec4(p+vec3(uLean*position.y*.5,position.y*(.34+.3*drop.w),0.),1.);v.x+=position.x*.0085*(1.+max(0.,-v.z)*.09);vA=smoothstep(.4,2.2,-v.z)*(1.-smoothstep(18.,34.,-v.z))*(uv.y*.8+.1);gl_Position=projectionMatrix*v;}`,
  fragment: `uniform vec3 uShine;varying float vA;void main(){gl_FragColor=vec4(uShine*vA,1.);}`
}
// Papan yang bisa ditebas: kotak permainan, papan menu, huruf judul, dan reklame. uKind memilih mukanya.
export const box = {
  vertex: `varying vec3 vL,vN,vP;varying vec2 vU;uniform vec3 uSize;void main(){vL=position*uSize;vN=normal;vU=uv;vec4 w=modelMatrix*vec4(vL,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragment: air + `uniform sampler2D map;uniform vec4 uCell,uCut;uniform vec3 uColor,uSize;uniform float uKind,uOn,uHeat,uAim,uDir,uGone;varying vec3 vL,vN,vP;varying vec2 vU;
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a,q=p-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
void main(){
  float side=dot(vL.xy,uCut.xy)-uCut.z;if(uCut.w!=0.&&side*uCut.w<0.)discard;
  if(uGone>0.&&hash(floor(vL.x*26.)+floor(vL.y*26.)*57.)<uGone)discard;
  vec3 c;vec3 N=normalize(vN);vec3 S=spill(vP,N);
  if(!gl_FrontFacing){c=mix(uColor,vec3(1.),.45)*(.35+uOn*.8);c*=.6+.4*sin(vL.y*60.);}
  else if(N.z>.5){
    vec4 t=texture2D(map,uCell.xy+vU*uCell.zw);vec2 e=uSize.xy*.5-abs(vL.xy);float edge=min(e.x,e.y);
    if(uKind<.5){ // kotak permainan
      vec3 acr=uColor*t.r;c=mix(acr*(.95+.2*uBeat),uColor*.13*t.r,t.g*.8);
      float a=uDir;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*vL.xy/uSize.x;
      float d=min(seg(q,vec2(-.4,0.),vec2(.36,0.)),min(seg(q,vec2(.38,0.),vec2(.2,.17)),seg(q,vec2(.38,0.),vec2(.2,-.17))));
      c=mix(c,vec3(.03,.01,.03),smoothstep(.105,.085,d)*.85*uAim);float run=exp(-pow((q.x-(fract(T*1.6)*1.3-.6))*6.,2.));
      c=mix(c,vec3(1.),smoothstep(.052,.04,d)*uAim);c+=uColor*exp(-d*22.)*uAim*(.35+.8*run);}
    else if(uKind<1.5){vec3 lit=t.rgb*1.04+t.rgb*t.rgb*.3;c=mix(t.rgb*(vec3(.075,.09,.12)+S*.5+uBolt*.4),lit,uOn);}
    else{ // huruf judul: tabung di dalam kotak huruf
      if(t.b<.35&&t.r<.2)discard;c=vec3(.045,.055,.08)+t.g*(vec3(.13,.17,.24)+uBolt*.5+uOn*uColor*.7)*step(t.r,.5);
      c+=uColor*uOn*.10;c+=t.r*mix(vec3(.24,.28,.34)+uBolt*.5,mix(uColor,vec3(1.),smoothstep(.5,1.,t.r)*.8)*1.25,uOn);}
    if(uKind<1.5){float fr=uKind<.5?.03:.024;c=mix(vec3(.16,.17,.2)*(.5+S*1.2)+uColor*.25*uOn,c,smoothstep(fr-.006,fr,edge));}
  }else{if(uKind>1.5)discard;c=vec3(.10,.105,.13)*(.6+S*1.6)+uColor*uOn*.16*smoothstep(-.5,.5,vL.z/uSize.z);}
  if(uCut.w!=0.){float k=exp(-abs(side)*(16./uSize.y)*.7);c+=mix(uColor,vec3(1.),.7)*k*uHeat*1.9;}
  gl_FragColor=vec4(mist(c,vP,uKind<.5?.006:.012),1.);}`
}
export const frame = { // tanda waktu: bingkai yang mengecil sampai pas dengan kotaknya
  vertex: `attribute vec4 info;attribute vec3 tone;varying vec2 vU;varying vec4 vI;varying vec3 vK;void main(){vU=position.xy;vI=info;vK=tone;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragment: `varying vec2 vU;varying vec4 vI;varying vec3 vK;void main(){vec2 p=abs(vU)*vI.x;float d=max(p.x,p.y)-.33;float corner=smoothstep(.1,.16,min(p.x,p.y));
  float l=smoothstep(.012,.005,abs(d))*mix(.35,1.,corner)+exp(-abs(d)*34.)*.28;gl_FragColor=vec4(mix(vK,vec3(1.),.35)*l*vI.y,1.);}`
}
export const blade = { // golok kaca berisi gas neon, bersisi satu
  vertex: `varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragment: `uniform float uOn,uCharge,T;varying vec2 vU;
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a,q=p-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
void main(){vec2 p=vec2(vU.x*1.5-.2,(vU.y-.5)*.75);
  // Punggung lurus, perut melebar ke depan, ujung terpotong: siluet golok.
  float top=.045,low=-.045-.075*smoothstep(.05,.86,p.x);float tip=1.02-(top-p.y)*.75;
  float in_=min(min(top-p.y,p.y-low),min(tip-p.x,p.x-.1));float d=-in_;
  float grip=max(abs(p.y)-.032,max(-.14-p.x,p.x-.085));
  vec3 hue=mix(vec3(.75,.96,1.),vec3(.85,1.,.18),uCharge);
  vec3 c=hue*smoothstep(.004,-.002,d)*(.2+.25*smoothstep(-.02,-.09,p.y));
  c+=mix(hue,vec3(1.),.7)*smoothstep(.013,.004,abs(d))*step(.05,p.x);c+=hue*exp(-max(d,0.)*mix(26.,13.,uCharge))*(.5+uCharge*.9)*step(-.05,p.x);
  float gas=seg(p,vec2(.15,.012),vec2(.93,.004));c+=vec3(1.)*exp(-gas*110.)*(.8+.2*sin(T*40.+p.x*30.));
  float g=smoothstep(.004,-.004,grip);c=mix(c,vec3(.5,.28,.12)*(.5+.5*step(.5,fract(p.x*26.))),g);
  float edge=smoothstep(0.,.12,vU.x)*smoothstep(1.,.9,vU.x)*smoothstep(0.,.18,vU.y)*smoothstep(1.,.82,vU.y);gl_FragColor=vec4(c*uOn*edge,1.);}`
}
export const trail = {
  vertex: `attribute float age;varying float vA,vV;void main(){vA=age;vV=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragment: `uniform vec3 uHue;varying float vA,vV;void main(){float a=1.-vA;float e=abs(vV*2.-1.);float core=smoothstep(.55,0.,e);gl_FragColor=vec4((uHue*(1.-e)*.9+vec3(1.)*core*a*.9)*a*a,1.);}`
}
export const spark = {
  vertex: `attribute vec4 born;attribute vec3 tone;varying vec4 vC;uniform float uPx;void main(){vC=vec4(tone,born.x);vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(26.,uPx*born.y*(.3+.7*born.x)/max(.4,-v.z));}`,
  fragment: `varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vC.rgb,vec3(1.),smoothstep(.55,0.,d))*max(1.-d,0.)*vC.a,1.);}`
}
