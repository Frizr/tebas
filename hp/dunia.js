// Dunia: satu dari tujuh tempat (tempat.js), jalur cahaya, balok yang datang di ketukan, dan satu pedang yang gagangnya HP pemain.
import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Glow, LEVEL } from './cahaya.js'
import { aimed, slerp, turn } from './gerak.js'
import { Words } from './kata.js'
import { FAR, LEAD, LINE, NEAR, WINDOW, away, place } from './nilai.js'
import { Set } from './panggung.js'
import { NOISE, PLACES, SKY } from './tempat.js'
import { block, centre, dot, norm, cross, split } from './potong.js'

const LIME = new THREE.Color('#d8ff2e'), V = a => new THREE.Vector3(...a)
// Siku pemain; pergelangan tangan bergerak di ujung lengan bawah, bilah mulai di ujung atas HP.
export const ELBOW = [.05, .98, 1.02], ARM = .38, ROOT = .13, TIP = 1.3
export const HUES = { datar: '#d8ff2e', tegak: '#ff3d8b', miring: '#ff9a2e', besar: '#c9f4ff' }, hueOf = n => n.big ? 'besar' : n.dir % 180 === 0 ? 'datar' : n.dir % 90 === 0 ? 'tegak' : 'miring'
const SIZE = .34, HUGE = .95, SIDE = 16

export class World {
  constructor(canvas, { calm = false, onCut = () => {}, onSplash = () => {}, onMiss = () => {}, accept = () => true, place = 'bulan' } = {}) {
    Object.assign(this, { calm, onCut, onSplash, onMiss, accept, song: null, main: false, hot: 0, heatUp: 0, pulse: 0, lights: { count: 0, step: .54, kick: 0, snap: 0, snares: 0 }, life: 1, burst: 0, place, skies: {}, beat: 0, moon: { angle: 0, at: -9e9 }, cuts: 0, kick: 0, aside: 1, shift: 0, side: 0, pieces: [], heat: [], history: [], frames: [], jolt: 0, hue: new THREE.Color('#35b6ff'), hush: 0, rise: 0 })
    const context = canvas.getContext('webgl2', { antialias: false, alpha: false, desynchronized: true, powerPreference: 'high-performance' })
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, context, antialias: false }); r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false
    // Kartu grafis bawaan prosesor mendapat cara gambar yang lebih ringan. Tingkat awalnya yang terakhir terbukti lancar di laptop ini.
    const chip = context.getExtension('WEBGL_debug_renderer_info'); this.chip = chip ? context.getParameter(chip.UNMASKED_RENDERER_WEBGL) : ''; this.slow = +/Intel|Radeon\(TM\) Graphics|SwiftShader|Adreno|Mali|PowerVR|Xclipse/i.test(this.chip)
    let kept; try { kept = JSON.parse(localStorage.tebasTingkat ?? '{}')[this.slow] } catch {}
    this.full = Math.min(devicePixelRatio, this.slow ? Math.max(1, Math.sqrt(1.1e6 / (innerWidth * innerHeight))) : 1.5); this.glow2 = new Glow(r, !!this.slow); this.level = Math.min(LEVEL.length - 1, kept ?? this.slow)
    const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog('#0b2392', 5, 17)
    const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .32; pm.dispose()
    this.camera = new THREE.PerspectiveCamera(50, 1, .05, 60)
    this.hemi = new THREE.HemisphereLight('#5f8dff', '#050a3a', 1.1); s.add(this.hemi)
    const moon = new THREE.DirectionalLight('#cfe6ff', 3.4); moon.position.set(1.6, 3, -5); s.add(moon); this.back = moon
    const front = new THREE.DirectionalLight('#6c8cff', 1.5); front.position.set(-2.5, 2.5, 4); s.add(front)
    this.sky(); this.water(); this.clouds(); this.sword(); this.trail(); this.bits(); this.boxes(); this.runway(); this.gates(); this.flashes(); this.set = new Set(s, place); this.words = new Words(s); this.go(place, true); this.resize(); this.warm(); addEventListener('resize', () => this.resize())
  }
  // Semua bahan digambar sekali di awal, supaya layar tidak tersendat saat balok, sayatan, atau jejak pertama muncul.
  warm() {
    this.now = performance.now(); this.main = true; const q = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], shown = [this.ribbon, ...this.flash, ...this.shock]
    for (const k of ['datar', 'tegak', 'miring', 'besar']) { const m = this.mats[k]; for (const [i, a] of [m.skin, m.lit, m.dead].entries()) { const p = this.piece(this.shape.small, { ...m, skin: a }, m.end.clone()); p.mesh.position.set(i * .4 - .4, 1, -2) } }
    for (const m of shown) { m.visible = true; m.frustumCulled = false } this.blade.visible = true; this.blade.quaternion.set(...q); this.blade.position.set(0, 1, 0); this.camera.position.set(0, 1.6, 2.2); this.camera.lookAt(0, 1, -.5); this.show()
    for (const p of [...this.pieces]) this.drop(p); this.main = false; this.now = undefined
  }
  // Siapkan bahan semua tempat di latar belakang, supaya berpindah lagu tidak membuat layar tersendat.
  async prepare(ids) {
    const calm = async () => { do await new Promise(r => setTimeout(r, this.main || this.busy?.() ? 400 : 30)); while (this.main || this.busy?.()) }
    for (const id of ids) {
      await calm(); if (this.known?.has(id)) continue
      const here = this.place, probe = new THREE.Mesh(this.dome.geometry, this.skyOf(id)); this.scene.add(probe); this.set.dress(id); this.renderer.setRenderTarget(this.glow2.base); const done = this.renderer.compileAsync(this.scene, this.camera); this.renderer.setRenderTarget(null); this.set.dress(here); this.scene.remove(probe)
      await done; await calm()
      this.rehearse(id)
    }
  }
  // Dipanggil di layar muat: pemain yang cepat bisa memulai lagu sebelum tempatnya sempat disiapkan.
  async open(id) { if (!this.known?.has(id)) { await new Promise(r => setTimeout(r, 30)); this.rehearse(id) } }
  // Kartu grafis baru benar-benar menyiapkan sebuah bahan saat pertama kali digambar, dan itu bisa membekukan layar sampai satu detik.
  // Jadi semua benda di tempat itu, termasuk yang baru muncul saat drop, digambar sekali di sini ke gambar yang tidak pernah ditampilkan.
  rehearse(id) {
    if ((this.known ??= new globalThis.Set()).has(id)) return; this.known.add(id)
    const here = this.place, { at } = this.moon, keep = []; this.go(id); const mine = this.set.parts, other = Object.values(this.set.kits).flatMap(k => k.parts).filter(o => !mine.includes(o))
    this.scene.traverse(o => { if (other.includes(o) || o === this.pond && !this.where.water) return; keep.push([o, o.visible, o.frustumCulled, o.count]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh && !o.count) o.count = 1 })
    this.skyPaint(); this.renderer.setRenderTarget(this.glow2.base); this.renderer.render(this.scene, this.camera); this.renderer.setRenderTarget(null)
    for (const [o, visible, culled, count] of keep) { o.visible = visible; o.frustumCulled = culled; if (o.isInstancedMesh) o.count = count }
    this.go(here); this.moon.at = at
  }
  get ratio() { return this.full * LEVEL[this.level] }
  sharp(level) { this.level = level; this.glow2.use(level) }
  // Layar yang tersendat lebih merusak rasa daripada gambar yang sedikit kurang tajam. Diperiksa tiap 40 gambar, juga di tengah lagu.
  steady(took) {
    if (this.main && this.song === null) { this.frames = []; this.calmAt = this.now + 1200; return } if (this.now < this.calmAt) return // selama memuat, lambatnya bukan karena ketajaman
    this.frames.push(took); if (this.frames.length < 40) return
    const f = this.frames.sort((a, b) => a - b), mid = f[20], now = this.now; this.frames = []; this.pace = { mid, p95: f[38] }; if (this.locked) return
    if (this.trial) { const { from, was } = this.trial; this.trial = null; if (mid > was * .94) { this.sharp(from); this.holdDown = now + 20000; return } } // turun tidak menolong: yang penuh itu prosesornya, jadi gambarnya dikembalikan
    if ((mid > 17.6 || f[34] > 22) && this.level < LEVEL.length - 1 && !(now < this.holdDown)) { this.trial = { from: this.level, was: mid }; this.wait = Math.min(20000, (this.wait ?? 3000) * 2); this.holdUp = now + this.wait; this.sharp(Math.min(LEVEL.length - 1, this.level + (mid > 27 ? 2 : 1))) }
    else if (this.level && mid * (LEVEL[this.level - 1] / LEVEL[this.level]) ** 2 < 15 && f[36] < 20 && !(now < this.holdUp)) { this.holdUp = now + 1500; this.sharp(this.level - 1) }
    try { localStorage.tebasTingkat = JSON.stringify({ ...JSON.parse(localStorage.tebasTingkat ?? '{}'), [this.slow]: this.level }) } catch {}
  }
  show() { this.renderer.info.reset(); this.skyPaint(); this.glow2.render(this.scene, this.camera, { kick: this.calm ? 0 : this.jolt, tint: this.hue }) }
  resize() {
    this.renderer.setPixelRatio(this.full); this.renderer.setSize(innerWidth, innerHeight, false); const px = this.renderer.getDrawingBufferSize(new THREE.Vector2()); this.glow2.size(px.x, px.y); this.glow2.use(this.level); this.frames = []
    this.camera.aspect = innerWidth / innerHeight; this.camera.fov = Math.min(78, 50 * Math.max(1, 1.45 / this.camera.aspect)); this.camera.updateProjectionMatrix()
  }

  // Langit tiap tempat satu bahan sendiri, dibuat saat pertama dipakai.
  sky() {
    this.air = { t: { value: 0 }, beat: { value: 0 }, snap: { value: 0 }, burst: { value: 0 }, hot: { value: 0 }, bar: { value: 0 }, turn: { value: 0 }, dim: { value: 1 }, hush: { value: 0 }, life: { value: 1 }, hit: { value: new THREE.Color(0, 0, 0) }, slit: { value: new THREE.Vector3() } }
    const shape = new THREE.PlaneGeometry(70, 44), put = m => { m.position.set(0, 5, -17); m.frustumCulled = false; return m }; this.dome = put(new THREE.Mesh(shape, this.skyOf(this.place))); this.dome.renderOrder = -10; this.scene.add(this.dome); if (!this.slow) return
    // Kartu lambat: langitnya dilukis sekali ke satu gambar, lalu dipakai untuk layar dan pantulan di air.
    const t = new THREE.WebGLRenderTarget(1280, 600, { type: THREE.HalfFloatType, depthBuffer: false }), win = { value: new THREE.Vector4() }, eye = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 40), scene = new THREE.Scene(), real = put(new THREE.Mesh(shape, this.dome.material)); scene.add(real); this.skyCard = { t, win, eye, scene, real }
    this.dome.material = new THREE.ShaderMaterial({ depthWrite: false, fog: false, uniforms: { map: { value: t.texture }, win }, vertexShader: 'varying vec2 p;void main(){p=(modelMatrix*vec4(position,1.)).xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform sampler2D map;uniform vec4 win;void main(){gl_FragColor=vec4(texture2D(map,(p-win.xy)/win.zw).rgb,1.);}' })
  }
  skyPaint() {
    const c = this.skyCard; if (!c) return; const half = 9.4 * Math.max(1.2, this.camera.aspect) * (this.camera.fov / 50) + .8 + this.aside * 8, low = this.where?.water ? -1.2 : -12, high = 15
    c.win.value.set(-half, low, half * 2, high - low); Object.assign(c.eye, { left: -half, right: half, top: high, bottom: low }); c.eye.updateProjectionMatrix(); this.renderer.setRenderTarget(c.t); this.renderer.render(c.scene, c.eye); this.renderer.setRenderTarget(null)
  }
  skyOf(id) {
    return this.skies[id] ??= new THREE.ShaderMaterial({ depthWrite: false, fog: false, uniforms: this.air, vertexShader: 'varying vec2 p;void main(){p=(modelMatrix*vec4(position,1.)).xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 p;uniform float t,beat,snap,burst,hot,bar,turn,dim,hush,life;uniform vec3 slit,hit;${NOISE}${SKY[id]}
      void main(){vec3 c=max(place(p,max(p.y,0.)),0.);float g=dot(c,vec3(.25,.6,.15));gl_FragColor=vec4(mix(vec3(g)*vec3(.5,.35,.45)*.4,c,life),1.);
      #include <colorspace_fragment>
      }` })
  }
  // Pindah ke tempat lain: langit, air atau lantai, lampu, bangunan, dan warna jalurnya ikut berganti.
  go(id, force) {
    if (!PLACES[id] || id === this.place && !force) return; this.place = id; const p = this.where = PLACES[id], w = this.pond.material.uniforms
    const real = this.skyCard?.real ?? this.dome; real.material = this.skyOf(id); this.hemi.color.set(p.lights[0]); this.hemi.groundColor.set(p.lights[1]); this.back.color.set(p.lights[2]); this.scene.fog.color.set(p.fog); this.dusk.set(p.dusk)
    this.pond.visible = !!p.water; this.mist.visible = p.floor === 'awan'; if (p.water) { w.base.value.set(...p.water.base); w.deep.value.set(...p.water.far); w.dark.value.set(...p.water.dark); w.wave.value = p.water.wave; w.kind.value = p.water.kind }
    this.inks = { main: new THREE.Color(p.main), alt: new THREE.Color(p.alt), gate: new THREE.Color(p.gate), key: new THREE.Color(p.key) }; if (!force) this.set.dress(id); this.words.dress(p.ink); this.burst = 0; this.moon.at = -9e9
  }
  water() {
    const shader = { name: 'Air', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, t: { value: 0 }, dim: { value: 1 }, rings: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) }, base: { value: new THREE.Vector3() }, deep: { value: new THREE.Vector3() }, dark: { value: new THREE.Vector3(1, 1, 1) }, wave: { value: 1 }, kind: { value: 0 }, beat: { value: 0 }, eye: { value: new THREE.Vector3() } },
      vertexShader: 'uniform mat4 textureMatrix;varying vec4 u;varying vec3 w;void main(){u=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 color,eye;uniform sampler2D tDiffuse;uniform float t,dim,wave,kind,beat;uniform vec3 base,deep,dark;uniform vec4 rings[8];varying vec4 u;varying vec3 w;${NOISE}
      void main(){vec2 n=vec2(noise(w.xz*vec2(2.2,7.)+vec2(t*.25,t*.5)),noise(w.xz*vec2(2.6,9.)-vec2(t*.2,-t*.4)+9.))-.5;n*=.034*wave;float crest=0.;vec3 glow=vec3(0.),tile=vec3(0.);
      if(kind>.5&&kind<1.5){vec2 g=w.xz*1.7,i=floor(g);float h=hash(i),age=fract(t*(.9+h*.6)+h*7.),d=length(fract(g)-.5-(vec2(hash(i+3.),hash(i+5.))-.5)*.5),k=d-age*.42,a=exp(-k*k*420.)*(1.-age);n+=a*.018;crest+=a*.35;}
      if(kind>1.5&&kind<2.5){vec2 g=w.xz*.55;float a=abs(noise(g+noise(g*1.7)*1.2)-.5),b=abs(noise(g*2.6+9.)-.5),c=smoothstep(.030,.0,a)+smoothstep(.020,.0,b)*.45;n+=c*.02;glow+=vec3(.10,.55,.60)*c*(.10+.45*beat)*smoothstep(13.,3.,length(w-eye));}
      if(kind>2.5&&kind<3.5){vec2 g=w.xz*.62+vec2(t*.035,-t*.05);float a=abs(noise(g+noise(g*1.9+t*.05)*1.5)-.5),c=smoothstep(.075,.0,a),s=noise(w.xz*3.);glow+=vec3(1.55,.30,.03)*c*c*(.22+.75*beat)*(.5+s)+vec3(.5,.05,.0)*smoothstep(.22,.0,a)*.16;n+=(1.-c)*(s-.5)*.02;}
      if(kind>3.5&&kind<4.5){vec2 g=w.xz*1.05,q=fract(g);float odd=mod(floor(g.x)+floor(g.y),2.),line=smoothstep(.03,.0,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));tile=mix(vec3(.050,.010,.022),vec3(.230,.120,.120),odd)*(1.-line*.5)*(.8+.35*beat*odd);}
      if(kind>5.5){float n=fbm(w.xz*1.7),cr=smoothstep(.045,.0,abs(noise(w.xz*1.25+n*1.3)-.5));tile=mix(vec3(.022,.010,.007),vec3(.070,.030,.016),n)*(1.-cr*.8)+vec3(.5,.14,.03)*cr*beat*.18;}
      if(kind>4.5&&kind<5.5){vec2 g=vec2(w.x*3.1,w.z*.42);g.y+=hash(vec2(floor(g.x),2.))*3.;float grain=noise(vec2(w.x*38.,w.z*2.2)),gap=smoothstep(.05,.0,min(fract(g.x),1.-fract(g.x)));tile=mix(vec3(.040,.010,.005),vec3(.130,.042,.016),hash(floor(g))*.6+grain*.4)*(1.-gap*.7);}
      for(int i=0;i<8;i++){float age=t-rings[i].z;if(age<0.||age>2.6)continue;vec2 v=w.xz-rings[i].xy;float d=length(v)+1e-4,k=d-age*.95,a=rings[i].w*exp(-k*k*60.)*exp(-age*1.7);float s=sin(k*46.);n+=v/d*s*a*.09;crest+=a*max(s,0.);}
      vec4 c=u;c.xy+=n*c.w;vec3 r=texture2DProj(tDiffuse,c).rgb;float far=length(w-eye);float f=mix(.52,.9,smoothstep(2.,9.,far));
      vec3 o=r*f*(kind>2.5?kind<3.5?.55:.78:1.)+tile+base+mix(vec3(.35,.6,1.),deep*4.,.5)*crest*.35;o=mix(o,deep*mix(vec3(1.),dark,dim),smoothstep(6.,18.,far)*.8)+glow;
      gl_FragColor=vec4(o,1.);
      #include <colorspace_fragment>
      }` }
    const w = this.pond = new Reflector(new THREE.PlaneGeometry(60, 40), { textureWidth: this.slow ? 640 : 960, textureHeight: this.slow ? 360 : 540, clipBias: .002, shader, multisample: 0 }); w.rotation.x = -Math.PI / 2; w.position.z = -8; this.scene.add(w); this.ringAt = 0
  }
  // Lantai awan untuk kuil: tidak memantulkan apa pun, hanya gumpalan yang bergulung pelan dan menyala dari bawah di ketukan.
  clouds() {
    const m = this.mistMat = new THREE.ShaderMaterial({ fog: false, uniforms: this.air, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: `varying vec3 w;uniform float t,beat,snap,burst,hot,bar,turn,dim,hush,life;uniform vec3 slit,hit;${NOISE}
      void main(){vec2 g=w.xz*vec2(.42,.34)+vec2(t*.03,t*.16);float a=fbm(g),b=fbm(g*1.0+vec2(.22,-.30)),l=clamp((a-b)*2.6+.5,0.,1.),d=-w.z;vec3 c=mix(vec3(.060,.012,.060),vec3(.62,.21,.13),l*smoothstep(.25,.75,a));c+=vec3(1.1,.45,.14)*smoothstep(.62,.85,a)*(.10+.30*beat+burst*.4);c=mix(c,vec3(.55,.17,.13),smoothstep(5.,16.,d)*.75);c*=mix(vec3(1.),vec3(.58,.50,.66),dim);gl_FragColor=vec4(mix(vec3(dot(c,vec3(.3)))*.3,c,life),1.);
      #include <colorspace_fragment>
      }` })
    const f = this.mist = new THREE.Mesh(new THREE.PlaneGeometry(60, 24), m); f.rotation.x = -Math.PI / 2; f.position.set(0, -.55, -7); this.scene.add(f); f.visible = false
  }
  ring(x, z, power) { const r = this.pond.material.uniforms.rings.value; r[this.ringAt++ % r.length].set(x, z, this.now / 1000 % 3000, this.pond.visible ? power : 0) }

  sword() {
    const g = this.blade = new THREE.Group(), sect = [[0, .030], [.72, .027], [.90, .021], [1, 0]], L = TIP - ROOT, pos = []
    const at = ([k, w]) => [[w, 0], [0, w * .26], [-w, 0], [0, -w * .26]].map(([x, z]) => [x, ROOT + k * L, z])
    for (let i = 0; i < 3; i++) { const a = at(sect[i]), b = at(sect[i + 1]); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; pos.push(...a[n], ...a[k], ...b[k], ...a[n], ...b[k], ...b[n]) } }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.computeVertexNormals()
    g.add(new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: '#dff0ff', metalness: 1, roughness: .2, envMapIntensity: 5.2, emissive: '#2c62ff', emissiveIntensity: .32, side: THREE.DoubleSide, fog: false })))
    const edge = new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false, fog: false }), line = []
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const [a, w] = sect[i], [b, v] = sect[i + 1], y0 = ROOT + a * L, y1 = ROOT + b * L, e = .0042, p = [[s * w, y0], [s * (w + e), y0], [s * (v + (i < 2 ? e : 0)), y1 + (i < 2 ? 0 : .012)], [s * v, y1]]; for (const z of [.0018, -.0018]) for (const k of [0, 1, 2, 0, 2, 3]) line.push(...p[k], z) }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3)); g.add(new THREE.Mesh(lg, Object.assign(edge, { side: THREE.DoubleSide })))
    // Gagang = HP. Ukuran asli dikali 1,25 supaya terbaca dari belakang.
    const metal = new THREE.MeshStandardMaterial({ color: '#0a1030', metalness: .85, roughness: .32, envMapIntensity: 2.4, fog: false })
    g.add(new THREE.Mesh(new RoundedBoxGeometry(.094, .196, .014, 4, .0068), metal))
    const c = document.createElement('canvas'); c.width = 256; c.height = 540; const x = c.getContext('2d'); x.fillStyle = '#1238ff'; x.fillRect(0, 0, 256, 540); x.fillStyle = '#35b6ff'; x.beginPath(); x.moveTo(0, 390); x.lineTo(256, 250); x.lineTo(256, 540); x.lineTo(0, 540); x.fill(); x.fillStyle = '#d8ff2e'; x.beginPath(); x.moveTo(128, 60); x.lineTo(222, 200); x.lineTo(34, 200); x.fill(); x.fillRect(100, 196, 56, 120)
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
    const face = new THREE.Mesh(new THREE.PlaneGeometry(.086, .184), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false })); face.position.z = .0074; g.add(face)
    const collar = new THREE.Mesh(new RoundedBoxGeometry(.086, .036, .022, 3, .005), metal); collar.position.y = .114; g.add(collar)
    // Pendar: bidang tipis yang selalu menghadap kamera.
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { power: { value: 1 } }, side: THREE.DoubleSide,
      vertexShader: `varying vec2 k;void main(){k=vec2(position.x*2.,position.y+.5);vec4 a=modelViewMatrix*vec4(0.,${ROOT.toFixed(3)},0.,1.),b=modelViewMatrix*vec4(0.,${TIP.toFixed(3)},0.,1.);vec3 d=normalize(b.xyz-a.xyz+1e-5);vec4 p=mix(a,b,k.y*1.16-.08);vec3 s=normalize(cross(d,normalize(p.xyz)));p.xyz+=s*k.x*.17;gl_Position=projectionMatrix*p;}`,
      fragmentShader: 'varying vec2 k;uniform float power;void main(){float a=pow(max(0.,1.-abs(k.x)),3.)*smoothstep(0.,.12,k.y)*smoothstep(1.,.86,k.y);gl_FragColor=vec4(vec3(.20,.42,1.)*a*power,1.);}' }))
    halo.frustumCulled = false; g.add(halo); this.halo = halo.material
    this.glow = new THREE.PointLight('#bfe4ff', 1.6, 3, 1.6); this.glow.position.y = .85; g.add(this.glow); this.scene.add(g)
  }
  trail() {
    const N = this.N = 56, g = new THREE.BufferGeometry(), at = new Float32Array((N + 1) * 2 * 2), index = []
    for (let i = 0; i <= N; i++) { at.set([i / N, 0, i / N, 1], i * 4); if (i < N) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('at', new THREE.BufferAttribute(at, 2)); g.setIndex(index)
    const m = this.trailMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { power: { value: 0 }, seed: { value: 0 } }, vertexShader: 'attribute vec2 at;varying vec2 k;void main(){k=at;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // Sobekan tipis memanjang searah ayunan: putih di dekat bilah, lalu hijau, lalu biru.
      fragmentShader: `varying vec2 k;uniform float power,seed;${NOISE}
      void main(){float s=noise(vec2(k.y*58.+seed,k.x*2.2))*.62+noise(vec2(k.y*21.-seed,k.x*1.1))*.38;float torn=smoothstep(.22+k.x*.52,.42+k.x*.55,s+k.y*.2);float rim=smoothstep(.90,.985,k.y)*smoothstep(1.01,.985,k.y);
      float a=(torn*mix(.16,.75,k.y*k.y)+rim*1.7)*pow(1.-k.x,1.5)*smoothstep(0.,.3,k.y)*power;
      vec3 c=mix(vec3(1.),vec3(.70,1.,.05),smoothstep(0.,.22,k.x));c=mix(c,vec3(.03,.22,1.),smoothstep(.2,.8,k.x));gl_FragColor=vec4(c*a,1.);
      #include <colorspace_fragment>
      }` })
    this.ribbon = new THREE.Mesh(g, m); this.ribbon.frustumCulled = false; this.scene.add(this.ribbon)
  }
  bits() { // serpihan jerami dan tetes air, satu kolam tetap
    const n = this.max = 260, g = new THREE.BufferGeometry(); this.bit = Array.from({ length: n }, () => ({ p: [0, -9, 0], v: [0, 0, 0], life: 0, drag: 0 })); this.bitAt = 0
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-9), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.translate(16, 16); x.rotate(.7); x.fillRect(-14, -3, 28, 6)
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ size: .032, map: new THREE.CanvasTexture(c), alphaTest: .4, vertexColors: true, fog: false })); this.dust.frustumCulled = false; this.scene.add(this.dust)
  }
  spray(at, v, n, wide, color, drag) { for (let i = 0; i < n; i++) { const k = this.bitAt++ % this.max, b = this.bit[k], r = () => Math.random() - .5; b.p = at.map(q => q + r() * wide); b.v = [v[0] * (.4 + Math.random()) + r() * 1.6, v[1] * (.4 + Math.random()) + r() * 1.6, v[2] * (.4 + Math.random()) + r() * 1.6]; b.life = 1.6; b.drag = drag; this.dust.geometry.attributes.color.setXYZ(k, ...color) } this.dust.geometry.attributes.color.needsUpdate = true }

  // Balok: badan gelap mengilap, tepi menyala, dan satu sabetan di mukanya. Pangkal sabetan yang lebar = sisi masuk pedang.
  boxes() {
    const paint = (big) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 460; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 460)
      for (const u of [0, 461]) { x.strokeStyle = '#7a7a7a'; x.lineWidth = 7; x.strokeRect(u + 15, 15, 430, 430) } x.fillStyle = '#fff'; x.fillRect(922, 0, 102, 460)
      if (big) { x.beginPath(); x.moveTo(20, 300); x.lineTo(180, 196); x.lineTo(440, 150); x.lineTo(270, 262); x.fill() }
      else { x.beginPath(); x.moveTo(88, 36); x.lineTo(230, 78); x.lineTo(372, 36); x.lineTo(330, 170); x.lineTo(243, 424); x.lineTo(217, 424); x.lineTo(130, 170); x.fill() } // y kanvas ke bawah = arah tebasan
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }, mark = paint(false), wide = paint(true)
    this.mats = Object.fromEntries(Object.entries(HUES).map(([k, hue]) => { const skin = new THREE.MeshStandardMaterial({ color: '#070c30', metalness: .6, roughness: .2, envMapIntensity: 2.6, emissive: hue, emissiveMap: k === 'besar' ? wide : mark, emissiveIntensity: 1.05, fog: false, toneMapped: false }), lit = skin.clone(), dead = skin.clone(); lit.emissiveIntensity = 1.7; dead.emissiveIntensity = .16
      return [k, { skin, lit, dead, end: new THREE.MeshStandardMaterial({ color: hue, metalness: .1, roughness: .5, emissive: hue, emissiveIntensity: .25, toneMapped: false }), rgb: new THREE.Color(hue).toArray() }] }))
    this.shape = { small: block(SIZE), big: block(HUGE) }
  }
  runway() {
    const m = this.roadMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { hits: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 9, 0)) }, hues: { value: Array.from({ length: 4 }, () => new THREE.Color()) }, song: { value: 0 }, step: { value: .54 }, pulse: { value: 0 }, tint: { value: new THREE.Color('#35b6ff') }, show: { value: 1 } }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: `varying vec3 w;uniform float song,step,pulse,show;uniform vec3 tint,hits[4],hues[4];
      void main(){float a=${LINE.toFixed(2)}-w.z,N=${NEAR.toFixed(2)},F=${FAR.toFixed(2)},left=a>0.?(-N+sqrt(N*N+4.*F*a))/(2.*F):a/N,v=N+2.*F*max(left,0.);
      float px=fwidth(w.x)*1.2,pz=fwidth(w.z)*1.2,b=(song+left)/step,d=abs(fract(b+.5)-.5)*step*v,bar=smoothstep(.022+pz,.004,d)*(mod(floor(b+.5),4.)<.5?1.5:.7);
      float ax=abs(w.x),edge=smoothstep(.022+px,.002,abs(ax-.86)),lane=smoothstep(.008+px,.0,abs(ax-.26))*.22,glow=exp(-abs(ax-.86)*14.)*.32,line=smoothstep(.035+pz,.006,abs(a))*1.3+exp(-abs(a)*9.)*.35;
      float inside=smoothstep(.88,.86,ax);vec3 c=tint*(edge*1.5+glow+(bar+lane)*inside)*(1.+pulse*1.4)+vec3(.85,1.,.35)*line*inside*(1.+pulse);
      for(int i=0;i<4;i++){float age=hits[i].y,d=a-age*24.;c+=hues[i]*hits[i].z*(exp(-d*d*.9)*exp(-age*1.5)*(inside*.55+edge*4.)+exp(-pow((w.x-hits[i].x)*4.,2.))*exp(-max(a,0.)*.35)*exp(-age*7.)*.55*inside);}
      float far=smoothstep(15.5,9.,a),near=smoothstep(-1.1,-.2,a);float k=max(max(c.r,c.g),c.b);gl_FragColor=vec4(c/max(k,1e-3)*min(k,3.2)+vec3(.004,.012,.07)*(1.-min(k,1.)),clamp(max(k,.62*inside),0.,1.)*far*near*show);
      #include <colorspace_fragment>
      }` })
    const road = this.road = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 16.6), m); road.rotation.x = -Math.PI / 2; road.position.set(0, .016, -7.4); road.renderOrder = 1; this.scene.add(road)
  }
  // Gerbang: sepasang serpihan miring tiap dua ketukan, lewat di samping pemain tepat waktu.
  gates() {
    const g = new THREE.BufferGeometry(), at = (y, w, z) => [[-w + y * .22, y, z], [w + y * .22, y, z]], [a, b] = at(0, .06, 0), [d, c] = at(2.5, .014, 0), e = [.33, 1.35, .07]
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...e, ...b, ...c, ...e, ...c, ...d, ...e, ...d, ...a, ...e], 3))
    this.gate = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), SIDE * 2); this.gate.frustumCulled = false; this.gate.setColorAt(0, new THREE.Color()); this.scene.add(this.gate); this.paint = new THREE.Color(); this.dusk = new THREE.Color('#0a1f7a'); this.spot = new THREE.Matrix4()
  }
  flashes() { // garis putih sesaat di sepanjang sayatan
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 }, hue: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;uniform vec3 hue;void main(){float w=max(0.,1.-abs(u.x)),a=smoothstep(w*(1.-k),0.,abs(u.y)),h=pow(max(0.,1.-abs(u.y)),4.)*w*(1.-k);gl_FragColor=vec4((vec3(1.)*a+hue*h*.8)*(1.-k*k),1.);}' })
    this.shock = Array.from({ length: 4 }, () => { const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 }, ang: { value: 0 }, hue: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform float k,ang;uniform vec3 hue;void main(){vec2 al=vec2(cos(ang),sin(ang)),up=vec2(-al.y,al.x);float s=dot(u,up),part=sign(s);vec2 q=u+al*part*.12*k-up*part*.05;float r=length(q),R=.16+.76*(1.-pow(1.-k,3.)),w=.055*(1.-k)+.006,ring=smoothstep(w,0.,abs(r-R))*step(.05,abs(s)),core=exp(-r*r*26.)*pow(1.-k,4.);float a=atan(q.y,q.x),ray=pow(max(0.,cos(a*9.+ang*3.)),18.)*smoothstep(R,R*.3,r)*smoothstep(.05,.2,r)*(1.-k);gl_FragColor=vec4((hue*(ring*1.15+ray*.45)+vec3(1.)*core*.7)*(1.-k*k),1.);}` })); s.visible = false; s.renderOrder = 5; s.at = -9e9; this.scene.add(s); return s }); this.shockAt = 0
    this.flash = Array.from({ length: 5 }, () => { const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m.clone()); f.visible = false; f.renderOrder = 5; f.at = -9e9; this.scene.add(f); return f }); this.flashAt = 0
  }
  mesh(body, off, mats, hot) {
    const tris = [...body.side, ...body.cap, ...body.cut], n = tris.length * 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let i = 0
    tris.forEach(tri => { const face = norm(cross([0, 1, 2].map(j => tri[1][j] - tri[0][j]), [0, 1, 2].map(j => tri[2][j] - tri[0][j])))
      for (const p of tri) { pos.set([p[0] - off[0], p[1] - off[1], p[2] - off[2]], i * 3); nor.set(face, i * 3); uv.set([p[3], p[4]], i * 2); i++ } })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    const a = body.side.length * 3, b = body.cap.length * 3; g.addGroup(0, a, 0); g.addGroup(a, b, 1); g.addGroup(a + b, n - a - b, 2)
    return new THREE.Mesh(g, [mats.skin, mats.end, hot ?? mats.end])
  }
  piece(body, mats, hot) {
    const off = centre(body), m = this.mesh(body, off, mats, hot), p = { body, off, mesh: m, mats, half: .1, v: [0, 0, 0], w: [0, 0, 0], wet: 0 }
    this.pieces.push(p); this.scene.add(m); return p
  }
  drop(p) { this.scene.remove(p.mesh); p.mesh.geometry.dispose(); this.pieces.splice(this.pieces.indexOf(p), 1) }
  // Satu balok untuk satu ketukan. wait: menunggu di garis sampai ditebas (latihan).
  roll(note) {
    const p = this.piece(note.big ? this.shape.big : this.shape.small, this.mats[hueOf(note)]); p.fly = note; p.r = note.big ? .62 : .27; p.half = note.big ? .5 : .17; p.born = this.now ?? performance.now()
    p.mesh.rotation.z = note.big ? 0 : (note.dir + 90) * Math.PI / 180; p.mesh.position.set(0, -5, -14)
  }
  clearRolls() { for (const p of [...this.pieces]) if (p.fly) this.drop(p) }
  get ready() { return this.pieces.filter(p => p.fly?.wait && this.now - p.born > 260).length }
  splitMoon(angle) { this.moon = { angle, at: this.now }; this.burst = 1 }
  project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight] }
  // Kebalikan dari project: bilah yang menunjuk ke titik layar ini di garis tebas.
  under(px, py) {
    const o = this.camera.position, d = new THREE.Vector3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).unproject(this.camera).sub(o), k = (-.14 - o.z) / Math.min(-.05, d.z), x = o.x + d.x * k - ELBOW[0], y = o.y + d.y * k - ELBOW[1]
    return aimed(-Math.atan2(x, 1.16), Math.atan2(y, Math.hypot(x, 1.16)))
  }
  hand(q) { const d = turn(q, [0, 1, 0]); return [ELBOW[0] + d[0] * ARM, ELBOW[1] + d[1] * ARM, ELBOW[2] + d[2] * ARM] }
  // Bilah menyapu dari pose lama ke pose baru; dicek rapat supaya ayunan cepat tidak menembus.
  sweep(from, to, dt) {
    if (!from || dt <= 0 || this.now - (this.sweptAt ?? 0) > 160) { this.sweptAt = this.now; return } this.sweptAt = this.now // sesudah layar macet, jalur bilahnya tidak diketahui
    const tip = q => { const h = this.hand(q), d = turn(q, [0, 1, 0]); return [h[0] + d[0] * TIP, h[1] + d[1] * TIP, h[2] + d[2] * TIP] }, a = tip(from), b = tip(to), far = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
    this.tipSpeed = far / dt; if (this.tipSpeed < 1.6) return
    const steps = Math.min(40, Math.ceil(far / .035)); let old = from
    for (let i = 1; i <= steps; i++) {
      const q = slerp(from, to, i / steps), was = old; old = q
      for (const t of [...this.pieces]) {
        const note = t.fly; if (!note || (note.wait ? this.now - t.born < 260 : Math.abs(note.t - this.song) > WINDOW)) continue
        const { gap, v, c, on, d } = this.touch(t, was, q, dt / steps); if (gap > t.r || Math.hypot(...v) < 1.1 || !this.accept(note, v)) continue
        this.cut(t, t.mesh.position.toArray().map((x, k) => x + (on[k] - c[k]) * .35), d, v)
      }
    }
  }
  // Jarak bilah ke satu balok, dan laju bilah di titik itu. Kedalaman dimaafkan: balok yang belum sampai atau baru lewat dianggap di dekat garis.
  touch(t, was, q, dt) {
    const h = this.hand(q), d = turn(q, [0, 1, 0]), h0 = this.hand(was), d0 = turn(was, [0, 1, 0]), p = h.map((v, k) => v + d[k] * ROOT), e = h.map((v, k) => v + d[k] * TIP), m = t.mesh.position
    const c = [m.x, m.y, Math.max(-.5, Math.min(.1, m.z))], u = Math.max(0, Math.min(1, dot(c.map((x, k) => x - p[k]), d) / (TIP - ROOT))), on = p.map((x, k) => x + (e[k] - x) * u), r = ROOT + u * (TIP - ROOT)
    return { gap: Math.hypot(...on.map((x, k) => x - c[k])), v: [0, 1, 2].map(k => (h[k] + d[k] * r - h0[k] - d0[k] * r) / dt), c, on, d }
  }
  // Apakah ayunan yang sedang berjalan akan mengenai balok ini dalam `ahead` milidetik? Dipakai supaya bunyi dan getarnya tiba tepat di ketukan, bukan sesudahnya.
  coming(note, ahead) {
    const h = this.history, b = h.at(-1), a = h.findLast(x => b.t - x.t >= 18), t = this.pieces.find(p => p.fly === note); if (!a || !t || (this.tipSpeed ?? 0) < 3) return false
    const gap = b.t - a.t; let old = b.q; for (let i = 1; i <= 8; i++) { const q = slerp(a.q, b.q, 1 + ahead * i / 8 / gap), x = this.touch(t, old, q, ahead / 8000); old = q; if (x.gap < t.r && this.accept(note, x.v)) return true } return false
  }
  cut(t, at, dir, v) {
    let n = norm(cross(dir, v)); if (n[1] < 0) n = n.map(x => -x)
    const note = t.fly, inv = t.mesh.quaternion.clone().invert(), ln = V(n).applyQuaternion(inv).toArray(), lp = V(at).sub(t.mesh.position).applyQuaternion(inv).toArray().map((x, k) => x + t.off[k]), two = split(t.body, ln, dot(ln, lp)); if (!two) return
    const hot = t.mats.end.clone(); hot.emissiveIntensity = 3.4; this.heat.push({ m: hot, t: this.now }); const s = Math.min(6, Math.hypot(...v)), f = norm(v)
    two.forEach((b, i) => { const p = this.piece(b, t.mats, hot), k = i ? -1 : 1; p.half = t.half * .7; p.mesh.quaternion.copy(t.mesh.quaternion); p.mesh.position.copy(t.mesh.position).add(V(p.off.map((x, j) => x - t.off[j])).applyQuaternion(t.mesh.quaternion))
      p.slow = this.now; p.v = [0, 1, 2].map(j => f[j] * s * .28 + n[j] * k * (note.big ? 1.1 : 1.7) + (j === 2 ? .9 : j === 1 ? .7 : 0)); p.w = cross(n, f).map(x => -x * k * (2 + s * .5)) })
    this.drop(t); this.cuts++; this.pulse = 1; this.kick = this.calm ? 0 : Math.min(1, s / 5); const tilt = Math.atan2(v[1], v[0]); this.last3 = { at, f, rgb: t.mats.rgb, tilt }
    const fl = this.flash[this.flashAt++ % 5]; fl.position.set(at[0], at[1], at[2] + .1); fl.rotation.z = Math.atan2(v[1], v[0]); fl.scale.set(note.big ? 4.6 : 1.9, note.big ? .34 : .17, 1); fl.material.uniforms.hue.value.fromArray(t.mats.rgb); fl.at = this.now
    this.onCut({ speed: s, x: at[0], at, note, v, tilt })
  }
  // Seluruh panggung menjawab satu tebasan. power: 0,5 kurang tepat, 1 tepat, 2 balok besar.
  strike(power) {
    const { at, f, rgb, tilt } = this.last3, u = this.roadMat.uniforms, k = this.shockAt++ % 4, s = this.shock[k]
    this.jolt = Math.min(1.4, .45 + power * .55); this.way = f; this.hue.setRGB(...rgb); this.set.hit(at, f, rgb, power, this.calm); this.words.cut(Math.atan(Math.tan(tilt)), Math.min(1.6, power)); this.spray(at, f.map(x => x * 2.6), 14, .16, rgb, 2.2)
    u.hits.value[k].set(at[0], 0, Math.min(1.8, power)); u.hues.value[k].setRGB(...rgb); s.at = this.now; s.long = power > 1.5 ? 620 : 300; s.position.set(at[0], at[1], at[2] + .12); s.scale.setScalar(1.1 + power * .9); s.material.uniforms.ang.value = tilt; s.material.uniforms.hue.value.setRGB(...rgb)
  }
  physics(dt) {
    for (const p of [...this.pieces]) {
      const m = p.mesh
      if (p.fly) {
        const note = p.fly, left = note.wait ? 0 : note.t - this.song, at = place(note, left), age = Math.min(1, (this.now - p.born) / 240); m.position.set(at[0], at[1] + (note.wait && !this.calm ? Math.sin(this.now / 420 + note.lane) * .012 : 0), at[2]); m.scale.setScalar(Math.max(.01, 1 - (1 - age) ** 3)); this.lit(p, note.wait || Math.abs(left) < .1)
        if (left < -WINDOW) { p.fly = null; p.gone = true; p.v = [0, -1.1, NEAR]; m.material = [p.mats.dead, m.material[1], m.material[2]]; this.onMiss(note, at) }
        continue
      }
      // Belahan tertahan sekejap di tempat tebasannya, baru terlempar.
      const all = dt; if (p.slow && !this.calm) dt = all * (this.now - p.slow < 75 ? .12 : 1.25)
      p.v[1] -= 9.8 * dt * (p.gone ? .35 : 1)
      const low = m.position.y - p.half
      if (low < 0 && !p.wet && this.pond.visible) { p.wet = this.now; const hard = Math.min(1.2, Math.abs(p.v[1]) * .28); this.ring(m.position.x, m.position.z, hard); this.spray([m.position.x, .03, m.position.z], [0, 2.1 * hard, 0], 14, .16, [.55, .78, 1], .4); this.onSplash({ hard, x: m.position.x }) }
      if (p.wet) { const k = Math.exp(-dt * 4.5); p.v = [p.v[0] * k, p.v[1] * k - .55 * dt, p.v[2] * k]; p.w = p.w.map(v => v * k) }
      m.position.add(V(p.v).multiplyScalar(dt)); const r = Math.hypot(...p.w); if (r > 1e-3) m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(p.w).divideScalar(r), r * dt))
      if (m.position.y < (this.pond.visible ? -p.half * 1.8 : -6) || m.position.z > 1.9) this.drop(p); dt = all
    }
    this.heat = this.heat.filter(h => { const k = (this.now - h.t) / 700; h.m.emissiveIntensity = .25 + 3.2 * Math.max(0, 1 - k) ** 2; return k < 1 })
    const at = this.dust.geometry.attributes.position
    this.bit.forEach((b, i) => { if (b.life > 0) { b.life -= dt; const k = Math.exp(-dt * b.drag); b.v = [b.v[0] * k, b.v[1] * k - 6 * dt, b.v[2] * k]; b.p = b.p.map((x, j) => x + b.v[j] * dt); if (b.p[1] < 0 || b.life <= 0) { b.life = 0; b.p = [0, -9, 0] } at.setXYZ(i, ...b.p) } }); at.needsUpdate = true
  }
  lit(p, on) { if (p.on !== on) { p.on = on; p.mesh.material = [on ? p.mats.lit : p.mats.skin, p.mesh.material[1], p.mesh.material[2]] } }
  // Semua lampu berjalan dengan jam lagu: lights.count = hitungan ketukan, kick dan snap = nyala dari peta lagu.
  stageAt(dt) {
    const { count, step, snares } = this.lights, calm = this.calm, t = count * step, k = 1 - Math.exp(-dt * 6), P = this.paint, I = this.inks, kick = calm ? .12 : this.lights.kick, snap = calm ? 0 : this.lights.snap
    this.heatUp += (this.hot - this.heatUp) * k; this.pulse *= Math.exp(-dt * 7); this.burst = Math.max(0, this.burst - dt / 4.2); const hush = this.words.busy && this.main ? 1 : 0; this.hush += (hush - this.hush) * k
    this.set.update(dt, { count, step, kick, snap, snares, heat: this.heatUp, main: this.main, calm, bins: this.bins, hot: this.hot > .5, life: this.life })
    for (const h of this.roadMat.uniforms.hits.value) h.y += dt
    const road = this.roadMat.uniforms; road.song.value = t; road.step.value = step; road.pulse.value = calm ? 0 : Math.max(this.pulse * .8, kick * .6); road.tint.value.copy(I.main).lerp(P.copy(I.alt), this.heatUp).multiplyScalar(.25 + this.life * .75)
    const base = Math.floor(count)
    for (let i = 0; i < SIDE; i++) { const n = base + i - 1, z = LINE - away((n - count) * step), on = z < 1.7 && z > -15.4, tall = n % 4 === 0 ? 0 : n % 2 ? .34 : .52, fade = Math.min(1, Math.max(0, (15.4 + z) / 6))
      P.copy(n % 4 === 0 ? I.key : this.heatUp > .5 && n % 2 ? I.alt : I.gate).multiplyScalar((.6 + (n % 2 ? snap : kick) * 1.1) * this.life).lerp(this.dusk, 1 - fade)
      for (const s of [0, 1]) { const m = this.spot.makeScale(on ? (s ? 1 : -1) : 0, on ? tall : 0, on ? 1 : 0); m.setPosition(s ? 1.45 : -1.45, 0, z); this.gate.setMatrixAt(i * 2 + s, m); this.gate.setColorAt(i * 2 + s, P) } }
    this.gate.instanceMatrix.needsUpdate = this.gate.instanceColor.needsUpdate = true
    const a = this.air; a.beat.value = kick; a.snap.value = snap; a.burst.value = calm ? Math.min(.25, this.burst) : this.burst; a.hot.value = this.heatUp; a.bar.value = count / 4; a.turn.value += (this.set.turn - a.turn.value) * (1 - Math.exp(-dt * 9)); a.life.value = this.life
    a.dim.value += ((this.main ? 1 : .15) - a.dim.value) * k; this.pond.material.uniforms.dim.value = a.dim.value; this.pond.material.uniforms.beat.value = kick
    a.hush.value = this.hush; a.hit.value.copy(this.hue).multiplyScalar(calm ? this.jolt * .2 : this.jolt * .32)
    for (const s of this.shock) { const a = (this.now - s.at) / (s.long ?? 300); s.visible = a < 1; s.material.uniforms.k.value = Math.min(1, a) }
    for (const f of this.flash) { const a = (this.now - f.at) / (f.scale.x > 3 ? 420 : 190); f.visible = a < 1; f.material.uniforms.k.value = Math.min(1, a) }
  }
  ribbonAt(power) { // jejak 120 ms terakhir, halus walau gambarnya jarang
    const h = this.history, at = this.ribbon.geometry.attributes.position, span = 120; let j = h.length - 1
    for (let i = 0; i <= this.N; i++) {
      const t = this.now - i / this.N * span; while (j > 0 && h[j - 1].t >= t) j--
      const b = h[j], a = h[Math.max(0, j - 1)], q = b.t > a.t && t < b.t ? slerp(a.q, b.q, Math.max(0, (t - a.t) / (b.t - a.t))) : b.q, o = this.hand(q), d = turn(q, [0, 1, 0])
      at.setXYZ(i * 2, o[0] + d[0] * .3, o[1] + d[1] * .3, o[2] + d[2] * .3); at.setXYZ(i * 2 + 1, o[0] + d[0] * TIP, o[1] + d[1] * TIP, o[2] + d[2] * TIP)
    }
    at.needsUpdate = true; this.trailMat.uniforms.power.value = power; this.ribbon.visible = power > .01
  }
  render(q, now, { live = true } = {}) {
    const old = this.now ?? now, dt = Math.min(.05, (now - old) / 1000); this.now = now
    if (live) this.sweep(this.wasLive ? this.q : null, q, dt); else this.tipSpeed = 0
    this.wasLive = live; this.q = q; this.history.push({ t: now, q }); while (this.history.length > 2 && now - this.history[1].t > 160) this.history.shift()
    this.physics(dt); if (this.song !== null && this.main) this.words.update(this.song, dt, { beat: this.calm ? 0 : this.lights.kick, hot: this.hot > .5, calm: this.calm }); else this.words.busy = 0
    if (this.words.slam) { if (!this.calm) this.jolt = Math.max(this.jolt, .22); this.words.slam = false }
    this.words.page.visible = this.main && this.song !== null; this.stageAt(dt); this.blade.visible = this.main; this.blade.position.set(...this.hand(q)); this.blade.quaternion.set(...q)
    const fast = Math.min(1, Math.max(0, ((this.tipSpeed ?? 0) - 2) / 7)); this.fast = Math.max(fast, (this.fast ?? 0) - dt * 7); this.ribbonAt(live && this.main ? this.fast : 0)
    this.halo.uniforms.power.value = .55 + this.fast * .9; this.glow.intensity = 1.6 + this.fast * 3; this.trailMat.uniforms.seed.value = Math.floor(now / 90) % 50
    const slit = this.air.slit.value, age = (now - this.moon.at) / 1000, open = age < 0 || age > 5 ? 0 : this.calm ? .06 * (age < 3) : age < .12 ? age / .12 : age < 2.6 ? 1 : Math.max(0, 1 - (age - 2.6) / 2.2) ** 2
    slit.set(this.moon.angle, open * (this.calm ? 1 : .27), Math.max(0, 1 - age / 4.6) * (open > 0))
    this.air.t.value = this.pond.material.uniforms.t.value = now / 1000 % 3000
    const ease = 1 - Math.exp(-dt * 4); this.aside += ((this.main ? 0 : 1) - this.aside) * ease; this.kick *= Math.exp(-dt * 16); this.jolt *= Math.exp(-dt * 7.5); if (this.jolt < .004) this.jolt = 0
    const c = this.camera, sway = this.calm ? 0 : Math.sin(now / 2600) * this.aside; c.position.set(sway * .16, 1.66 - this.aside * .5, 2.16 + this.aside * .5); const j = this.calm ? 0 : this.jolt, w = this.way ?? [0, 0, 0]; c.position.x -= w[0] * j * .035; c.position.y -= w[1] * j * .03; c.position.z -= j * .06
    c.lookAt(w[0] * j * .03, 1.22 + this.aside * .57 + w[1] * j * .03, -.5); c.rotation.z += -w[0] * j * .014 + (this.main && !this.calm ? Math.sin(now / 3100) * .006 : 0)
    // Di halaman lagu, tengah pemandangannya digeser ke celah kertas di kiri.
    this.side += (this.shift - this.side) * ease; if (Math.abs(this.side) < .001 && !this.shift) { this.side = 0; if (c.view?.enabled) c.clearViewOffset() } else c.setViewOffset(innerWidth, innerHeight, innerWidth * .235 * this.side, 0, innerWidth, innerHeight)
    this.pond.material.uniforms.eye.value.copy(c.position); this.show()
    this.steady(now - old)
  }
}
