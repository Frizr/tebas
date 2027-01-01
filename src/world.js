// Kota biru di balik kertas. Terlihat lewat sayatan di menu, dan sepenuhnya saat bermain.
import * as THREE from 'three'
import * as paint from './paint.js'
import * as S from './shaders.js'

const { Vector3: V3, Color } = THREE
const plain = hex => { const c = new Color(); c.setStyle(hex, THREE.LinearSRGBColorSpace); return new V3(c.r, c.g, c.b) }
const rnd = (seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 })(4711)
export const HUE = { datar: plain('#d8ff2e'), tegak: plain('#ff3d8b'), miring: plain('#ff9a1f'), emas: plain('#d8ff2e') }
const ICE = plain('#9fe9ff')
export const hueOf = d => d % 180 === 0 ? HUE.datar : d % 90 === 0 ? HUE.tegak : HUE.miring
export const HIT_Z = -22.7, UNIT = 1.02, MID = 2.02, SPEED = 15   // bidang tebas dan laju kotak (m/s)
export const plane = (x, y, z = HIT_Z) => new V3(x * UNIT, MID + y * UNIT, z)
const POSES = {
  masuk: { at: [0, 3.4, 4], to: [0, 3.2, -10], fov: 62 },
  menu: { at: [-.25, 2.35, -12], to: [.12, 2.85, -20], fov: 56 },
  main: { at: [0, 2.0, -20], to: [0, 2.12, -40], fov: 60 },
  hasil: { at: [.1, 5.4, -12.4], to: [.1, 3.2, -24], fov: 58 }
}
const ease = k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2

export class World {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = true; r.info.autoReset = false
    this.scene = new THREE.Scene(); this.scene.background = new Color(.012, .02, .045)
    this.camera = new THREE.PerspectiveCamera(52, 1, .1, 160); this.camera.layers.enable(1)
    this.air = {
      T: { value: 0 }, uFront: { value: 24 }, uBolt: { value: 0 }, uHush: { value: 1 }, uBeat: { value: 0 }, uGain: { value: 3.6 }, uEye: { value: new V3() }, uTint: { value: new V3(.042, .078, .165) },
      uL: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 1)) }, uC: { value: Array.from({ length: 8 }, () => new V3()) }
    }
    this.scale = 1; this.fall = 0; this.lamps = []; this.pose = { name: 'masuk', from: null, k: 1, time: 1 }; this.kick = 0; this.shake = 0
    this.at = new V3(...POSES.masuk.at); this.to = new V3(...POSES.masuk.to); this.fov = POSES.masuk.fov; this.sway = { x: 0, y: 0 }; this.slow = 0; this.half = 0
    this.street(); this.weather(); this.playthings()
    this.resize(); addEventListener('resize', () => this.resize())
  }
  mat(kind, extra = {}, options = {}) { return new THREE.ShaderMaterial({ vertexShader: kind.vertex, fragmentShader: kind.fragment, uniforms: { ...this.air, ...extra }, ...options }) }
  tex(source, w, h) {
    const t = w ? new THREE.DataTexture(source, w, h) : new THREE.CanvasTexture(source)
    t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t
  }

  /* ---------- gang ---------- */
  street() {
    const root = this.scene, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0)
    const [base, light] = paint.facadeAtlas(), plate = new THREE.PlaneGeometry(5, 10), n = 42
    const walls = new THREE.InstancedMesh(plate, this.mat(S.facade, { base: { value: this.tex(base) }, light: { value: this.tex(light) } }), n)
    const cell = new Float32Array(n * 2), seed = new Float32Array(n), props = [], glows = []
    const prop = (x, y, z, w, h, d, c, tilt = 0) => props.push([x, y, z, w, h, d, c, tilt])
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0, k = i >> 1, z = 8 - k * 5, side = left ? -1 : 1, kind = (k * 3 + (left ? 0 : 1) + (k >> 2)) % 4
      m.makeRotationFromQuaternion(q.setFromAxisAngle(up, left ? Math.PI / 2 : -Math.PI / 2)); m.setPosition(side * (4.35 + (k % 3) * .12), 5, z); walls.setMatrixAt(i, m)
      cell[i * 2] = kind; seed[i] = rnd()
      // Kanopi seng, AC, talang, dan ember.
      if (kind % 2) { prop(side * 3.75, 3.22, z, 1.5, .05, 4.7, [.55, .5, .46], side * .16); for (const e of [-2.2, 2.2]) prop(side * 3.1, 1.55, z + e, .05, 3.1, .05, [.35, .36, .4]) }
      for (let a = 0; a < 2; a++) if (rnd() > .35) { const y = 3.9 + rnd() * 4, zz = z - 1.8 + rnd() * 3.6; prop(side * 4.12, y, zz, .42, .52, .8, [.4, .41, .4]); prop(side * 3.9, y, zz, .03, .4, .4, [.1, .1, .12]) }
      prop(side * 4.2, 5, z + 2.45, .1, 10, .1, [.4, .42, .42])
      prop(side * 4.1, 10.1, z, .7, .28, 5, [.32, .32, .34])
    }
    plate.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 2)); plate.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 1)); root.add(walls)
    // Papan nama: tegak menghadap jalan, mendatar menempel di atas toko.
    const signs = [], add = (i, x, y, z, w, h, d, face) => signs.push([i, x, y, z, w, h, d, face])
    const order = [0, 5, 2, 1, 7, 4, 6, 3, 2, 0, 5, 1, 4, 3, 7, 6, 2, 0, 1, 5]
    for (let k = 0; k < 20; k++) {
      const left = k % 2 === 0, side = left ? -1 : 1, z = 2.4 - k * 4.75, h = 3 + (k * 7 % 3) * .5
      add(order[k], side * (3.62 - (k % 3) * .12), 5.1 + (k * 5 % 4) * .55, z, h / 4, h, .22, 0)
      add(8 + (k * 3 + 1) % 8, -side * 4.2, 3.72, z - .6, 3.7, .92, .2, 1)
      if (k % 3 === 0 && k) add(8 + (k * 5 + 3) % 8, side * 2.9, 3.5, z - 2.2, 2, .5, .16, 0)
    }
    const geo = new THREE.BoxGeometry(1, 1, 1), uv = new Float32Array(signs.length * 4), sseed = new Float32Array(signs.length)
    const boards = new THREE.InstancedMesh(geo, this.mat(S.decor, { map: { value: this.tex(paint.decorAtlas()) } }), signs.length), size = new V3(), pos = new V3()
    signs.forEach(([i, x, y, z, w, h, d, face], k) => {
      m.compose(pos.set(x, y, z), q.setFromAxisAngle(up, face ? (x < 0 ? Math.PI / 2 : -Math.PI / 2) : 0), size.set(w, h, d)); boards.setMatrixAt(k, m)
      uv.set(paint.decorCell(i), k * 4); sseed[k] = (k * .377) % 1
      const mix = plain(paint.DECOR[i][2]).multiplyScalar(.75).add(plain(paint.DECOR[i][3]).multiplyScalar(.5))
      glows.push([x, y, z, mix.clone().multiplyScalar(.36), face ? 4 : w * 5.5, face ? 3.4 : h * 1.75, .5, sseed[k]])
      this.lamps.push({ p: new V3(x - Math.sign(x) * (face ? .7 : 0), y - (face ? .1 : h * .2), z + .4), c: mix.multiplyScalar(face ? 1.05 : 1.35), w: .16, on: 1, street: true })
    })
    geo.setAttribute('cell', new THREE.InstancedBufferAttribute(uv, 4)); geo.setAttribute('seed', new THREE.InstancedBufferAttribute(sseed, 1)); root.add(boards)
    // Tiang listrik dan kabel yang semrawut.
    const wire = (a, b, sag, thick = .018) => { let prev = null; for (let i = 0; i <= 9; i++) { const k = i / 9, p = new V3().lerpVectors(a, b, k); p.y -= sag * 4 * k * (1 - k); if (prev) props.push([prev, p, thick]); prev = p } }
    for (let k = 0; k < 9; k++) {
      const side = k % 2 ? 1 : -1, z = 5.2 - k * 11.4, x = side * 3.35
      prop(x, 3.6, z, .17, 7.2, .17, [.42, .4, .37]); prop(x, 6.6, z, 1.7, .1, .1, [.3, .28, .26]); prop(x, 5.75, z, .5, .75, .42, [.4, .43, .45])
      for (let c = 0; c < 5; c++) { const o = (c - 2) * .38; wire(new V3(x + o, 6.7 - c % 2 * .5, z), new V3(-x + o, 6.6 - c % 3 * .4, z - 11.4), .5 + c * .16); if (c < 3) wire(new V3(x, 6 - c * .3, z), new V3(-side * 4.3, 5.4 + c * .9, z - 3 - c * 2.1), .35 + c * .2) }
    }
    for (const x of [-.42, 0, .42]) wire(new V3(x * UNIT, 4.65, -18), new V3(x * UNIT, 4.65, -92), 0, .022)   // rel kabel untuk kotak lagu
    this.propMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.mat(S.prop), props.length)
    const colour = new Color(), dir = new V3(), zed = new V3(0, 0, 1)
    props.forEach((p, i) => {
      if (p[0].isVector3) { const [a, b, t] = p; dir.subVectors(b, a); const len = dir.length(); m.compose(pos.addVectors(a, b).multiplyScalar(.5), q.setFromUnitVectors(zed, dir.normalize()), size.set(t, t, len * 1.02)); colour.setRGB(.09, .09, .1, THREE.LinearSRGBColorSpace) }
      else { m.compose(pos.set(p[0], p[1], p[2]), q.setFromAxisAngle(zed, p[7]), size.set(p[3], p[4], p[5])); colour.setRGB(...p[6], THREE.LinearSRGBColorSpace) }
      this.propMesh.setMatrixAt(i, m); this.propMesh.setColorAt(i, colour)
    })
    root.add(this.propMesh)
    // Jalan basah: pantulan digambar dari gang yang dibalik, di resolusi kecil.
    this.mirror = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true }); this.mirror.texture.colorSpace = THREE.NoColorSpace; this.mirror.texture.generateMipmaps = false
    const grain = this.tex(paint.noise(256), 256, 256); grain.wrapS = grain.wrapT = THREE.RepeatWrapping
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 130), this.mat(S.road, { noise: { value: grain }, mirror: { value: this.mirror.texture }, R: { value: new THREE.Vector2() } }))
    this.road.rotation.x = -Math.PI / 2; this.road.position.z = -45; this.road.layers.set(1); root.add(this.road)
    const far = new THREE.Mesh(new THREE.PlaneGeometry(150, 75), this.mat(S.sky, { map: { value: this.tex(paint.skyline()) } }, { depthWrite: false })); far.position.set(0, 34, -100); far.renderOrder = -1; root.add(far)
    // Cahaya papan yang mekar di udara basah.
    const quad = new THREE.InstancedBufferGeometry(); quad.index = new THREE.PlaneGeometry(1, 1).index; quad.attributes = { ...new THREE.PlaneGeometry(1, 1).attributes }
    quad.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(glows.flatMap(g => g.slice(0, 3))), 3))
    quad.setAttribute('tone', new THREE.InstancedBufferAttribute(new Float32Array(glows.flatMap(g => g[3].toArray())), 3))
    quad.setAttribute('box', new THREE.InstancedBufferAttribute(new Float32Array(glows.flatMap(g => g.slice(4))), 4)); quad.instanceCount = glows.length
    const haze = new THREE.Mesh(quad, this.mat(S.glow, {}, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); haze.renderOrder = 4; root.add(haze)
    root.traverse(o => { o.frustumCulled = false })
  }
  weather() {
    const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1), n = 620, d = new Float32Array(n * 4); g.index = p.index; g.attributes = { ...p.attributes }
    for (let i = 0; i < d.length; i++) d[i] = rnd()
    g.setAttribute('drop', new THREE.InstancedBufferAttribute(d, 4)); g.instanceCount = n
    this.rain = new THREE.Mesh(g, this.mat(S.rain, { uFall: { value: 0 }, uLean: { value: .08 }, uShine: { value: new V3() } }, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))
    this.rain.layers.set(1); this.rain.frustumCulled = false; this.rain.renderOrder = 6; this.scene.add(this.rain)
  }

  /* ---------- papan yang bisa bergerak dan terbelah ---------- */
  board(map, { w, h, d = .3, cell = [0, 0, 1, 1], color = HUE.emas, kind = 1, dir = 0 }) {
    this.cube ??= new THREE.BoxGeometry(1, 1, 1)
    const u = { map: { value: map }, uCell: { value: new THREE.Vector4(...cell) }, uCut: { value: new THREE.Vector4(1, 0, 0, 0) }, uColor: { value: color.clone() }, uSize: { value: new V3(w, h, d) }, uKind: { value: kind }, uOn: { value: 1 }, uHeat: { value: 0 }, uAim: { value: 1 }, uDir: { value: dir }, uGone: { value: 0 } }
    const mesh = new THREE.Mesh(this.cube, this.mat(S.box, u)); mesh.frustumCulled = false; mesh.u = mesh.material.uniforms; return mesh
  }
  // Papan asli diganti dua belahan yang berputar jatuh. angle: arah tebasan (derajat), off: jarak garis dari pusat.
  split(mesh, angle, { off = 0, push = 2.2, drop = 9, time = .95, carry = 0 } = {}) {
    const a = angle * Math.PI / 180, nx = -Math.sin(a), ny = Math.cos(a); mesh.updateWorldMatrix(true, false)
    for (const side of [1, -1]) {
      const half = this.spare.pop() ?? this.board(null, { w: 1, h: 1 }), u = half.u
      for (const k of ['map', 'uKind', 'uOn', 'uDir']) u[k].value = mesh.u[k].value
      for (const k of ['uCell', 'uColor', 'uSize']) u[k].value.copy(mesh.u[k].value)
      u.uAim.value = mesh.u.uAim.value * .35; u.uCut.value.set(nx, ny, off, side); u.uHeat.value = 1.3; u.uGone.value = 0
      mesh.matrixWorld.decompose(half.position, half.quaternion, half.scale); this.scene.add(half)
      const s = Math.max(mesh.u.uSize.value.x, mesh.u.uSize.value.y)
      this.pieces.push({ mesh: half, v: new V3(nx * side * push + Math.cos(a) * push * .55, ny * side * push + Math.sin(a) * push * .55, carry), w: new V3((rnd() - .5) * 3 / s, (rnd() - .5) * 3 / s, side * -2.6 / s), life: 0, time, drop })
    }
  }
  /* ---------- permainan ---------- */
  playthings() {
    this.pieces = []; this.spare = []; this.live = new Map(); this.cube ??= new THREE.BoxGeometry(1, 1, 1)
    this.words = this.tex(paint.boxAtlas()); this.pool = Array.from({ length: 14 }, () => { const b = this.board(this.words, { w: .66, h: .66, d: .34, kind: 0 }); b.visible = false; this.scene.add(b); return b })
    for (let i = 0; i < 12; i++) this.spare.push(this.board(this.words, { w: 1, h: 1 }))
    this.hangers = new THREE.InstancedMesh(this.cube, new THREE.MeshBasicMaterial({ color: 0x1d1f27 }), 14); this.hangers.frustumCulled = false; this.hangers.count = 0; this.scene.add(this.hangers)
    const add = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false }
    const fg = new THREE.PlaneGeometry(2, 2); this.frameInfo = new THREE.InstancedBufferAttribute(new Float32Array(56), 4); this.frameTone = new THREE.InstancedBufferAttribute(new Float32Array(42), 3); fg.setAttribute('info', this.frameInfo); fg.setAttribute('tone', this.frameTone)
    this.frames = new THREE.InstancedMesh(fg, this.mat(S.frame, {}, add), 14); this.frames.count = 0
    this.blade = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .75).translate(.55, 0, 0), new THREE.ShaderMaterial({ ...add, vertexShader: S.blade.vertex, fragmentShader: S.blade.fragment, uniforms: { uOn: { value: 0 }, uCharge: { value: 0 }, T: this.air.T } })); this.blade.scale.setScalar(.92)
    const n = 26, tg = new THREE.BufferGeometry(), idx = []; this.trailAt = new Float32Array(n * 6); const age = new Float32Array(n * 2), uv = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) { age[i * 2] = age[i * 2 + 1] = i / (n - 1); uv[i * 4 + 1] = 0; uv[i * 4 + 3] = 1; if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2) }
    tg.setAttribute('position', new THREE.BufferAttribute(this.trailAt, 3)); tg.setAttribute('age', new THREE.BufferAttribute(age, 1)); tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); tg.setIndex(idx)
    this.trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, vertexShader: S.trail.vertex, fragmentShader: S.trail.fragment, uniforms: { uHue: { value: HUE.datar.clone() } } })); this.path = []
    const m = 420; this.dust = { n: m, i: 0, v: new Float32Array(m * 3), life: new Float32Array(m) }; const sg = new THREE.BufferGeometry()
    for (const [k, s] of [['position', 3], ['born', 4], ['tone', 3]]) sg.setAttribute(k, new THREE.BufferAttribute(new Float32Array(m * s), s))
    this.dust.mesh = new THREE.Points(sg, new THREE.ShaderMaterial({ ...add, depthTest: true, vertexShader: S.spark.vertex, fragmentShader: S.spark.fragment, uniforms: { uPx: { value: 1 } } }))
    for (const [o, z] of [[this.frames, 7], [this.trail, 9], [this.blade, 10], [this.dust.mesh, 11]]) { o.layers.set(1); o.renderOrder = z; o.frustumCulled = false; this.scene.add(o) }
    this.blade.visible = this.trail.visible = false
    const c = this.signCanvas = paint.canvas(1024, 427); this.big = this.board(this.tex(c), { w: 5.7, h: 2.38, d: .3, color: HUE.emas }); this.big.visible = false; this.scene.add(this.big); this.bigLamp = { p: new V3(0, 3, -25), c: HUE.emas.clone().multiplyScalar(5), w: .12, on: 0 }; this.lamps.push(this.bigLamp)
  }
  bigText(name, tone) { if (this.bigNow === name) return; this.bigNow = name; paint.panel(this.signCanvas, { name, tone, center: true }); this.big.u.map.value.needsUpdate = true }
  // notes: kotak yang belum ditebas dan sedang mendekat. time: detik lagu yang terlihat.
  lane(notes, time) {
    const seen = new Set(), m = new THREE.Matrix4(); let hung = 0, framed = 0; this.big.visible = false; this.bigLamp.on = 0
    for (const note of notes) {
      const left = note.t - time
      if (note.big) {
        if (left > 3.1 || note.done) continue
        const k = Math.min(1, (3.1 - left) / .7), down = 1 - (1 - k) ** 3; this.big.visible = true; this.bigText(left > .62 ? 'HOLD' : 'CUT!', left > .62 ? 'biru' : 'kuning')
        this.big.position.set(0, 7 - down * 4.55, HIT_Z - 2.1); this.big.rotation.z = Math.sin(time * 2) * .015 * (1 - k); this.big.u.uOn.value = k < 1 ? (Math.sin(time * 90) > 0 ? 1 : .2) : 1; this.bigLamp.on = this.big.u.uOn.value * (left > .62 ? .35 : 1); continue
      }
      if (left > 2.45 || left < -.34) continue
      let b = this.live.get(note.id)
      if (!b) { b = this.pool.find(p => !p.visible); if (!b) continue; b.visible = true; this.live.set(note.id, b); const w = (note.id * 7) % 16; b.u.uCell.value.set(w % 4 / 4, .75 - (w >> 2) / 4, .25, .25); b.u.uColor.value.copy(hueOf(note.d)); b.u.uDir.value = note.d * Math.PI / 180 }
      seen.add(note.id)
      const z = note.wait ? HIT_Z - .25 : HIT_Z - left * SPEED, born = Math.min(1, (2.45 - left) / .3), p = plane(note.x, note.y, z)
      b.position.copy(p); b.rotation.set(Math.sin(time * 5 + note.id) * .05, 0, Math.sin(time * 3.1 + note.id * 2) * .035); b.scale.setScalar(born); b.u.uOn.value = left < 0 ? Math.max(.15, 1 + left * 3) : 1
      m.makeScale(.018, 4.65 - p.y - .3, .018); m.setPosition(p.x, (4.65 + p.y + .3) / 2, z); this.hangers.setMatrixAt(hung++, m)
      if (left < .85 && left > -.1 && !note.wait) { m.makeTranslation(p.x, p.y, HIT_Z); this.frames.setMatrixAt(framed, m); const grow = 1 + Math.max(0, left) * 1.0; this.frameInfo.setXYZW(framed, 2 * .5 / grow, Math.min(1, (.85 - left) * 3) * (left < 0 ? 1 + left * 10 : 1), 0, 0); const h = hueOf(note.d); this.frameTone.setXYZ(framed++, h.x, h.y, h.z) }
    }
    for (const [id, b] of this.live) if (!seen.has(id)) { b.visible = false; this.live.delete(id) }
    this.hangers.count = hung; this.hangers.instanceMatrix.needsUpdate = true; this.frames.count = framed; this.frames.instanceMatrix.needsUpdate = this.frameInfo.needsUpdate = this.frameTone.needsUpdate = true
  }
  chop(note, angle, good) {
    const b = note.big ? this.big : this.live.get(note.id); if (!b) return
    this.split(b, angle, note.big ? { push: 3.4, drop: 6, time: 1.9, off: .1 } : { push: good ? 2.5 : 1.2, off: (rnd() - .5) * .08, carry: 1.5 })
    this.sparks(b.position, b.u.uColor.value, note.big ? 200 : good ? 34 : 12, angle, note.big ? 3.4 : .32)
    this.shake = Math.max(this.shake, note.big ? 1 : good ? .22 : .1); if (note.big) { this.kick = 1; this.bolt(1.1); this.big.visible = false }
    else { b.visible = false; this.live.delete(note.id) }
  }
  clearLane() { this.lane([], 0); this.path = []; this.blade.visible = this.trail.visible = false }
  sparks(at, color, count, angle, spread) {
    const d = this.dust, g = d.mesh.geometry.attributes, a = angle * Math.PI / 180, cx = Math.cos(a), cy = Math.sin(a)
    for (let k = 0; k < count; k++) {
      const i = d.i = (d.i + 1) % d.n, along = (rnd() * 2 - 1) * spread, white = rnd() > .6
      g.position.setXYZ(i, at.x + cx * along, at.y + cy * along, at.z + .2); const s = 1.5 + rnd() * 5, t = a + (rnd() - .5) * 1.7
      d.v.set([Math.cos(t) * s, Math.sin(t) * s + 1.2, (rnd() - .2) * 3], i * 3); d.life[i] = 1; g.born.setXYZW(i, 1, .02 + rnd() * .055, .9 + rnd() * 1.6, 0); g.tone.setXYZ(i, white ? 1 : color.x, white ? .95 : color.y, white ? .85 : color.z)
    }
    g.tone.needsUpdate = true
  }
  // Pangkal bilah, arah, dan panjangnya di bidang tebas. Bilah memendek saat jari mengarah ke kamera, seperti aslinya.
  setBlade([x, y, dx, dy], on, charge, t) {
    const p = plane(x, y, HIT_Z + .28), m = this.blade.material.uniforms, len = Math.hypot(dx, dy); this.blade.visible = on > .02; this.blade.position.copy(p); this.blade.rotation.z = Math.atan2(dy, dx); this.blade.scale.set(len * .98, .8 + .2 * Math.min(1, len), 1); m.uOn.value = on; m.uCharge.value = charge
    // Jejak keluar dari ujung bilah.
    this.path.unshift({ x: p.x + dx * .82, y: p.y + dy * .82, t }); while (this.path.length > 2 && t - this.path.at(-1).t > 150) this.path.pop()
    const n = this.trailAt.length / 6, z = HIT_Z + .24, last = this.path.length - 1, a = this.trailAt; let far = 0
    for (let i = 1; i <= last; i++) far += Math.hypot(this.path[i].x - this.path[i - 1].x, this.path[i].y - this.path[i - 1].y)
    this.trail.visible = far > .35 && on > .1; if (!this.trail.visible) return
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1) * last, k = Math.min(last - 1, Math.floor(f)), q = f - k, A = this.path[k], B = this.path[k + 1], px = A.x + (B.x - A.x) * q, py = A.y + (B.y - A.y) * q
      const dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1, w = Math.min(.26, far * .13) * (1 - i / n) * Math.min(1, (i + 1) / 3)
      a.set([px - dy / l * w, py + dx / l * w, z, px + dy / l * w, py - dx / l * w, z], i * 6)
    }
    this.trail.geometry.attributes.position.needsUpdate = true; this.trail.material.uniforms.uHue.value.lerpVectors(ICE, HUE.emas, charge)
  }

  /* ---------- kamera dan listrik ---------- */
  go(name, time = 1) { this.pose = { name, from: { at: this.at.clone(), to: this.to.clone(), fov: this.fov }, k: 0, time }; if (time <= 0) this.pose.k = 1 }
  bolt(v = 1) { this.air.uBolt.value = Math.max(this.air.uBolt.value, v) }
  // Tangan pemain menggeser sudut pandang sedikit.
  lean(x, y) { this.sway.x = x; this.sway.y = y }
  unitPx() { const a = this.place(plane(0, 0)), b = this.place(plane(1, 0)); return b.x - a.x }
  power(front) { this.air.uFront.value = front }
  dark() { this.power(24) }
  place(v) { const p = v.clone().project(this.camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight } }
  resize() {
    const k = Math.min(devicePixelRatio, 1.25) * .92 * this.scale; this.r.setPixelRatio(1); this.r.setSize(Math.round(innerWidth * k), Math.round(innerHeight * k), false)
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix()
    this.road.material.uniforms.R.value.set(this.r.domElement.width, this.r.domElement.height); this.mirror.setSize(Math.round(innerWidth * k * .4), Math.round(innerHeight * k * .4)); this.dust.mesh.material.uniforms.uPx.value = innerHeight * k
  }
  lighter() { if (this.scale > .6) { this.scale -= .12; this.resize(); return true } return false }
  light() {
    const f = this.air.uFront.value, eye = this.camera.position, z = eye.z - 6
    for (const l of this.lamps) l.near = l.on <= .01 || l.street && l.p.z < f ? -1 : l.on * (l.c.x + l.c.y + l.c.z) / (6 + Math.abs(l.p.z - z) + (l.p.z > eye.z + 3 ? 60 : 0))
    const best = this.lamps.filter(l => l.near > 0).sort((a, b) => b.near - a.near).slice(0, 8)
    for (let i = 0; i < 8; i++) { const l = best[i], c = this.air.uC.value[i]; if (l) { this.air.uL.value[i].set(l.p.x, l.p.y, l.p.z, l.w); c.copy(l.c).multiplyScalar(l.on * 1.5 * Math.min(1, Math.max(0, (l.near - (best[8]?.near ?? 0)) * 30))) } else c.setScalar(0) }
  }

  // Program grafis disiapkan di latar belakang (tanpa memacetkan halaman) untuk kedua sasaran: pantulan dan layar.
  async warm() {
    const { r, scene, cam } = this
    try { for (const to of [this.mirror, null]) { r.setRenderTarget(to); const done = r.compileAsync(scene, cam); r.setRenderTarget(null); await done } } catch { /* Tanpa ini program tetap dibuat saat gambar pertama. */ }
  }
  draw(t, ms, s) {
    const dt = Math.min(.05, ms / 1000), calm = s.calm, a = this.air, T = t / 1000 % 1000; a.T.value = calm ? T * .15 : T; a.uBeat.value = s.beat; a.uHush.value = s.hush; a.uBolt.value *= Math.exp(-dt * 5.5)
    // Saat bermain kota diredupkan, supaya kotak dan lirik yang menonjol.
    a.uGain.value += ((s.play ? 1.55 : 3.6) - a.uGain.value) * (1 - Math.exp(-dt * 4))
    this.tone = (this.tone ?? 0) + ((this.mood ?? 0) - (this.tone ?? 0)) * (1 - Math.exp(-dt * 1.8)); a.uTint.value.set(.042 + this.tone * .085, .078 - this.tone * .034, .165 + this.tone * .035)
    // Kamera: jalur antar pose, tarikan napas kecil, dan sedikit ikut tangan.
    const P = this.pose, to = POSES[P.name]; if (P.k < 1) P.k = Math.min(1, P.k + dt / P.time); const e = ease(P.k)
    if (P.from) { this.at.lerpVectors(P.from.at, new V3(...to.at), e); this.to.lerpVectors(P.from.to, new V3(...to.to), e); this.fov = P.from.fov + (to.fov - P.from.fov) * e + Math.sin(P.k * Math.PI) * (calm ? 0 : 17) } else this.fov = to.fov
    if (!calm) { const c = Math.sin(P.k * Math.PI) * (P.from ? 1 : 0); this.at.y += c * -.25 * (P.name === 'menu' ? 1 : 0) }
    this.shake *= Math.exp(-dt * 9); this.kick *= Math.exp(-dt * 3.4); this.mx = (this.mx ?? 0) + (this.sway.x - (this.mx ?? 0)) * (1 - Math.exp(-dt * 4)); this.my = (this.my ?? 0) + (this.sway.y - (this.my ?? 0)) * (1 - Math.exp(-dt * 4))
    const cam = this.camera, j = calm ? 0 : this.shake * .05, free = calm ? 0 : 1, lean = P.name === 'main' ? .35 : 1
    cam.position.set(this.at.x + this.mx * .5 * free * lean + (rnd() - .5) * j, this.at.y + this.my * .22 * free * lean + Math.sin(T * .7) * .02 * free + (rnd() - .5) * j, this.at.z)
    cam.up.set(Math.sin(P.k * Math.PI) * (P.from && P.name !== 'masuk' && !calm ? .11 : 0), 1, 0); cam.lookAt(this.to.x + this.mx * .2 * free * lean, this.to.y, this.to.z); cam.fov = this.fov + this.kick * (calm ? 0 : 13) + s.beat * (P.name === 'main' && !calm ? .7 : 0); if (this.portrait = cam.aspect < 1) cam.fov = Math.min(92, cam.fov / cam.aspect ** .7); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); a.uEye.value.copy(cam.position)

    this.pieces = this.pieces.filter(p => {
      p.life += dt; p.v.y -= p.drop * dt; p.mesh.position.addScaledVector(p.v, dt); p.mesh.rotation.x += p.w.x * dt; p.mesh.rotation.y += p.w.y * dt; p.mesh.rotation.z += p.w.z * dt
      const k = p.life / p.time; p.mesh.u.uHeat.value = 1.3 * Math.exp(-p.life * 4.5); p.mesh.u.uOn.value = Math.max(0, 1 - k * 1.25) * (k > .25 && Math.sin(t * .11) > .2 ? .4 : 1); p.mesh.u.uGone.value = Math.max(0, (k - .55) / .45); if (k < 1) return true
      this.scene.remove(p.mesh); if (this.spare.length < 16) this.spare.push(p.mesh); else p.mesh.material.dispose(); return false
    })
    const d = this.dust, g = d.mesh.geometry.attributes; for (let i = 0; i < d.n; i++) { if (d.life[i] <= 0) continue; d.life[i] -= dt * g.born.getZ(i); d.v[i * 3 + 1] -= 9 * dt; const fr = 1 - dt * 1.6; for (let k = 0; k < 3; k++) { d.v[i * 3 + k] *= fr; g.position.array[i * 3 + k] += d.v[i * 3 + k] * dt } g.born.setX(i, Math.max(0, d.life[i])) } g.position.needsUpdate = g.born.needsUpdate = true

    // Hujan: melambat saat tangan diam menjelang drop.
    this.fall += dt * 9.5 * s.hush * (calm ? .5 : 1); this.rain.material.uniforms.uFall.value = this.fall % 1100
    const lit = Math.min(1, Math.max(0, (24 - a.uFront.value) / 60)); this.rain.material.uniforms.uShine.value.set(.10 + lit * .16, .15 + lit * .19, .23 + lit * .22).addScalar(a.uBolt.value * .3)
    this.light()

    const r = this.r; r.info.reset()
    // Pantulan cukup diperbarui di setiap gambar kedua.
    if (this.half ^= 1) { this.scene.scale.y = -1; this.scene.updateMatrixWorld(true); cam.layers.disable(1); r.setRenderTarget(this.mirror); r.render(this.scene, cam); cam.layers.enable(1); this.scene.scale.y = 1; this.scene.updateMatrixWorld(true) }
    r.setRenderTarget(null); r.render(this.scene, cam)
    this.calls = r.info.render.calls; this.tris = r.info.render.triangles
  }
}
