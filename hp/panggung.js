// Isi panggung: bangunan di kiri kanan, gerbang yang dilewati, sinar laser, cuaca, dan pecahan saat kena. Bentuknya ikut tempat lagunya (tempat.js).
// Lampunya digerakkan kick dan snare dari peta lagu, jadi nyalanya tepat di ketukan, bukan menebak dari keras suara.
import * as THREE from 'three'
import { LINE, away } from './nilai.js'
import { PLACES } from './tempat.js'

const PROPS = 30, RINGS = 10, AIR = 190, SHARD = 140, BEAMS = 14, V = (...a) => new THREE.Vector3(...a), f3 = a => `vec3(${a.map(v => v.toFixed(4)).join(',')})`, lin = hex => new THREE.Color(hex).toArray()
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647

// Bangunan per tempat. put = letak dan ukuran: [x, y, z, tinggi, tebal, condong]; paint = corak permukaannya.
// k.x tinggi 0..1, k.y tepi ke tepi 0..1, k.z terang sisi, k.w nyala nada; ed = garis tepi; hue = warna lampu.
const KIND = {
  bilah: { put: (k, s) => [s * (3 + (k % 3) * 1.25 + rnd() * .6 + k * .12), -.3, -3.6 - k * .86 - rnd() * .5, 2.6 + rnd() * 2.6 + (k % 3) * .7, .26 + rnd() * .2, s * (.1 + rnd() * .12)],
    paint: `float y=k.x*tall*2.7,sl=smoothstep(.62,.5,abs(fract(y)-.5)*2.)*smoothstep(.12,.2,k.y)*smoothstep(.88,.8,k.y)*step(k.x,.66)*step(.09,k.x);c=mix(vec3(.004,.010,.07),vec3(.02,.05,.30),k.z*(1.-k.x*.5))+hue*(sl*(on*(.75+k.z*.7)+.045)+ed*(.35+kick*.9+k.w*.6));` },
  menara: { put: (k, s) => [s * (3.5 + (k % 3) * 1.5 + rnd() * .5 + k * .1), -.1, -2.6 - k * .92, 2.4 + rnd() * 3.8 + (k % 3) * 1.3, .55 + rnd() * .5, 0],
    paint: `vec2 g=vec2(k.y*5.,k.x*tall*3.2),i=floor(g),f=fract(g);float n=fract(sin(dot(i+floor(w.z*3.),vec2(127.1,311.7)))*43758.5),win=step(.18,f.x)*step(f.x,.82)*step(.3,f.y)*step(f.y,.74)*step(.03,k.x)*step(k.x,.97),sg=step(abs(k.y-.5),.13)*step(.3,k.x)*step(k.x,.9)*step(.6,fract(w.z*1.37+step(0.,w.x)*.5)),bl=step(.2,fract(k.x*tall*1.1));
      c=mix(vec3(.010,.004,.022),vec3(.060,.012,.085),k.z)+mix(vec3(1.,.55,.2),hue,step(.5,n))*win*max(step(.66,n)*.28,on*step(.25,n)*.8)*(.5+k.z*.5);c=mix(c,hue*(.55+1.1*kick)*bl,sg*.9)+hue*ed*(.10+snap*.8)+hue*smoothstep(.02,.0,abs(k.x-.985))*(.5+snap*1.4);` },
  tiang: { float: 1, put: (k, s) => [s * (3.1 + (k % 2) * 1.9 + rnd() * .5 + k * .13), -1.5 + rnd() * 1.5 + (k % 3) * .4, -2.6 - k * .95, 2.0 + rnd() * 1.9, .22 + rnd() * .10, 0],
    paint: `float cap=step(.90,k.x)+step(k.x,.07),gap=step(.56,k.x)*step(k.x,.60),fl=smoothstep(.2,.5,abs(fract(k.y*4.)-.5));if(gap>.5)discard;c=mix(vec3(.016,.005,.024),vec3(.20,.050,.055),k.z*(.3+.7*k.x))*(1.-.5*fl*(1.-cap))+vec3(1.15,.46,.13)*smoothstep(.30,.0,w.x>0.?k.y:1.-k.y)*step(.55,k.z)*(.16+.30*k.x)+vec3(1.3,.62,.22)*(step(.525,k.x)*step(k.x,.56)+step(.60,k.x)*step(k.x,.635))*(.5+1.6*kick+k.w)+hue*ed*.18+vec3(1.,.55,.2)*cap*smoothstep(.985,1.,k.x)*(.3+snap);` },
  kristal: { put: (k, s) => [s * (2.7 + (k % 3) * 1.1 + rnd() * .7 + k * .12), -.35, -2.8 - k * .9 - rnd() * .5, 1.1 + rnd() * 2.4 + (k % 3) * .9, .30 + rnd() * .34, s * (rnd() * .55 - .12)],
    paint: `float vein=smoothstep(.05,.0,abs(fract(k.x*2.3+k.y*.8+w.z*.7)-.5)),core=pow(1.-k.x,1.5);c=mix(vec3(.002,.010,.022),vec3(.004,.046,.090),k.z*k.z)+hue*core*(.02+.28*k.w+.24*kick)*(.25+k.z)*smoothstep(.0,.5,k.z)+vec3(.5,1.,1.1)*pow(k.x,3.)*k.z*.10+hue*vein*(.06+.55*snap)+mix(hue,vec3(1.),.5)*ed*(.30+.8*kick);` },
  sirip: { float: 1, put: (k, s) => [s * (2.9 + (k % 2) * 1.7 + rnd() * .4 + k * .08), (k % 2 ? -3.4 : .2) + rnd() * 1.2, -2.4 - k * .98, 1.5 + rnd() * 1.6, .15 + rnd() * .09, s * .62], wide: 3.2,
    paint: `vec2 g=vec2(k.y*6.,k.x*tall*5.),f=fract(g);float cell=step(.08,f.x)*step(f.x,.92)*step(.10,f.y)*step(f.y,.90),row=step(abs(k.x-on0),.10);c=vec3(.16,.13,.20)*(1.-cell)*.35+mix(vec3(.006,.006,.040),vec3(.030,.020,.14),k.z*(.4+.6*k.x))*cell+hue*cell*(row*.85+.10*kick*step(.5,fract(floor(g.y)*.5)))+vec3(1.,.9,.8)*ed*(.22+snap*1.1);` },
  basal: { put: (k, s) => [s * (2.6 + (k % 4) * .78 + rnd() * .3 + k * .08), -.3, -2.6 - k * .85 - rnd() * .4, .7 + rnd() * 1.7 + (k % 4) * .95, .46 + rnd() * .18, 0],
    paint: `float cr=smoothstep(.07,.0,abs(fract(k.x*tall*.9+k.y*.35+w.z)-.5)),up=smoothstep(on0+.12,on0-.25,k.x);c=mix(vec3(.004,.002,.004),vec3(.026,.009,.010),k.z)+vec3(1.8,.42,.045)*(ed*up*(.35+1.1*kick)+cr*up*(.5+kick)+pow(1.-k.x,5.)*.55)+hue*step(.999,k.x)*.05;` },
  rusuk: { put: (k, s) => [s * (3.5 + (k % 2) * .9 + k * .13), -.3, -2.2 - k * 1.05, 4.2 + rnd() * 1.6, .24 + rnd() * .1, 0], bend: 1,
    paint: `float no=step(.5,fract(k.x*9.)),pulse=smoothstep(.10,.0,abs(fract(k.x-go*.5+w.z*.06)-.5));c=mix(vec3(.003,.018,.024),vec3(.055,.24,.25),k.z*(.3+.7*k.x))+hue*(pulse*(.35+k.w*1.4)*smoothstep(.15,.3,k.y)*smoothstep(.85,.7,k.y)+ed*(.12+.9*kick*no));` },
  loker: { put: (k, s) => [s * (3.35 + (k % 5 === 4 ? .10 : 0)), -.1, -1.2 - k * .82, 2.35, .56, 0],
    paint: `float id=floor(-w.z*1.2195+.05),pick=fract(sin(id*12.99+step(0.,w.x)*4.1)*437.5),side=step(.5,k.z),x=fract(k.y*2.),gap=smoothstep(.05,.02,min(x,1.-x)),vent=step(.80,k.x)*step(k.x,.92)*step(.45,fract(k.x*58.))*step(.24,x)*step(x,.76),grip=step(abs(k.x-.52),.055)*step(abs(x-.80),.035),open=step(.30,k.w)*step(.55,pick);
      vec3 a=pick<.5?vec3(.42,.035,.15):pick<.8?vec3(.035,.25,.32):vec3(.50,.27,.035);c=a*(.10+.62*k.z)*(.72+.28*k.x)*(1.-gap*.85);c+=vec3(1.3,.85,.62)*vent*(.05+.75*on*k.w+kick*.25)+vec3(1.,.9,.8)*grip*.4+a*3.2*open*kick*(1.-gap)*.55+vec3(1.,.75,.6)*smoothstep(.985,1.,k.x)*(.18+snap*.7);` },
  papan: { float: 1, put: (k, s) => [s * (2.75 + (k % 3) * .95 + rnd() * .3 + k * .05), .9 + (k % 4) * .55 + rnd() * .5, -2.2 - k * .98 - rnd() * .3, 1.0 + rnd() * 1.5, .30 + rnd() * .12, 0], wide: 1.5,
    paint: `float id=floor(w.z*1.02+40.),pick=fract(sin(id*78.2+step(0.,w.x)*9.7)*437.5);vec3 lamp=pick<.42?vec3(1.7,.09,.11):pick<.74?vec3(.10,1.5,.78):vec3(1.6,.80,.14);float rows=max(2.,floor(tall*2.6)),cy=fract(k.x*rows),ci=floor(k.x*rows);vec2 g=vec2((k.y-.5)*1.5,cy-.5);float m=0.;
      for(int i=0;i<4;i++){float h=fract(sin((ci*7.+float(i)*13.+id*3.)*12.9898)*437.58),o=(float(i)-1.5)*.19;m=max(m,h<.55?step(abs(g.y-o),.035)*step(abs(g.x),.16+h*.35):step(abs(g.x-o*1.3),.035)*step(abs(g.y),.14+h*.22));}
      float rim=step(k.y,.09)+step(.91,k.y)+step(k.x,.03)+step(.97,k.x),live=.28+1.05*on*k.w+.45*kick;c=mix(vec3(.004,.014,.012),vec3(.012,.040,.034),k.z)+lamp*.07*live+lamp*(rim*.75+m*1.05)*live*step(.3,k.z);` },
ampli: { put: (k, s) => [s * (3.0 + (k % 3) * .95 + k * .06), -.1, -1.9 - k * .98, 1.25 * (1 + (k * 7 % 3)) * .92 + .12, .60, 0],
    paint: `float n=max(1.,floor(tall/1.1)),cy=fract(k.x*n),id=floor(k.x*n)+floor(w.z*1.02)*3.,x=fract(k.y*2.);vec2 q=(vec2(x,cy)-vec2(.5,.43))*vec2(1.,1.08);float body=step(.035,x)*step(x,.965)*step(.03,cy)*step(cy,.97),grill=body*step(cy,.83)*step(.07,cy)*step(.08,x)*step(x,.92),push=kick*(.6+.4*k.w),r=length(q)/(.33+.022*push),cone=step(r,1.),weave=.72+.28*step(.5,fract((q.x+q.y)*34.))*step(.5,fract((q.x-q.y)*34.));
      c=mix(vec3(.004),vec3(.022,.014,.012),k.z)*(.5+.5*body)+vec3(.085,.048,.030)*grill*weave*k.z*(1.-cone*.55);c+=cone*(vec3(.050,.026,.018)*smoothstep(1.,.35,r)*k.z+hue*(smoothstep(.16,.0,abs(r-.92))*(.10+1.05*push)+smoothstep(.34,.24,r)*(.08+.95*push)));
      float panel=body*step(.85,cy)*step(cy,.95);c+=vec3(.34,.20,.09)*panel*k.z*.6+vec3(2.2,.30,.10)*panel*step(length(vec2(x-.88,(cy-.90)*1.1)),.022)*(1.+snap*2.)+vec3(1.3,1.15,.9)*panel*step(length(vec2(fract(x*8.)-.5,(cy-.90)*8.)),.24)*step(x,.72)*step(.12,x)*(.10+.5*snap);` },
  lilin: { put: (k, s) => [s * (2.55 + (k % 4) * .72 + rnd() * .35 + k * .09), -.1, -2.0 - k * .92 - rnd() * .5, .55 + rnd() * 1.15 + (k % 4) * .42, .10 + rnd() * .07, 0],
    paint: `float drip=smoothstep(.16,.0,abs(fract(k.y*2.+w.x*3.)-.5))*smoothstep(.45,1.,k.x),fl=.72+.28*sin(go*5.+w.x*9.+w.z*5.);c=mix(vec3(.018,.004,.005),vec3(.110,.036,.020),k.z*(.25+.75*k.x));c+=vec3(1.7,.62,.15)*exp((k.x-1.)*tall*4.6)*fl*(.60+.85*kick+k.w*.8)+vec3(1.,.45,.15)*ed*.10+vec3(1.,.5,.2)*drip*.10+vec3(2.3,1.5,.65)*step(.992,k.x)*fl;` }
}

export class Set {
  constructor(scene, place = 'bulan') {
    this.scene = scene; this.kits = {}; this.low = new Float32Array(13).fill(.5); this.top = new Float32Array(13).fill(.6); this.spin = new Float32Array(RINGS); this.turn = 0; this.air = 0
    this.shared = { heat: { value: 0 }, kick: { value: 0 }, snap: { value: 0 }, go: { value: 0 }, wave: { value: V(9, 0, 0) }, waveHue: { value: new THREE.Color() } }; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.c = new THREE.Color(); this.shards(scene); this.dress(place)
  }
  // Ganti tempat: bangunan, gerbang, laser, dan cuaca dibuat sekali per tempat lalu disimpan; pecahan dipakai bersama.
  dress(place) {
    for (const o of this.parts ?? []) o.visible = false
    const old = this.kits[place]; if (old) { Object.assign(this, old); for (const o of this.parts) o.visible = true; return }
    const p = this.place = PLACES[place]; seed = 5; this.parts = []; this.hue = { main: new THREE.Color(p.main), gate: new THREE.Color(p.gate), alt: new THREE.Color(p.alt), key: new THREE.Color(p.key), dusk: new THREE.Color(p.dusk) }; this.props(p); this.rings(p); this.weather(p); this.beams(p)
    const { parts, hue, level, band, lv, arch, run, drift, lz } = this; this.kits[place] = { place: p, parts, hue, level, band, lv, arch, run, drift, lz }
  }
  add(o) { o.frustumCulled = false; this.scene.add(o); this.parts.push(o); return o }
  props(p) {
    const kind = KIND[p.prop.kind], N = p.prop.sides, top = p.prop.top, blade = p.prop.kind === 'bilah', pos = [], h = [], e = [], face = [], wide = kind.wide ?? 1, off = p.prop.turn ?? 0, cuts = kind.bend ? 7 : 1
    const ring = Array.from({ length: N }, (_, i) => blade ? [[1, 0], [0, .55], [-1, 0], [0, -.55]][i] : [Math.cos(i / N * 6.28318 + off) * wide, Math.sin(i / N * 6.28318 + off) / wide ** .5]), put = (x, y, z, s, l) => { pos.push(x, y, z); h.push(y); e.push(s); face.push(l) }
    for (let i = 0; i < N; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % N], light = blade ? [.9, .35, .2, .7][i] : .15 + .85 * Math.max(0, (az + bz) / 2 * .55 - Math.sign(1) * (ax + bx) / 2 * .5 + .35)
      if (blade) { const ya = ax > 0 ? .86 : ax < 0 ? .68 : .78, yb = bx > 0 ? .86 : bx < 0 ? .68 : .78; put(ax, 0, az, 0, light); put(bx, 0, bz, 1, light); put(bx, yb, bz, 1, light); put(ax, 0, az, 0, light); put(bx, yb, bz, 1, light); put(ax, ya, az, 0, light); put(ax, ya, az, 0, light); put(bx, yb, bz, 1, light); put(.35, 1, 0, .5, light); continue }
      const cap = top === 0 ? .74 + .08 * Math.sin(i * 2.4) : 1, capB = top === 0 ? .74 + .08 * Math.sin(((i + 1) % N) * 2.4) : 1, at = (v, top2) => 1 - (1 - (top2 || (top === 0 ? .82 : top))) * v
      for (let j = 0; j < cuts; j++) { const u = j / cuts, v = (j + 1) / cuts, su = at(u), sv = at(v); put(ax * su, cap * u, az * su, 0, light); put(bx * su, capB * u, bz * su, 1, light); put(bx * sv, capB * v, bz * sv, 1, light); put(ax * su, cap * u, az * su, 0, light); put(bx * sv, capB * v, bz * sv, 1, light); put(ax * sv, cap * v, az * sv, 0, light) }
      const s = at(1); put(ax * s, cap, az * s, 0, light); put(bx * s, capB, bz * s, 1, light); put(top === 0 ? .18 : 0, 1, 0, .5, top === 0 ? light : .75)
    }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('h', new THREE.Float32BufferAttribute(h, 1)); g.setAttribute('e', new THREE.Float32BufferAttribute(e, 1)); g.setAttribute('face', new THREE.Float32BufferAttribute(face, 1))
    const at = [], shape = []; this.band = []; for (let i = 0; i < PROPS; i++) { const s = i % 2 ? 1 : -1, k = i >> 1, [x, y, z, tall, fat, lean] = kind.put(k, s); at.push(x, y, z); shape.push(tall, fat, lean + (kind.bend ? 0 : 0), k % 13); this.band.push(k % 13) }
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 3)); g.setAttribute('shape', new THREE.InstancedBufferAttribute(new Float32Array(shape), 4)); this.level = new Float32Array(PROPS); this.lv = new THREE.InstancedBufferAttribute(this.level, 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('lv', this.lv); g.instanceCount = PROPS
    this.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.shared,
      vertexShader: `attribute float h,e,face,lv;attribute vec3 at;attribute vec4 shape;uniform float go;varying vec4 k;varying vec3 w;varying float tall;
      void main(){vec3 p=position*vec3(shape.y,shape.x,shape.y);p.x*=sign(at.x);p.x+=p.y*shape.z;${kind.bend ? 'p.x-=sign(at.x)*h*h*shape.x*.62;' : ''}p+=at;${kind.float ? 'p.y+=sin(go*.35+at.z*1.7+at.x)*.10;' : ''}w=p;k=vec4(h,e,face,lv);tall=shape.x;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec4 k;varying vec3 w;varying float tall;uniform float heat,kick,snap,go;uniform vec3 wave,waveHue;
      void main(){vec3 dusk=mix(${f3(p.haze[0])},${f3(p.haze[1])},heat);float px=fwidth(k.y)*1.3,ed=max(smoothstep(.035+px,.0,k.y),smoothstep(.965-px,1.,k.y))*${blade ? 'step(k.x,.87)' : '1.'},on=smoothstep(k.w+.03,k.w-.03,k.x),on0=k.w;
      vec3 hue=mix(${f3(lin(p.main))},${f3(lin(p.alt))},heat*step(.5,fract(w.z*.61+.2))),c=vec3(0.);${kind.paint}
      float d=w.z-wave.x;c+=waveHue*exp(-d*d*1.6)*wave.y*(ed*2.+.10);c=mix(c,dusk,smoothstep(-3.,-16.5,w.z)*.62);gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` })))
  }
  // Gerbang: lewat tepat di ketukan, dan berputar tersentak tiap snare, yang dekat lebih dulu.
  rings({ ring: o }) {
    const p = [], N = o.n, R = o.size ?? 2.75, thick = o.n > 12 ? .07 : .1, at = (a, r, z) => [Math.sin(a) * r, Math.cos(a) * r, z]
    for (let i = 0; i < N; i++) {
      if (o.skip && i % o.skip >= o.skip - 2) continue; const a = (i + .5) / N * Math.PI * 2 + (o.turn ?? 0), b = (i + 1.5) / N * Math.PI * 2 + (o.turn ?? 0), mid = (a + b) / 2; if (o.open && Math.cos(mid) < (o.open === 2 ? -.9 : -.35)) continue // bagian bawah terbuka
      const s = Math.cos(mid - o.cut) > 0 ? 1 : -1, off = o.gap ? [Math.cos(o.cut) * o.gap * s, -Math.sin(o.cut) * o.gap * s, 0] : [0, 0, 0], pad = o.skip || o.open === 5 ? .0 : .02
      const q = (t, r, z) => { const [x0, y0] = at(a, r, z), [x1, y1] = at(b, r, z); return [x0 + (x1 - x0) * t + off[0], y0 + (y1 - y0) * t + off[1], z] }, A = [q(pad, R, 0), q(pad, R + thick, .05), q(pad, R + thick / 2, -.09)], B = [q(1 - pad, R, 0), q(1 - pad, R + thick, .05), q(1 - pad, R + thick / 2, -.09)]
      for (let k = 0; k < 3; k++) { const n = (k + 1) % 3; p.push(...A[k], ...B[k], ...B[n], ...A[k], ...B[n], ...A[n]) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.arch = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), RINGS); this.arch.setColorAt(0, new THREE.Color()); this.arch.count = o.count; this.add(this.arch)
  }
  // Cuaca: garis-garis pendek dalam satu kotak yang mengulang. Hujan, salju, bara, debu, atau garis laju, tergantung arahnya.
  weather({ air: o, prop }) {
    const a = [], b = []; for (let i = 0; i < AIR; i++) { const x = rnd(), y = rnd(), z = rnd(), v = rnd(); for (const e of [0, 1]) { a.push(x, y, z); b.push(e, v) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('b', new THREE.Float32BufferAttribute(b, 2)); const down = prop.kind === 'sirip' ? 3.6 : 0
    this.run = { at: { value: V() }, tail: { value: V() }, power: { value: 0 }, heat: this.shared.heat }; this.drift = V(...o.go); this.fly = V()
    const l = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.run, vertexShader: `attribute vec2 b;uniform vec3 at,tail;varying float a,v;void main(){vec3 s=vec3(13.,5.6,18.),p=mod(position*s+at*(.7+b.y*.6),s);v=b.y;a=smoothstep(0.,4.,p.z)*smoothstep(18.,15.,p.z)*(1.-b.x);p+=vec3(-6.5,${(.05 - down).toFixed(2)},-16.);p.x+=sign(p.x)*1.25*step(p.y,2.);gl_Position=projectionMatrix*viewMatrix*vec4(p-tail*b.x*(.5+b.y),1.);}`,
      fragmentShader: `varying float a,v;uniform float power,heat;void main(){vec3 c=mix(${f3(o.hue)},${f3(lin(this.place.alt).map(x => x * 1.7))},heat*step(.6,fract(v*7.)));gl_FragColor=vec4(c*a*power,1.);}` })); l.renderOrder = 2; this.add(l)
  }
  // Laser: dua kipas di kiri kanan. Kiri menyala di kick, kanan di snare, dan arahnya pindah tiap ketukan.
  beams(p) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); const a = []; for (let i = 0; i < BEAMS; i++) { const s = i % 2 ? 1 : -1, k = i >> 1; a.push(s, k, 0) } g.setAttribute('id', new THREE.InstancedBufferAttribute(new Float32Array(a), 3)); g.instanceCount = BEAMS
    this.lz = { swing: { value: 0 }, fan: { value: .2 }, left: { value: 0 }, right: { value: 0 }, a: { value: this.hue.main.clone() }, b: { value: this.hue.alt.clone() } }
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.lz,
      vertexShader: `attribute vec3 id;uniform float swing,fan,left,right;varying vec2 u;varying float on,side;void main(){u=position.xy;side=id.x;on=id.x<0.?left:right;float an=id.x*(.10+swing)+(id.y-3.)*fan*id.x,len=17.;vec2 d=vec2(-sin(an),cos(an)),o=vec2(id.x*(5.2+id.y*.55),${p.floor === null ? '-4.5' : '-.4'});vec2 q=o+d*u.y*len+vec2(d.y,-d.x)*u.x*(.05+.16*u.y);gl_Position=projectionMatrix*viewMatrix*vec4(q,-13.+id.y*.25,1.);}`,
      fragmentShader: 'varying vec2 u;varying float on,side;uniform vec3 a,b;void main(){float e=1.-abs(u.x),c=e*e*.30+pow(e,9.)*.9;gl_FragColor=vec4((side<0.?a:b)*c*on*(1.-u.y)*smoothstep(0.,.04,u.y),1.);}' })); m.renderOrder = -5; this.add(m)
  }
  shards(scene) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, .05, 0, -.018, -.03, 0, .02, -.022, .012, 0, .05, 0, .02, -.022, .012, .004, -.026, -.02], 3))
    this.shard = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), SHARD); this.shard.frustumCulled = false; this.shard.setColorAt(0, new THREE.Color()); scene.add(this.shard); this.bit = Array.from({ length: SHARD }, () => ({ life: 0, p: V(), v: V(), r: V(), w: 0, s: 1 })); this.bitAt = 0; this.shard.count = SHARD
    const none = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < SHARD; i++) this.shard.setMatrixAt(i, none)
  }
  // Kena: pecahan terlempar searah tebasan, dan gelombang cahaya berlari sepanjang panggung sampai ke cakrawala.
  hit(at, dir, hue, power, calm) {
    if (!calm) for (let i = 0, n = Math.round(12 + 16 * power); i < n; i++) { const k = this.bitAt++ % SHARD, b = this.bit[k], r = () => Math.random() - .5; b.p.set(at[0] + r() * .22, at[1] + r() * .22, at[2] + r() * .2); b.v.set(dir[0] * 3.4 + r() * 5, dir[1] * 3.4 + r() * 5 + .8, dir[2] + r() * 3 + .6).multiplyScalar(.5 + Math.random() * .8); b.r.set(r(), r(), r()).normalize(); b.w = r() * 30; b.a = Math.random() * 6; b.life = b.full = .45 + Math.random() * .4; b.s = .7 + Math.random() * 1.5 * power; this.shard.setColorAt(k, this.c.setRGB(...hue).multiplyScalar(2.6)) }
    this.shard.instanceColor.needsUpdate = true; this.shared.wave.value.set(-1, power * (calm ? .4 : 1), 0); this.shared.waveHue.value.setRGB(...hue)
  }
  // count = hitungan ketukan sejak birama pertama; kick dan snap = nyala 0..1 yang meredup sendiri.
  update(dt, { count, step, kick, snap, snares = 0, heat, main, calm, bins, hot, life = 1 }) {
    const s = this.shared, o = this.place.ring; s.heat.value = heat; s.kick.value = kick; s.snap.value = snap; s.go.value += dt * (calm ? .3 : 1); const w = s.wave.value; w.x -= dt * 24; w.y *= Math.exp(-dt * 1.7); if (w.x < -30) w.y = 0
    // Tiap pita nada dibandingkan dengan keras-lirihnya sendiri, supaya semuanya ikut bergerak walau lagunya padat.
    const now = this.low.map((_, k) => { const lo = Math.floor(1.7 ** (k * .62)), hi = Math.max(lo + 1, Math.floor(1.7 ** ((k + 1) * .62))); let v = 0; for (let j = lo; j < hi && bins; j++) v = Math.max(v, bins[j] / 255); this.low[k] += (v - this.low[k]) * (v < this.low[k] ? .2 : .004); this.top[k] += (v - this.top[k]) * (v > this.top[k] ? .3 : .003); return Math.min(1, Math.max(0, (v - this.low[k]) / (this.top[k] - this.low[k] + .06))) ** 1.6 })
    for (let i = 0; i < PROPS; i++) { const v = (calm ? .3 : .08 + now[this.band[i]] * .66) * life; this.level[i] = Math.max(v, this.level[i] - dt * 1.1) } this.lv.needsUpdate = true
    if (snares !== this.snares) { if (this.snares !== undefined && !calm) this.turn += (Math.floor(count / 16) % 2 ? -1 : 1) * Math.PI * 2 / Math.max(6, o.n * (o.n < 5 ? 2 : 1)); this.snares = snares }
    const base = Math.floor(count / o.every), c = this.c, hues = this.hue
    for (let i = 0; i < o.count; i++) {
      const n = base + i, z = LINE - away((n * o.every - count) * step), on = z < 2 && z > -15.6 && (main || z < -1.5), fade = Math.min(1, Math.max(0, (15.6 + z) / 7)); this.spin[i] += (this.turn - this.spin[i]) * (1 - Math.exp(-dt * (13 - i))); const turn = o.open ? 0 : o.cut ? (n % 2 ? .5 : -.5) + this.spin[i] * .5 : this.spin[i] + n * (o.n === 3 ? Math.PI / 3 : .06)
      this.m.compose(V(0, this.place.floor === null ? 1.2 : 1.55, z), this.q.setFromAxisAngle(V(0, 0, 1), turn), V(on ? 1 : 0, on ? 1 : 0, on ? 1 : 0)); this.arch.setMatrixAt(i, this.m); this.arch.setColorAt(i, c.copy(hot ? (n % 2 ? hues.alt : hues.key) : hues.main).multiplyScalar((.5 + kick * .7 + snap * .9) * life).lerp(hues.dusk, 1 - fade))
    }
    this.arch.instanceMatrix.needsUpdate = this.arch.instanceColor.needsUpdate = true
    const speed = calm ? .5 : main ? 1 : .45, rush = main && !calm ? 2.4 + heat * 7 : .8; this.fly.set(this.drift.x * speed * 5, this.drift.y * speed * 7, this.drift.z * rush + (calm ? 0 : kick * 1.5)); this.run.at.value.addScaledVector(this.fly, dt); const air = this.place.air; this.run.tail.value.copy(this.fly).normalize().multiplyScalar(air.long * (1 + heat * 1.4)); this.run.power.value += ((main ? .7 + heat * .6 : .45) * (.6 + life * .4) - this.run.power.value) * Math.min(1, dt * 4)
    const lz = this.lz, b = Math.floor(count), k = 1 - Math.exp(-dt * 11), pow = (.10 + heat * .55) * life; lz.swing.value += ((calm ? .2 : Math.sin(b * 2.4) * (.20 + heat * .26) + .16) - lz.swing.value) * k; lz.fan.value += ((calm ? .1 : [.05, .13, .02, .17][Math.floor(count / 4) & 3]) - lz.fan.value) * k * .6; lz.left.value = pow * (.25 + (calm ? .3 : kick) * 1.5); lz.right.value = pow * (.25 + (calm ? .3 : snap) * 1.9)
    let moved = false; for (let i = 0; i < SHARD; i++) { const b = this.bit[i]; if (b.life <= 0) continue; moved = true; b.life -= dt; const k = Math.exp(-dt * 2.6); b.v.multiplyScalar(k); b.v.y -= 5 * dt; b.p.addScaledVector(b.v, dt); b.a += b.w * dt; const z = b.life <= 0 || b.p.y < 0 ? 0 : b.s * Math.min(1, b.life / b.full * 1.6); if (!z) b.life = 0; this.m.compose(b.p, this.q.setFromAxisAngle(b.r, b.a), V(z, z, z)); this.shard.setMatrixAt(i, this.m) } if (moved) this.shard.instanceMatrix.needsUpdate = true
  }
}
