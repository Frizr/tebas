// Tempat tiap lagu. Satu tempat = langit sendiri, air atau lantai sendiri, bangunan sendiri, gerbang sendiri, cuaca sendiri, warna sendiri, dan satu kejutan saat drop.
// Di setiap potongan langit: p = titik di layar langit (tengah 0, cakrawala 0), y = tinggi, t = detik, beat = kick, snap = snare, burst = kejutan drop (1 lalu turun), hot = bagian ramai, bar = hitungan birama.

// Lagu dan tempatnya. Yang punya `cari` adalah lagu pilihan pemain: berkasnya diseret sendiri ke jendela game dan dikenali dari namanya.
// Yang `bebas` berlisensi CC0 dari pembuatnya. Sisanya berhak cipta: hanya untuk laptop ini, tidak pernah ikut git atau hasil build.
// yt = rekaman yang sama di kanal resmi artisnya, diputar di versi online. geser = detik lagu saat videonya di detik nol.
export const SONGS = [
  { file: 'one-more-time.mp3', yt: '91Niv2q4gvc', geser: -0.097, long: 212.27, name: '...Baby One More Time', from: 'Britney Spears', place: 'lorong', drop: 39.91, cari: 'one ?more ?time' },
  { file: 'hong-kong.mp3', yt: '3QZOazpGIQc', geser: 0.006, long: 216.99, name: 'Hong Kong', from: 'The Weeknd', place: 'terowongan', drop: 79.31, cari: 'hong ?kong' },
  { file: 'hey-jude.mp3', yt: 'GAZa3pd-PqY', geser: 0.004, long: 427.39, name: 'Hey Jude', from: 'The Beatles', place: 'lentera', drop: 189.21, cari: 'hey ?jude' },
  { file: 'do-i-wanna-know.mp3', yt: 'pqrUQrAcfo4', geser: -0.157, long: 273.48, name: 'Do I Wanna Know?', from: 'Arctic Monkeys', place: 'kabel', drop: 96.16, cari: 'i ?wanna ?know' },
  { file: 'in-love.mp3', long: 174.54, name: 'In Love With Myself', from: 'Cyberpunk: Edgerunners 2', place: 'bulan', drop: 44.03 },
  { file: 'watson.mp3', long: 190.82, name: 'Watson', from: 'Petite Meller ft. Oslo Green', place: 'kota', drop: 156.14 },
  { file: 'flying-temple.mp3', name: 'Flying Temple', from: 'Tricks & Traps', place: 'langit', drop: 20.63, bebas: true },
  { file: 'black-diamond.mp3', name: 'Black Diamond', from: 'Joth', place: 'es', drop: 42.91, bebas: true },
  { file: 'ascend.mp3', name: 'Ascend', from: 'Tricks & Traps', place: 'orbit', drop: 20.55, bebas: true },
  { file: 'vessel.mp3', name: 'Vessel of Eternity', from: 'Tricks & Traps', place: 'kawah', drop: 24.41, bebas: true },
  { file: 'lost-utopia.mp3', name: 'Lost Utopia', from: 'Tricks & Traps', place: 'gerhana', drop: 59.53, bebas: true }
]
// Nama berkas dari mana saja, misalnya "Artis - Judul (Official Video) [abc].mp3", menjadi judul, artis, dan nama berkas yang rapi.
export function label(raw) {
  const plain = raw.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[([][^)\]]*[)\]]/g, ' ').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'My song', known = SONGS.find(s => s.cari && new RegExp(s.cari, 'i').test(plain.replace(/[^a-z0-9]+/gi, ' ')))
  const parts = plain.split(/ [-\u2013\u2014] /).map(s => s.trim()).filter(Boolean), name = parts.at(-1) ?? plain, from = parts.at(-2) ?? 'Your song'
  let slug = known?.file.replace('.mp3', '') ?? (name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'lagu'); if (!known && SONGS.some(s => s.file === `${slug}.mp3`)) slug += '-2'
  return { known, name, from, slug }
}
// Tempat untuk lagu lain yang dimasukkan pemain: dipilih dari tangga nada, tempo, dan seberapa padat lagunya.
export function suit({ steps = [], bpm = 120, loud = [] }) {
  const minor = steps[1] === 3, s = [...loud].sort((a, b) => a - b), full = s.length ? s[s.length >> 1] : .7, fast = bpm >= 122
  if (minor) return fast ? full > .8 ? 'kawah' : 'terowongan' : full > .8 ? 'kota' : full > .6 ? 'gerhana' : 'es'
  return fast ? full > .8 ? 'orbit' : 'lorong' : full > .8 ? 'lorong' : full > .6 ? 'langit' : 'lentera'
}

export const NOISE = `float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}
`
const STARS = `mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec3 stars(vec2 p,float y0,float y1){vec2 cell=floor(p*3.1);float st=hash(cell),tw=.55+.45*sin(t*(1.+st*3.)+st*40.);return vec3(.7,.9,1.)*smoothstep(.07,.0,length(fract(p*3.1)-.5-(vec2(hash(cell+3.),hash(cell+7.))-.5)*.7))*step(.8,st)*tw*smoothstep(y0,y1,p.y)*1.6;}
`
export const SKY = {
  // Danau bulan. Kejutan: bulannya terbelah mengikuti tebasan.
  bulan: `float ridge(float x,float s,float h){return h*(fbm(vec2(x*s,s*9.))*1.5-.25)+h*.25*noise(vec2(x*s*7.,2.));}
  vec3 place(vec2 p,float y){vec3 c=mix(vec3(.020,.075,.62),vec3(.002,.008,.09),smoothstep(0.,11.,y))+stars(p,1.5,5.);
    vec2 q=p-vec2(.35,3.35);float R=2.35;vec2 along=vec2(cos(slit.x),sin(slit.x)),up=vec2(-along.y,along.x);float side=dot(q,up),part=sign(side);vec2 m=q-up*part*slit.y+along*part*slit.y*2.2;float gap=step(abs(side),slit.y);q=mix(m,vec2(99.),gap);float d=length(q);
    c+=vec3(.05,.20,.75)*exp(-max(min(d,length(p-vec2(.35,3.35)))-R,0.)*.55)*(.9+beat*.55);c+=hit*exp(-max(length(p-vec2(.35,3.35))-R,0.)*.8)*.9;
    float wide=smoothstep(R+.5,R-.7,abs(dot(p-vec2(.35,3.35),along)))*slit.z;c+=vec3(.45,.75,.05)*wide*exp(-max(abs(side)-slit.y,0.)*7.)*.55;
    float face=smoothstep(R,R-.05,d),mare=smoothstep(.42,.68,fbm(q*.95+4.));vec3 disc=mix(vec3(.80,.95,1.),vec3(.26,.58,1.),mare*.62);disc*=mix(.42,1.05,smoothstep(-R,R*.55,q.y))*(1.-hush*.66);
    vec2 g=fract(mat2(.82,.57,-.57,.82)*q*7.)-.5;float dots=smoothstep(.02,-.02,length(g)-.62*smoothstep(-R*.95,R*.1,q.y));c=mix(c,disc,face*mix(dots,1.,smoothstep(-.4,.7,q.y)));
    c=mix(c,vec3(.69,1.,.03),wide*smoothstep(slit.y,slit.y-.05,abs(side))*step(.001,slit.y));
    float cl=fbm(vec2(p.x*.22+t*.006,p.y*1.1));c=mix(c,vec3(.03,.11,.66),smoothstep(.55,.8,cl)*.75*smoothstep(1.,3.,y));c*=mix(vec3(1.),vec3(.34,.28,.50),dim*(1.-face*.75));
    float a=ridge(p.x+20.,.16,2.5),b=ridge(p.x+61.,.27,1.45);c=mix(c,mix(vec3(.03,.13,.74),vec3(.012,.05,.42),smoothstep(0.,2.2,y)),smoothstep(.03,-.03,y-a));c=mix(c,mix(vec3(.022,.10,.62),vec3(.003,.014,.17),smoothstep(0.,1.1,y)),smoothstep(.02,-.02,y-b));
    return mix(c,c*vec3(.42,.36,.6),dim*smoothstep(.4,-.3,y-max(a,b)));}`,

  // Ngarai kota di malam hujan. Jendelanya jadi pengukur nada, kereta lewat tiap empat birama. Kejutan: seluruh kota menyala dari tengah ke tepi.
  kota: `vec3 place(vec2 p,float y){vec3 c=mix(vec3(.13,.012,.15),vec3(.004,.006,.035),smoothstep(0.,8.5,y));c+=vec3(.55,.03,.24)*exp(-y*.5)*(.42+beat*.35);c+=hit*.35*exp(-y*.4);
    float flood=burst*smoothstep(0.,6.,(1.-burst)*46.-abs(p.x));
    for(int i=0;i<3;i++){float f=float(i),s=.95-f*.24,x=p.x*s+f*17.3+40.,id=floor(x),fx=fract(x),r=hash(vec2(id,f+1.)),h=(1.6+r*(7.6-f*1.6))*(.25+.75*smoothstep(.8,6.5,abs(p.x)+r*1.5-f*.9));
      float body=step(y,h)*step(.03,fx)*step(fx,.97);if(body<.5)continue;
      vec3 hue=mix(vec3(1.,.50,.16),vec3(.12,.80,1.),step(.45,hash(vec2(id,f+3.))));vec2 g=vec2(fx*(6.+f*2.),p.y*(3.6-f*.7)),gi=floor(g),gf=fract(g);float n=hash(gi+id*7.+f*31.);
      float level=h*(.18+.55*beat*hash(vec2(id,5.))+.25*r),on=max(step(.74,n),max(step(y,level)*step(.3,n),flood*step(.12,n))),win=step(.2,gf.x)*step(gf.x,.8)*step(.28,gf.y)*step(gf.y,.74)*on;
      vec3 b=mix(vec3(.060,.010,.10),vec3(.006,.006,.030),f*.5)+vec3(.32,.02,.16)*exp(-y*.62)*(1.-f*.36);b+=hue*win*(.16+.20*f+.5*step(y,level)+flood*.9);
      float sign1=step(.66,hash(vec2(id,f+11.)))*step(abs(fx-.16),.055)*step(h*.34,y)*step(y,h*.86);b+=mix(vec3(1.5,.05,.55),vec3(.1,1.3,1.5),step(.5,r))*sign1*(.55+.45*step(.3,fract(y*1.7+floor(bar*4.)*.37)))*(f*.35+.35);
      b+=hue*smoothstep(.06,.0,h-y)*(.25+snap*.9);c=b;}
    float rail=p.y-2.5-p.x*.035,pos=fract(bar/4.)*92.-46.,tx=p.x-pos;if(abs(rail)<.62){c=mix(c,vec3(.010,.008,.030),smoothstep(.05,.03,abs(rail+.36)));c=mix(c,vec3(.010,.008,.030),step(abs(fract(p.x*.16)-.5),.018)*step(rail,-.3));
      float train=step(abs(tx),9.)*step(abs(rail),.24);c=mix(c,mix(vec3(.02,.02,.06),vec3(1.5,1.1,.5),step(.12,fract(tx*.9))*step(abs(rail-.05),.10)),train);}
    c+=vec3(.9,.7,.4)*exp(-abs(rail)*3.)*exp(-abs(tx-9.)*.5)*.5;return c;}`,

  // Kuil di atas awan. Lingkaran penunjuk waktu berputar mengelilingi matahari. Kejutan: matahari memecah jadi sinar.
  langit: `vec3 place(vec2 p,float y){vec3 c=mix(vec3(.62,.17,.10),vec3(.20,.035,.16),smoothstep(-1.,3.6,p.y));c=mix(c,vec3(.018,.012,.095),smoothstep(2.6,9.5,p.y))+stars(p,5.,9.)*.6;
    vec2 q=p-vec2(0.,3.1);float r=length(q),a=atan(q.y,q.x);c+=vec3(1.,.38,.08)*exp(-max(r-1.25,0.)*.75)*(.45+beat*.30+burst*.6)+hit*.4*exp(-max(r-1.25,0.)*.7);
    c+=vec3(1.3,.75,.25)*burst*pow(max(0.,cos(a*9.+t*.4)),10.)*exp(-r*.13)*smoothstep(1.2,2.2,r);
    c=mix(c,mix(vec3(1.25,.62,.20),vec3(1.5,1.15,.62),smoothstep(-1.2,1.2,q.y))*(1.-hush*.55),smoothstep(1.27,1.23,r));
    for(int i=0;i<4;i++){float f=float(i),R=1.85+f*.62+burst*(.3+f*.35),w=.028+.014*mod(f,2.),sp=(mod(f,2.)<.5?1.:-1.)*(t*.05*(4.-f)+turn*(1.-f*.16)),n=3.+f*2.,cut1=step(.16,abs(fract((a+sp)/6.28318*n)-.5)*2.);
      float line=smoothstep(w+.02,w,abs(r-R))*cut1,tick=smoothstep(.10,.06,abs(r-R-.13))*step(.86,fract((a+sp)/6.28318*n*12.));c+=vec3(1.5,.85,.32)*(line*(.45+.5*snap+.3*beat)+tick*.35);}
    for(int i=0;i<5;i++){float f=float(i),X=(f-2.)*5.3+sin(f*9.)*1.6,Y=3.4+sin(f*5.1)*1.7+sin(t*.35+f*2.)*.12;if(i==2)continue;vec2 o=p-vec2(X,Y);float s=1.+.5*sin(f*3.),w=s*(1.-clamp(-o.y/(1.5*s),0.,1.))*(.9+.35*noise(vec2(o.y*4.,f*7.)));
      float rock=step(o.y,0.)*step(-1.5*s,o.y)*step(abs(o.x),w),col=step(0.,o.y)*step(o.y,.72)*step(abs(o.x),.62*s)*step(.5,fract(o.x*3.4/s+.25)),roof=step(.72,o.y)*step(o.y,.72+.3*(1.-abs(o.x)/(.8*s)))*step(abs(o.x),.8*s);
      vec3 b=mix(vec3(.11,.018,.085),vec3(.55,.17,.10),smoothstep(.9,-.9,o.x*sign(X))*.55*smoothstep(-1.2,.6,o.y));c=mix(c,b,max(rock,max(col,roof)));}
    for(int i=0;i<3;i++){float f=float(i),h=1.15-f*.62+fbm(vec2(p.x*(.22+f*.1)+t*(.02+f*.02)+f*9.,f*3.))*1.5-.5;vec3 b=mix(vec3(.60,.20,.17),vec3(.16,.030,.14),f*.42);b+=vec3(1.,.42,.14)*smoothstep(.34,.0,h-p.y)*(.32-f*.08);c=mix(c,b,smoothstep(.0,.16,h-p.y));}
    return c*mix(vec3(1.),vec3(.58,.50,.66),dim);}`,

  // Gletser hitam di bawah aurora. Tirai cahayanya bergetar di tiap ketukan. Kejutan: aurora banjir merah muda.
  es: `float peak(float x,float s){x*=s;float i=floor(x),f=fract(x),a=hash(vec2(i,s)),b=hash(vec2(i+1.,s));return mix(a,b,f)+.35*abs(fract(x*2.3)-.5)+.14*abs(fract(x*6.1)-.5);}
  vec3 place(vec2 p,float y){vec3 c=mix(vec3(.006,.045,.10),vec3(.002,.006,.030),smoothstep(0.,9.,y))+stars(p,1.2,4.);
    for(int i=0;i<4;i++){float f=float(i),w=noise(vec2(p.x*.16+f*5.+t*.05,t*.07+f))*3.4+sin(p.x*.34+t*.16+f*1.9)*.9,b=.7+f*.75+w,h=y-b,ray=.45+.55*noise(vec2(p.x*(3.4+f)+w*2.2+t*.3,f*4.+t*.2)),cur=smoothstep(-.05,.22,h)*exp(-max(h,0.)*(.55-.25*beat))*ray;
      vec3 hue=mix(mix(vec3(.05,1.05,.50),vec3(.06,.55,1.15),f*.33),vec3(.70,.10,1.1),smoothstep(.4,3.6,h));hue=mix(hue,vec3(1.35,.12,.62),clamp(burst*1.1+hot*.38*step(.5,mod(f,2.)),0.,1.));c+=hue*cur*(.20+.34*beat+.10*snap+burst*.35)*(1.-f*.13);}
    c+=hit*.3*exp(-y*.3);float a=peak(p.x+30.,.23)*3.1-.5,b=peak(p.x+77.,.41)*1.8-.45,fa=step(.5,fract((p.x+30.)*.23*2.3+y*.30));
    c=mix(c,mix(vec3(.010,.060,.125),vec3(.075,.29,.43),fa*smoothstep(0.,2.8,y)*(.6+.4*beat)),smoothstep(.02,-.02,y-a));c=mix(c,mix(vec3(.004,.022,.055),vec3(.020,.11,.19),step(.5,fract((p.x+77.)*.41*2.3-y*.5))*smoothstep(0.,1.5,y)),smoothstep(.02,-.02,y-b));
    c+=vec3(.5,1.,1.1)*smoothstep(.035,.0,abs(y-a))*.35*step(b,y);return c;}`,

  // Orbit tinggi. Tidak ada tanah: planet di bawah, cincin melintas, matahari terbit di tepinya. Kejutan: matahari menembus dan bintang jadi garis.
  orbit: `vec3 place(vec2 p,float y){vec2 q=p-vec2(2.2,-11.4);float R=12.6,d=length(q),a=atan(q.x,q.y);vec3 c=vec3(.004,.003,.016)+vec3(.085,.010,.16)*fbm(p*.16+3.)*smoothstep(.35,.9,fbm(p*.11+t*.004));
    vec2 u=p-vec2(0.,2.2);float an=atan(u.y,u.x),lr=log(length(u)+.1);vec2 g=vec2(an*26.,lr*(5.-burst*3.5)-t*(.10+hot*.5+burst*2.));float st=hash(floor(g));c+=mix(vec3(.7,.8,1.),vec3(1.,.6,.35),step(.5,fract(st*17.)))*step(.90,st)*smoothstep(.5,.0,abs(fract(g.x)-.5)*2.)*smoothstep(1.,.2,abs(fract(g.y)-.5)*2.)*smoothstep(-.2,1.6,lr)*(.5+beat*.5)*.9;
    vec2 v=rot(-.34)*(p-vec2(-1.,4.6));float rr=length(v*vec2(1.,5.6)),band=smoothstep(8.,8.4,rr)*smoothstep(15.5,14.,rr),gr=.35+.65*noise(vec2(rr*3.1,1.));band*=gr*(1.-.8*smoothstep(.25,.05,abs(rr-11.3)));c+=mix(vec3(.62,.30,.14),vec3(.30,.16,.55),smoothstep(9.,14.,rr))*band*(.38+.45*beat+.3*snap)*(1.-hush*.4);
    float rise=.18+burst*.9,sx=.17;vec2 s=p-(vec2(2.2,-11.4)+vec2(sin(sx),cos(sx))*(R+rise));float sr=length(s);c+=vec3(1.4,.72,.30)*(exp(-sr*1.5)*(.8+beat*.6+burst*2.)+exp(-abs(s.y)*9.)*exp(-abs(s.x)*.35)*(.25+snap*.5+burst));
    if(d<R+2.){float lim=d-R,day=exp(-abs(a-sx)*2.1);c+=mix(vec3(.05,.20,.85),vec3(1.2,.42,.12),day)*exp(-max(lim,0.)*2.6)*(.55+.45*beat+hit.r*.2)*step(0.,lim);
      if(lim<0.){vec2 w=q/R;float z=sqrt(max(0.,1.-dot(w,w)));vec2 m=vec2(asin(clamp(w.x,-1.,1.)),asin(clamp(w.y,-1.,1.)))*5.;m.x+=t*.02;float land=smoothstep(.48,.56,fbm(m*1.4)),city=land*step(.80,hash(floor(m*26.)))*smoothstep(.45,.62,noise(m*3.1));vec3 b=mix(vec3(.003,.008,.040),vec3(.008,.012,.030),land)+vec3(1.3,.62,.18)*city*(.35+.75*beat)*smoothstep(.0,.35,z);b+=mix(vec3(.04,.20,.80),vec3(1.1,.42,.12),day)*pow(1.-z,3.2)*.85;c=b;}}
    return c;}`,

  // Tungku gunung api. Lava turun mengikuti bas, petir di awan abu pada snare. Kejutan: meletus.
  kawah: `vec3 place(vec2 p,float y){vec3 c=mix(vec3(.16,.016,.010),vec3(.012,.003,.010),smoothstep(0.,7.5,y));vec2 o=p-vec2(-.4,0.);float slope=5.1-pow(abs(o.x)*1.02,.82)*1.42+(fbm(vec2(o.x*1.4,3.))-.5)*.7;slope=min(slope,4.15+.18*noise(vec2(o.x*5.,1.)));
    float ash=fbm(vec2(p.x*.24-t*.03,y*.42-t*.05)),cloud=smoothstep(.40,.72,ash+.16*smoothstep(3.,8.,y));vec3 lit=vec3(1.,.20,.035)*exp(-length(p-vec2(-.4,4.6))*.34)*(.55+.55*beat+burst*1.6)+vec3(.30,.030,.015)*exp(-y*.3);c=mix(c,lit*.75+vec3(.010,.004,.008),cloud*.85);c+=lit*.22+hit*.22*exp(-y*.25);
    float bolt=step(.02,snap)*step(.55,hash(vec2(floor(bar*4.),3.))),bx=(hash(vec2(floor(bar*4.),9.))-.5)*17.,zig=(noise(vec2(y*2.2,floor(bar*8.)))-.5)*2.2+(noise(vec2(y*7.,floor(bar*8.)+5.))-.5)*.5;c+=vec3(1.1,.75,1.5)*bolt*snap*(smoothstep(.07,.0,abs(p.x-bx-zig))*1.6+exp(-abs(p.x-bx-zig)*1.1)*.28)*smoothstep(2.2,4.,y);
    float wide=(.16+burst*.55)*(1.+max(y-4.,0.)*(.10+burst*.18)),jet=exp(-pow((o.x+(noise(vec2(y*1.6-t*5.,1.))-.5)*.5)/wide,2.))*smoothstep(3.9,4.3,y)*smoothstep(4.6+beat*1.1+burst*6.5,4.2+burst*2.,y);c+=mix(vec3(1.7,.42,.05),vec3(2.1,1.3,.45),jet)*jet*1.25;
    for(int i=0;i<9;i++){float f=float(i),age=fract(t*.42+f*.137),vx=(hash(vec2(f,2.))-.5)*7.,vy=3.4+hash(vec2(f,5.))*3.8;vec2 b=vec2(-.4+vx*age,4.2+vy*age-5.2*age*age);float s=length(p-b);c+=vec3(1.8,.55,.08)*smoothstep(.13,.03,s)*(.25+burst*1.4+hot*.5)*(1.-age);}
    if(y<slope){float fall=fbm(vec2(o.x*2.2+noise(vec2(y*1.3,2.))*1.3,y*.55+t*.16)),vein=smoothstep(.055,.0,abs(fall-.5))*smoothstep(.0,2.4,y);vec3 b=mix(vec3(.030,.008,.012),vec3(.085,.016,.014),noise(o*3.));b+=vec3(1.6,.34,.035)*vein*(.35+.85*beat+burst);b+=vec3(.9,.16,.02)*exp(-(slope-y)*3.4)*(.25+.35*beat);c=b;}
    return c;}`,

  // Gurun cermin di bawah gerhana, dengan reruntuhan roda raksasa. Kejutan: cincin berlian menyala di tepi matahari hitam.
  gerhana: `vec3 place(vec2 p,float y){vec3 c=mix(vec3(.015,.19,.19),vec3(.003,.022,.050),smoothstep(0.,6.5,y))+stars(p,2.5,6.)*.8;vec2 q=p-vec2(0.,3.75);float R=1.75,r=length(q),a=atan(q.y,q.x);
    float str=noise(vec2(a*3.2+4.,t*.10))*.6+noise(vec2(a*9.,t*.16+3.))*.4,cor=exp(-max(r-R,0.)*(1.75-1.05*str-beat*.35));c+=mix(vec3(1.05,.95,.85),vec3(.95,.24,.50),smoothstep(0.,2.6,r-R))*cor*(.42+.42*beat+burst*.7)*(1.-hush*.45);c+=hit*.35*exp(-max(r-R,0.)*.8);
    float ring=smoothstep(.06,.0,abs(r-R))*(1.+.8*beat);c+=vec3(1.3,.55,.72)*ring;float da=abs(atan(sin(a-.72),cos(a-.72)));c+=vec3(2.,1.9,1.7)*(exp(-length(q-vec2(cos(.72),sin(.72))*R)*(3.4-burst*2.3))*(.30+snap*.5+burst*2.2)+burst*exp(-da*26.)*exp(-abs(r-R)*.5));c=mix(c,vec3(.001,.004,.010),smoothstep(R,R-.03,r));
    for(int i=0;i<2;i++){float f=float(i);vec2 o=p-vec2(f<.5?-8.2:9.4,f<.5?-.9:-2.2);float W=f<.5?5.4:6.2,d=length(o),an=atan(o.y,o.x)+(f<.5?1.:-1.)*(t*.012+turn*.12),seg=fract(an/6.28318*18.+f*.3),id=floor(an/6.28318*18.+f*.3),gone=step(.20,hash(vec2(id,f+2.)));
      float rim=step(abs(d-W),.46)*gone*step(.05,seg),inner=step(abs(d-W*.74),.09),spoke=step(abs(seg-.5),.045)*step(W*.16,d)*step(d,W)*step(.35,hash(vec2(id,f+6.)));float body=max(rim,max(inner,spoke));c=mix(c,vec3(.006,.045,.060)+vec3(.015,.12,.13)*exp(-y*.5),body);
      c+=mix(vec3(.10,1.,.85),vec3(1.2,.15,.45),step(.5,hot))*rim*smoothstep(.10,.02,abs(d-W))*step(.3,hash(vec2(id+floor(bar*4.),f)))*(.25+1.1*beat);}
    float dune=.55+.55*sin(p.x*.21+1.)+.25*sin(p.x*.53);c=mix(c,mix(vec3(.018,.13,.14),vec3(.005,.045,.060),smoothstep(0.,1.3,y)),smoothstep(.02,-.02,y-dune));return c;}`,

  // Lorong sekolah sesudah bel pulang. Kejutan: pintunya terbuka, siang membanjiri lorong, dan potongan kertas beterbangan.
  lorong: `vec3 place(vec2 p,float y){vec2 q=p-vec2(0.,2.1);float ax=abs(q.x)*.36,ay=abs(q.y)*(q.y>0.?.50:.62),m=max(ax,ay),d=1./max(m,.02);vec3 c;
    float deep=exp(-d*.55),run=d*1.7;
    if(ay>ax&&q.y>0.){float u=q.x/max(q.y,.01)*.9,tile=smoothstep(.06,.0,min(abs(fract(u*3.)-.5),abs(fract(run*1.5)-.5)));c=mix(vec3(.20,.060,.115),vec3(.42,.16,.20),deep)*(1.-tile*.35);
      float cell=floor(run),lamp=step(abs(u),.34)*step(.28,fract(run))*step(fract(run),.74),on=step(.12,hash(vec2(cell,floor(bar*4.))))*(.62+.55*beat+.5*snap);c+=vec3(1.5,1.18,1.0)*lamp*on+vec3(.52,.20,.26)*exp(-abs(u)*1.4)*on*.35;}
    else if(ax>=ay){float v=q.y/max(abs(q.x),.01),door=fract(run*2.2),id=floor(run*2.2);float top=step(.42,v);vec3 a=mix(vec3(.55,.040,.20),vec3(.06,.36,.44),step(.5,fract(id*.5)*1.01)*step(.5,hash(vec2(id,sign(q.x)))));c=mix(a*.55,vec3(.40,.17,.20),top)*(.35+deep*1.3);c*=1.-.75*smoothstep(.06,.0,min(door,1.-door))*(1.-top);c+=vec3(1.1,.85,.3)*step(abs(v-.42),.022)*(.18+.5*snap);}
    else{c=vec3(.16,.05,.09);}
    float w=1.75+burst*.5,h=1.55+burst*.4;vec2 k=abs(q-vec2(0.,-.12));float in_=step(k.x,w)*step(k.y,h),frame=step(k.x,w+.14)*step(k.y,h+.14)*(1.-in_);c=mix(c,vec3(.12,.025,.055),frame);
    float split=step(.05,k.x)*step(.07,abs(k.y-.62)),glass=in_*mix(split,1.,burst);vec3 day=mix(vec3(1.35,.92,.62),vec3(1.15,1.05,1.05),clamp(q.y*.5+.5,0.,1.));day=mix(day,vec3(.55,.95,.62),smoothstep(.1,-.5,q.y+fbm(q*2.3)*.7)*.5);c=mix(c,mix(vec3(.13,.03,.06),day*(.72+.28*beat),glass),in_);
    float far=length(max(k-vec2(w,h),0.));c+=(vec3(1.1,.62,.42)*(.20+.16*beat+burst*1.1)*exp(-far*(.75-burst*.5))+hit*.3*exp(-far*.6))*(1.-in_)*(1.-hush*.5);
    for(int i=0;i<18;i++){float f=float(i),age=fract(t*.22+f*.0618*3.1);vec2 s=vec2((hash(vec2(f,1.))-.5)*15.+sin(t*1.7+f*2.)*.5,9.5-age*10.5);float a=t*(2.+hash(vec2(f,4.))*3.)+f;vec2 o=rot(a)*(p-s);c=mix(c,mix(vec3(1.3,.85,.25),mix(vec3(1.3,.20,.55),vec3(.35,1.1,1.25),step(.66,hash(vec2(f,8.)))),step(.33,hash(vec2(f,8.)))),step(abs(o.x),.16)*step(abs(o.y),.09*abs(cos(a*1.3))+.02)*clamp(burst*2.+hot*.8,0.,1.));}
    return c;}`,

  // Terowongan bawah laut lalu pelabuhan malam. Kejutan: terowongannya habis dan seluruh teluk menyala.
  terowongan: `float hill(float x){return 2.2*exp(-pow((x-2.5)*.17,2.))+1.5*exp(-pow((x+7.)*.16,2.))+.5*fbm(vec2(x*.6,2.));}
  vec3 bay(vec2 p,float y){vec3 c=mix(vec3(.006,.12,.16),vec3(.002,.010,.045),smoothstep(0.,8.,y))+stars(p,4.,8.)*.5+vec3(.05,.42,.30)*exp(-y*.42)*(.30+.35*beat);
    float lh=hill(p.x)+1.4;if(y<lh)c=mix(vec3(.004,.030,.034),vec3(.010,.085,.080),y/lh)+vec3(1.3,.8,.35)*step(.985,hash(floor(p*7.)))*.8;
    for(int i=0;i<3;i++){float f=float(i),s=.85+f*.28,x=p.x*s+f*11.7+60.,id=floor(x),fx=fract(x),r=hash(vec2(id,f+2.)),h=(.9+r*r*(5.6-f*1.2))*(1.-.45*exp(-p.x*p.x*.10));if(y>h||fx<.05||fx>.95)continue;
      vec2 g=vec2(fx*7.,p.y*5.),gi=floor(g),gf=fract(g);float n=hash(gi+id*3.+f*17.),win=step(.2,gf.x)*step(gf.x,.8)*step(.3,gf.y)*step(gf.y,.75);vec3 tint=mix(vec3(1.3,.85,.38),vec3(.25,1.2,.85),step(.62,hash(vec2(id,f+5.))));
      c=mix(vec3(.004,.022,.028),vec3(.010,.050,.055),fx)+tint*win*step(.52-hot*.2-burst*.35,n)*(.45+.55*beat+burst*.8);float sign_=step(.72,hash(vec2(id,f+9.)))*step(h-.95,y)*step(y,h-.18)*step(.18,fx)*step(fx,.82);c=mix(c,mix(vec3(1.7,.10,.12),vec3(.10,1.5,.80),step(.5,hash(vec2(id,f+11.))))*(.55+.8*snap),sign_);}
    return c;}
  vec3 place(vec2 p,float y){vec2 q=p-vec2(0.,1.9);float r=length(q*vec2(.80,1.)),open=clamp(hot*1.15+burst,0.,1.),R=.95+open*open*19.;vec3 o=bay(p,y);float z=5./max(r,.05),a=atan(q.x,q.y),go=z+t*5.5;
    float rib=smoothstep(.10,.0,abs(fract(go*.33)-.5)),pan=smoothstep(.04,.0,abs(fract(a*3.2)-.5));vec3 c=mix(vec3(.006,.060,.038),vec3(.020,.20,.120),smoothstep(0.,2.2,r)*.4+.25*noise(vec2(a*7.,go*.5)))*(1.-.45*rib)*(1.-.3*pan);
    float lamp=0.,spill=0.;for(int i=0;i<2;i++){float l=abs(abs(a)-(i<1?.36:1.18)),dash=smoothstep(.14,.22,fract(go*.5))*smoothstep(.86,.78,fract(go*.5));lamp+=smoothstep(.045,.022,l)*dash*(i<1?1.:.55);spill+=exp(-l*6.)*(i<1?.9:.5);}
    c+=vec3(1.15,1.5,1.05)*lamp*(1.05+.8*beat)+vec3(.05,.34,.19)*spill*(.5+.6*beat);float side=smoothstep(.05,.02,abs(abs(a)-1.72))*smoothstep(.5,1.1,r);c+=vec3(1.7,.10,.07)*side*step(.55,fract(go*.7+.2))*(.55+1.1*snap);c+=hit*.25*exp(-r*.35);c*=smoothstep(R*.55,R*1.4+.6,r)*.6+.4;
    float edge=exp(-abs(r-R)*3.2);c=mix(o,c,smoothstep(R-.06,R+.06,r));c+=vec3(.55,1.3,.85)*edge*(.22+.3*beat)*(1.-step(8.,R));return c;}`,

// Gurun jam kosong: kabel telepon terbentang di langit seperti senar gitar, dipetik kick dan snare. Kejutan: petir membelah badai dan seluruh gurun jadi putih.
  kabel: `vec3 place(vec2 p,float y){vec3 c=mix(vec3(.105,.030,.012),vec3(.004,.004,.008),smoothstep(0.,4.6,y))+stars(p,4.,8.)*.35;float cl=fbm(vec2(p.x*.28+t*.03,p.y*.55-t*.01)),low=smoothstep(7.5,2.2,y)*smoothstep(.34,.72,cl);c=mix(c,vec3(.016,.012,.014)+vec3(.13,.040,.014)*exp(-y*.55),low*.85);
    float fl=burst*burst*(.65+.35*sin(t*47.)),near=exp(-abs(p.x-2.4)*.16);c+=vec3(.80,.84,1.)*fl*near*(.10+low*.75);
    float bx=2.4+(noise(vec2(y*1.1,floor(t*9.)))-.5)*1.5+(noise(vec2(y*4.3,floor(t*9.)+5.))-.5)*.45,bolt=smoothstep(.09,.0,abs(p.x-bx))+exp(-abs(p.x-bx)*3.)*.30;c+=vec3(1.7,1.75,2.)*bolt*step(.5,burst)*step(.3,y)*fl*1.3;
    float mesa=1.15*smoothstep(-11.,-9.6,p.x)*smoothstep(-4.6,-5.8,p.x)+.75*smoothstep(6.4,7.6,p.x)*smoothstep(13.,12.,p.x)+.16*fbm(vec2(p.x*1.4,3.));c+=vec3(1.15,.34,.085)*exp(-y*.95)*(.34+.26*beat+hot*.18);c+=hit*.28*exp(-abs(y-1.)*.4);if(y<mesa)c=vec3(.010,.005,.006)+vec3(.16,.046,.014)*exp(-(mesa-y)*9.)*(1.+fl*5.);
    for(int i=0;i<6;i++){float f=float(i),hi=f*.36,sp=7.4,u=fract(p.x/sp+.5),sag=4.*u*(1.-u),play=(mod(f,2.)<.5?beat:snap),amp=(.018+.15*play*(.35+hot*.65)+burst*.13),wy=3.55+hi-sag*(.62+f*.05)+sin(u*3.14159*(3.+f))*sin(t*(23.+f*5.))*amp;float d=abs(y-wy),th=.014+.007*f;
      vec3 w=mix(vec3(.32,.10,.035),mix(vec3(2.1,.62,.13),vec3(1.9,1.75,1.5),step(4.5,f)+burst),clamp(play*.9+hot*.25+burst,0.,1.));c=mix(c,w*(.45+play*1.1),smoothstep(th+.018,th,d));c+=w*exp(-d*13.)*play*.30;}
    float px=abs(fract(p.x/7.4)-.5)*7.4;px=3.7-px;px=abs(fract(p.x/7.4+.5)-.5)*7.4;float pole=step(3.7-.075,px)*step(y,5.95),arm=step(3.7-.95,px)*(step(abs(y-5.45),.055)+step(abs(y-4.55),.045)),cup=step(abs(fract((3.7-px)*3.1)-.5),.14)*step(px,3.65)*step(3.7-.95,px)*(step(abs(y-5.58),.075)+step(abs(y-4.67),.065));c=mix(c,vec3(.007,.004,.005)+vec3(.35,.38,.45)*fl*.25,clamp(pole+arm+cup,0.,1.));
    vec2 m=p-vec2(-5.4,1.35);float sign_=step(abs(m.x),.95)*step(abs(m.y),.36),rim=sign_*(1.-step(abs(m.x),.89)*step(abs(m.y),.30)),on=step(.10,hash(vec2(floor(t*7.),3.)));c=mix(c,vec3(.030,.006,.006),sign_);c+=vec3(2.1,.20,.10)*(rim+sign_*step(abs(m.y),.055)*step(abs(m.x),.62)*step(.28,fract(m.x*4.2)))*on*(.6+.6*beat)+vec3(.60,.05,.025)*exp(-length(m*vec2(.7,1.3))*1.5)*on*.45;c=mix(c,vec3(.008,.005,.006),step(abs(m.x),.05)*step(m.y,-.36));return c;}`,

  // Gedung pertunjukan tua: tirai beludru, lampu emas, dan penonton yang mengangkat lampu. Makin ramai lagunya makin banyak lampunya. Kejutan: ratusan lentera naik.
  lentera: `vec3 place(vec2 p,float y){float fold=sin(p.x*2.1+sin(y*.35+p.x*.3)*.6),deepf=.5+.5*fold,sway=sin(t*.4+p.x*.25)*.05;vec3 c=mix(vec3(.030,.002,.008),vec3(.30,.018,.040),pow(max(deepf+sway,0.),1.6))*(.35+.55*exp(-pow((y-4.2)*.24,2.)));c*=mix(1.,.45,smoothstep(3.,9.,abs(p.x))*.6);
    float sw=5.9-1.25*abs(sin(p.x*.42+1.5708)),val=smoothstep(sw-.02,sw+.05,y);vec3 v=mix(vec3(.060,.003,.010),vec3(.42,.030,.050),.5+.5*sin(p.x*2.9+y*1.1));c=mix(c,v*.55,val);c+=vec3(1.25,.72,.22)*smoothstep(.10,.03,abs(y-sw))*(.35+.35*beat);
    vec2 q=p-vec2(0.,3.3);float r=length(q*vec2(.85,1.)),an=atan(q.y,q.x);c+=vec3(1.05,.50,.17)*exp(-r*.52)*(.42+.34*beat+burst*.8)*(1.-hush*.5);float ring=smoothstep(.05,.0,abs(r-2.05)),bulb=step(abs(r-2.05),.13)*smoothstep(.42,.25,abs(fract(an/6.28318*28.+turn*.5)-.5)*1.15);c+=vec3(1.,.42,.12)*ring*.35+vec3(1.9,1.35,.72)*bulb*(.30+.8*step(.5,fract(floor(an/6.28318*28.+turn*.5)*.5+floor(bar*4.)*.5))*beat+snap*.5+burst);c+=hit*.3*exp(-r*.4);
    for(int i=0;i<2;i++){float s=i<1?-1.:1.;vec2 o=p-vec2(s*7.6,10.4);float al=atan(o.x,-o.y)+s*(.52+.13*sin(bar*1.5708+s)),be=exp(-al*al*95.)*smoothstep(12.,1.5,length(o));c+=vec3(1.1,.66,.30)*be*(.20+.28*snap);}
    float crowd=0.;for(int i=0;i<5;i++){float f=float(i),base=.25+f*.42,row=base+.10*sin(p.x*.5+f*2.),x=p.x*(2.6-f*.28)+f*5.3,id=floor(x),h=hash(vec2(id,f+1.)),head=row+.16*h;vec2 g=vec2(fract(x)-.5,(y-head)*(2.6-f*.28));float body=max(step(length(g*vec2(1.,.9)),.24),step(abs(g.x),.40)*step(g.y,-.16));crowd=max(crowd,body*step(y,head+.3));c=mix(c,vec3(.020,.003,.008)+vec3(.10,.030,.012)*exp(-y*.4)*f*.2,body*step(y,head+.3));
      float lit=step(1.-(.16+hot*.55+burst*.3),hash(vec2(id,f+7.)));vec2 l=g-vec2(.10+sin(bar*1.5708+h*1.2)*.16,.52+.14*h);float dd=length(l);c+=vec3(1.7,1.02,.42)*lit*(smoothstep(.10,.04,dd)+exp(-dd*6.)*.35)*(.65+.35*sin(t*3.+h*30.)+.3*beat);}
    for(int i=0;i<16;i++){float f=float(i),sp=.045+.03*hash(vec2(f,3.)),age=fract(t*sp+hash(vec2(f,6.)));vec2 s=vec2((hash(vec2(f,2.))-.5)*19.+sin(t*.5+f)*.5,1.6+age*9.);vec2 l=(p-s)*mix(1.8,1.,hash(vec2(f,5.)));float show=clamp(hot*1.1+burst*1.5-hash(vec2(f,9.))*.5,0.,1.)*smoothstep(0.,.1,age)*smoothstep(1.,.85,age),body=smoothstep(.02,-.02,max(abs(l.x)-.19-.05*l.y,abs(l.y)-.27));c=mix(c,vec3(1.5,.62,.17)*(.55+.55*smoothstep(.3,-.3,l.y)+.2*beat),body*show);c+=vec3(.9,.32,.08)*exp(-length(l)*2.6)*show*.5;}
    return c;}`
}

const shape = (sides, top, lean, more = {}) => ({ sides, top, lean, ...more })
export const PLACES = {
  bulan: { name: 'Moon Lake', drop: ['split', 'open', 'moonfall'], main: '#35b6ff', gate: '#2368ff', alt: '#ff3d8b', key: '#d8ff2e', dusk: '#0a1f7a', fog: '#0b2392', haze: [[.006, .022, .19], [.05, .012, .16]], lights: ['#5f8dff', '#050a3a', '#cfe6ff'], ink: ['#eef6ff', '#5fb8ff', '#ff3d8b', '#d8ff2e'],
    water: { base: [.002, .010, .085], far: [.020, .090, .62], dark: [.35, .3, .5], wave: 1, kind: 0 }, prop: shape(4, 0, .1, { kind: 'bilah' }), ring: { n: 6, cut: .5, gap: .17, count: 4, every: 4 }, air: { go: [0, 0, 1], long: .3, hue: [.25, .6, 1.6] },
    calm: ['stay sharp', 'the water keeps time', 'left then right', 'eyes on the moon', 'closer now', 'one clean line'], hot: ['again again', 'nothing stays whole', 'faster than light', 'cut the sky', 'do not look away', 'louder'] },
  kota: { name: 'Rain District', drop: ['go', 'all lights', 'now'], main: '#ff3f9a', gate: '#17b9ff', alt: '#19e0ff', key: '#ffd23e', dusk: '#2a0638', fog: '#2a0836', haze: [[.060, .010, .085], [.015, .035, .090]], lights: ['#ff6fc0', '#07031a', '#9fe8ff'], ink: ['#ffffff', '#35d8ff', '#ff3f9a', '#ffd23e'],
    water: { base: [.010, .004, .022], far: [.075, .010, .095], dark: [.8, .8, .8], wave: .55, kind: 1 }, prop: shape(4, 1, 0, { kind: 'menara', turn: .785 }), ring: { n: 4, cut: 0, gap: 0, count: 7, every: 2, turn: .785, size: 2.9 }, air: { go: [.05, -1, .12], long: .34, hue: [.5, .75, 1.3] },
    calm: ['rain on neon', 'no one sleeps here', 'keep to the line', 'lights below', 'mind the edge', 'last train home'], hot: ['run the red', 'every window on', 'too fast to follow', 'own this street', 'sparks in the rain', 'turn it up'] },
  langit: { name: 'Cloud Temple', drop: ['rise', 'higher', 'sunbreak'], main: '#ffb347', gate: '#ff7a3c', alt: '#ff3d6e', key: '#fff0c0', dusk: '#4a1236', fog: '#5a1a30', haze: [[.17, .045, .060], [.13, .018, .075]], lights: ['#ffb48a', '#2a0a2c', '#ffe2b0'], ink: ['#fff6e4', '#ffb347', '#ff3d6e', '#ffe36e'],
    water: null, floor: 'awan', prop: shape(4, 1, 0, { kind: 'tiang', turn: .785 }), ring: { n: 4, cut: 0, gap: 0, count: 5, every: 4, turn: .785, size: 2.95, open: 2 }, air: { go: [.02, .22, .6], long: .1, hue: [1.5, .8, .3] },
    calm: ['above the weather', 'steps of light', 'the sun holds still', 'breathe then strike', 'older than wind', 'walk on cloud'], hot: ['climb', 'no ceiling', 'ring the bell', 'gold in the air', 'higher than that', 'wake the temple'] },
  es: { name: 'Black Glacier', drop: ['shatter', 'aurora'], main: '#4fe8ff', gate: '#2bd6a0', alt: '#ff4fa8', key: '#eaffff', dusk: '#06283e', fog: '#06324a', haze: [[.006, .050, .090], [.045, .022, .100]], lights: ['#7fe9ff', '#021420', '#d8fff4'], ink: ['#f2ffff', '#4fe8ff', '#ff4fa8', '#6bffb8'],
    water: { base: [.002, .016, .030], far: [.008, .075, .125], dark: [.8, .8, .8], wave: .10, kind: 2 }, prop: shape(6, .0, .5, { kind: 'kristal' }), ring: { n: 3, cut: 0, gap: 0, count: 6, every: 2, size: 3.5 }, air: { go: [.10, -.16, .35], long: .05, hue: [1.1, 1.5, 1.7] },
    calm: ['cold hands steady', 'breath turns white', 'listen to the ice', 'no footprints here', 'the long night', 'thin light'], hot: ['crack it open', 'avalanche', 'faster than frost', 'break the white', 'green fire above', 'do not slip'] },
  orbit: { name: 'High Orbit', drop: ['ignite', 'launch', 'escape'], main: '#a77bff', gate: '#ff9a4a', alt: '#ff7a2e', key: '#ffffff', dusk: '#120a34', fog: '#0c0722', haze: [[.010, .006, .034], [.045, .014, .030]], lights: ['#b79bff', '#05020f', '#ffe0c0'], ink: ['#ffffff', '#a77bff', '#ff9a2e', '#7fe0ff'],
    water: null, floor: null, prop: shape(4, 1, 0, { kind: 'sirip', turn: .785 }), ring: { n: 24, cut: 0, gap: 0, count: 10, every: 2, size: 3.1, skip: 8 }, air: { go: [0, 0, 1.5], long: .55, hue: [.9, .8, 1.7] },
    calm: ['engines quiet', 'nothing below us', 'drift a little', 'the far side waits', 'slow burn', 'count the stars'], hot: ['leave the ground', 'full burn', 'past the last light', 'no gravity', 'all engines', 'do not come down'] },
  kawah: { name: 'The Crucible', drop: ['erupt', 'forge'], main: '#ff6a1e', gate: '#ff3a12', alt: '#ffd23e', key: '#fff3c8', dusk: '#3a0a08', fog: '#3c0b08', haze: [[.060, .009, .008], [.110, .024, .008]], lights: ['#ff8a50', '#1a0304', '#ffc890'], ink: ['#fff4e4', '#ff7a2e', '#ffd23e', '#ff3b2e'],
    water: { base: [.018, .003, .003], far: [.120, .016, .010], dark: [.8, .8, .8], wave: .30, kind: 3 }, prop: shape(6, .82, .06, { kind: 'basal' }), ring: { n: 5, cut: .35, gap: .2, count: 5, every: 4, size: 3 }, air: { go: [.06, .5, .25], long: .07, hue: [2.2, .75, .12] },
    calm: ['heat below', 'the mountain hums', 'wait for the pour', 'black glass floor', 'iron and breath', 'slow fire'], hot: ['let it burn', 'strike the iron', 'pour', 'melt it down', 'made of this', 'never cools'] },
  gerhana: { name: 'Eclipse Flats', drop: ['totality', 'eclipse'], main: '#35f0d0', gate: '#12b8a8', alt: '#ff4f8a', key: '#fff2e0', dusk: '#06323a', fog: '#06363c', haze: [[.006, .075, .085], [.040, .045, .075]], lights: ['#8ff5e4', '#03161a', '#ffe8dc'], ink: ['#ffffff', '#35f0d0', '#ff4f8a', '#ffe08a'],
    water: { base: [.002, .020, .026], far: [.012, .150, .155], dark: [.8, .8, .8], wave: .16, kind: 0 }, prop: shape(4, .25, -.42, { kind: 'rusuk' }), ring: { n: 14, cut: 0, gap: 0, count: 5, every: 4, size: 3.1, open: 5 }, air: { go: [.45, .03, .30], long: .16, hue: [.5, 1.5, 1.3] },
    calm: ['noon without sun', 'the wheel still turns', 'walk on the mirror', 'who built this', 'shadow moves first', 'hold the quiet'], hot: ['black sun', 'bring the light back', 'break the wheel', 'it all comes round', 'burn the edge', 'one more turn'] },
  lorong: { name: 'Last Bell Hallway', drop: ['class over', 'run', 'doors open'], main: '#ff5fa8', gate: '#ff4d8f', alt: '#4fd8ff', key: '#fff6d8', dusk: '#45142e', fog: '#4c1a30', haze: [[.15, .045, .070], [.13, .050, .060]], lights: ['#ffc4d6', '#3a0c20', '#fff0d0'], ink: ['#fff8ee', '#ff5fa8', '#4fd8ff', '#ffe14a'],
    water: { base: [.022, .006, .012], far: [.160, .050, .070], dark: [.8, .8, .8], wave: .05, kind: 4 }, prop: shape(4, 1, 0, { kind: 'loker', turn: .785 }), ring: { n: 4, cut: 0, gap: 0, count: 5, every: 4, turn: .785, size: 3.1, open: 2 }, air: { go: [.10, -.12, .5], long: .05, hue: [1.6, 1.1, .8] },
    calm: ['the last bell rings', 'chalk in the air', 'locker forty seven', 'shoes on the tiles', 'nobody is watching', 'five minutes early'], hot: ['down the hall', 'skip the class', 'shake the lockers', 'summer starts here', 'spin and turn', 'books in the air'] },
  terowongan: { name: 'Harbour Tunnel', drop: ['open road', 'the whole bay', 'midnight'], main: '#2bffa0', gate: '#eafff0', alt: '#ff3a44', key: '#eafff0', dusk: '#04261a', fog: '#04281e', haze: [[.004, .050, .034], [.006, .050, .060]], lights: ['#7dffc4', '#01120c', '#e8ffe0'], ink: ['#f2fff6', '#2bffa0', '#ff5a5a', '#ffc24a'],
    water: { base: [.001, .012, .009], far: [.006, .100, .070], dark: [.8, .8, .8], wave: .35, kind: 1 }, prop: shape(4, 1, 0, { kind: 'papan', turn: .785 }), ring: { n: 18, cut: 0, gap: 0, count: 9, every: 2, size: 3.2, open: 5 }, air: { go: [0, -.04, 2.2], long: .85, hue: [.7, 1.5, 1.1] },
    calm: ['green light ahead', 'window down', 'red tail lights', 'under the harbour', 'the radio hums', 'no exit yet'], hot: ['out of the dark', 'signs on fire', 'across the water', 'foot to the floor', 'every tower awake', 'drive till morning'] },
  lentera: { name: 'Lantern Hall', drop: ['together', 'all of us', 'lanterns up'], main: '#ffc46a', gate: '#ff9a3c', alt: '#ff5a5a', key: '#fff0cf', dusk: '#2c0612', fog: '#2e0812', haze: [[.060, .010, .016], [.090, .028, .016]], lights: ['#ffc890', '#1c0308', '#ffe6bc'], ink: ['#fff6e2', '#ffc46a', '#ff6a5a', '#ffe9a0'],
    water: { base: [.016, .004, .003], far: [.110, .026, .016], dark: [.8, .8, .8], wave: .07, kind: 5 }, prop: shape(8, .9, 0, { kind: 'lilin' }), ring: { n: 12, cut: .3, gap: .18, count: 4, every: 4, size: 3.1, open: 5 }, air: { go: [.05, .16, .12], long: .05, hue: [2.0, 1.1, .35] },
    calm: ['light one candle', 'quiet in the hall', 'velvet and gold', 'the back row hums', 'an old piano waits', 'hold the light high'], hot: ['everyone now', 'stamp the floor', 'lift the roof', 'a thousand lights', 'arms in the air', 'sing it out'] },
  kabel: { name: 'Dead Wire Desert', drop: ['full volume', 'lightning'], main: '#ff8a3a', gate: '#c8401c', alt: '#f2e9dc', key: '#fff1dc', dusk: '#1c0c08', fog: '#1e0d08', haze: [[.045, .016, .008], [.030, .022, .024]], lights: ['#ffb27a', '#080404', '#ffe6cf'], ink: ['#fff3e4', '#ff8a3a', '#ff4b2a', '#f2e9dc'],
    water: { base: [.006, .003, .003], far: [.060, .022, .012], dark: [.8, .8, .8], wave: .10, kind: 6 }, prop: shape(4, 1, 0, { kind: 'ampli', turn: .785 }), ring: { n: 3, cut: .25, gap: .14, count: 4, every: 4, size: 3.1, open: 2 }, air: { go: [.75, .05, .35], long: .22, hue: [1.3, .55, .22] },
    calm: ['tubes warming up', 'dust on the boots', 'wires humming low', 'the long way round', 'motel sign flickers', 'no signal out here'], hot: ['past eleven', 'kick the gravel', 'feel the low end', 'six strings burning', 'speakers breathing', 'louder than thunder'] }
}
for (const k in SKY) SKY[k] = STARS + SKY[k]
