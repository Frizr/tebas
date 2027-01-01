// Kata-kata di dalam dunia, mengikuti lagu. Empat cara tampil yang bergantian:
//   ketik  = terketik huruf demi huruf, ujungnya sebilah cahaya; baris lama naik dan mengabur
//   tumpuk = tiap kata selebar papan, disusun seperti poster, masuk dari kiri dan kanan bergantian
//   hantam = satu kata memenuhi panggung, jatuh dari dekat kamera, lalu terbelah oleh kata berikutnya
//   lewat  = kata datang dari cakrawala di atas jalur, tiba tepat di waktunya, lalu melintas di atas kepala
// Tebasan pemain ikut membelah baris yang sedang tampil.
import * as THREE from 'three'

const HIGH = 200, PAD = 46, out = x => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3
const FONT = `900 ${HIGH}px Archivo`

// Tanpa berkas lirik: kata-kata buatan sendiri untuk tiap tempat (tempat.js), satu kata per ketukan. Ini bukan lirik lagunya.
// Bagian tenang: satu baris tiap tiga birama. Bagian ramai: tiap dua birama. Sebelum drop: hitungan mundur tepat di ketukan.
const PLAIN = { calm: ['stay sharp', 'left then right'], hot: ['again again', 'cut the sky'], drop: ['split'] }
export function chant(map, { calm: CALM, hot: HOT, drop: DROP } = PLAIN) {
  const beat = 60 / map.bpm, B = map.beats?.length ? map.beats : Array.from({ length: Math.floor(map.end / beat) }, (_, i) => i * beat), on = i => B[Math.max(0, Math.min(B.length - 1, i))], lines = [], bar = map.first ?? 0
  const line = (i, text, style, rest = 3) => { const w = text.split(' '); lines.push({ t: on(i), end: on(i + w.length + rest), words: w.map((text, k) => ({ t: on(i + k), text })), ...(style && { style }) }) }
  const drops = map.drops.map(d => B.reduce((m, t, i) => Math.abs(t - d) < Math.abs(B[m] - d) ? i : m, 0)); let c = 0, h = 0, i = bar; while (on(i) < map.notes[0].t + 3 * beat) i += 4
  while (on(i) < map.end - 6 * beat && i < B.length - 8) { const after = drops.filter(d => d <= i).at(-1), soon = drops.find(d => d > i); if (soon !== undefined && soon - i < 9 || after !== undefined && i - after < 4) { i += 4; continue } const hot = after !== undefined && Math.floor((on(i) - on(after)) / 8) % 2 === 0; line(i, hot ? HOT[h++ % HOT.length] : CALM[c++ % CALM.length]); i += hot ? 8 : 12 }
  drops.forEach((d, k) => { if (d >= 4) line(d - 3, 'three two one', 'hantam', 0); lines.push({ t: map.drops[k], end: map.drops[k] + 3.5 * beat, style: 'hantam', words: [{ t: map.drops[k], text: DROP[k % DROP.length] }] }) })
  return lines.sort((a, b) => a.t - b.t).map((l, i, all) => ({ ...l, end: Math.min(l.end, all[i + 1]?.t ?? Infinity) })).filter(l => l.end - l.t > .1)
}
// Berapa bagian kata yang sudah terketik pada detik t. edges = batas kanan tiap huruf (0..1).
export function typed(word, t, edges) { const k = (t - word.t) / word.long; return k <= 0 ? 0 : k >= 1 ? 1 : edges[Math.min(edges.length - 1, Math.floor(k * edges.length))] }
export function timing(words, end) { return words.map((w, i) => ({ ...w, long: Math.max(.06, Math.min(.05 + w.text.length * .042, ((words[i + 1]?.t ?? end) - w.t) * .8)) })) }

export class Words {
  constructor(scene) {
    this.page = new THREE.Group(); this.page.position.set(0, 0, -6.2); scene.add(this.page); this.rows = []; this.lines = []; this.next = 0; this.x = 0; this.turn = 0; this.on = 0
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.045, -.62, 0, .045, -.5, 0, .02, .74, 0, -.045, -.62, 0, .02, .74, 0, -.03, .5, 0], 3))
    this.caret = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4.6, 5), fog: false, transparent: true })); this.caret.visible = false; this.caret.renderOrder = 4; this.page.add(this.caret)
    this.quad = new THREE.PlaneGeometry(1, 1); this.pen = document.createElement('canvas').getContext('2d')
    this.shader = { transparent: true, depthWrite: false, fog: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D map;uniform vec3 ink;uniform float seen,soft,fade,fresh,gap,ang;uniform vec2 size,off;
      void main(){vec2 p=(u-.5)*size+off,al=vec2(cos(ang),sin(ang)),up=vec2(-al.y,al.x);float s=dot(p,up),part=sign(s);vec2 q=u+(-up*part*gap+al*part*gap*1.5)/size;
      if(abs(s)<gap||q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.x>seen)discard;
      vec4 m=texture2D(map,q,soft);float near=clamp(1.-(seen-q.x)*size.x/.8,0.,1.)*fresh,edge=exp(-abs(abs(s)-gap)*9.)*min(1.,gap*8.);
      float body=m.r,a=max(body,m.b*.8);vec3 c=ink*(1.+near*near*2.4)+vec3(1.6,2.,.6)*edge;gl_FragColor=vec4(mix(vec3(.003,.008,.05),c,body/max(a,.001)),a*fade);}` }
    // Satu kata kosong yang tidak pernah dibuang. Tanpa ini, bahan tulisannya dibuang setiap kali layar sedang tanpa kata,
    // lalu disusun ulang oleh kartu grafis di kata berikutnya, dan gambarnya membeku di tengah lagu.
    const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true
    this.keep = new THREE.Mesh(this.quad, this.ink(none, new THREE.Vector2(1, 1), new THREE.Vector3(), new THREE.Vector2())); this.keep.material.uniforms.fade.value = 0; this.keep.visible = false; this.page.add(this.keep)
  }
  ink(map, size, color, off) { return new THREE.ShaderMaterial({ ...this.shader, uniforms: { map: { value: map }, ink: { value: color }, seen: { value: 0 }, soft: { value: 0 }, fade: { value: 1 }, fresh: { value: 0 }, gap: { value: 0 }, ang: { value: 0 }, size: { value: size }, off: { value: off } } }) }
  dress(inks) { this.inks = inks.map((hex, i) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b].map(v => (v * (i ? 1.45 : 1.1) + .03)) }) }
  load(lines) { this.clear(); this.lines = lines.map((l, i) => ({ ...l, words: timing(l.words, l.end), style: l.style ?? (l.words.length > 6 ? 'ketik' : l.words.length < 3 ? ['hantam', 'tumpuk'][i % 2] : ['tumpuk', 'ketik', 'lewat', 'hantam'][i % 4]) })) }
  clear() { for (const r of this.rows) this.free(r); this.rows = []; this.next = 0; this.on = 0; this.caret.visible = false; this.at = -9 }
  free(r) { this.page.remove(r.group); for (const w of r.words) { w.mesh?.material.uniforms.map.value.dispose(); w.mesh?.material.dispose() } }
  // Lebar dihitung dulu; gambarnya dibuat satu kata per bingkai supaya tidak tersendat.
  build(line, i, hot) {
    const g = this.pen; g.font = FONT; g.fontStretch = 'extra-condensed'; const [white, main, alt, key] = this.inks, pick = [white, hot ? alt : main, key, alt], n = line.words.length, style = line.style
    let x = 0; const words = line.words.map((w, k) => { const text = w.text.toUpperCase(), wide = g.measureText(text).width, edges = [...text].map((_, j) => (PAD + g.measureText(text.slice(0, j + 1)).width + 4) / (wide + PAD * 2)), loud = k === n - 1 || text.length > 6; const o = { ...w, text, wide, edges, x, y: 0, s: 1, k, next: line.words[k + 1]?.t ?? line.end, ink: loud ? pick[hot ? 2 - i % 2 : 2] : (k + i) % 3 === 1 ? pick[1] : hot && (k + i) % 3 === 2 ? pick[3] : white }; x += wide / HIGH + .2; return o })
    const full = x - .2, group = new THREE.Group(); let scale = style === 'ketik' ? Math.min(n <= 2 ? 1.6 : 1.15, 7.6 / full) : 1; group.visible = false; this.page.add(group)
    if (style === 'ketik') for (const w of words) w.x += w.wide / HIGH / 2 - full / 2
    else if (style === 'tumpuk') { for (const w of words) w.s = Math.max(.55, Math.min(2, 4.2 / (w.wide / HIGH))); const high = words.reduce((a, w) => a + w.s * .84, 0), fit = Math.min(1, 2.35 / high); let y = high * fit - .42; for (const w of words) { w.s *= fit; y -= w.s * .42; w.y = y; y -= w.s * .42; w.x = (w.k % 2 ? 1 : -1) * Math.max(0, 2.1 * fit - w.wide / HIGH * w.s / 2) * .9 } }
    else for (const w of words) { w.s = Math.min(style === 'hantam' ? 2.1 : 1.35, (style === 'hantam' ? 5.6 : 3.4) / (w.wide / HIGH)); w.y = style === 'hantam' ? .42 : .3; w.x = style === 'hantam' ? 0 : (w.k % 2 ? 1.5 : -1.5) }
    return { line, words, group, scale, full, i, style, rank: 0, y: 0, fade: 0, soft: 0, gap: 0, ang: 0 }
  }
  draw(r) {
    const w = r.words.find(w => !w.mesh); if (!w) return
    const c = document.createElement('canvas'), W = c.width = Math.ceil(w.wide + PAD * 2), H = c.height = Math.ceil(HIGH * .95 + PAD), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.font = FONT; g.fontStretch = 'extra-condensed'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter'
    const y = H - PAD * .5 - HIGH * .12; g.strokeStyle = '#00f'; g.lineWidth = 26; g.strokeText(w.text, PAD, y); g.fillStyle = '#f00'; g.fillText(w.text, PAD, y)
    const map = new THREE.CanvasTexture(c); map.anisotropy = 4; const size = new THREE.Vector2(W / HIGH, H / HIGH), at = w.x
    w.mesh = new THREE.Mesh(this.quad, this.ink(map, size, new THREE.Vector3(...w.ink), new THREE.Vector2(at / w.s, r.style === 'hantam' ? 0 : w.y / w.s))); w.mesh.scale.set(size.x * w.s, size.y * w.s, 1); w.mesh.position.set(at, w.y, 0); w.mesh.renderOrder = 3; w.at = at; w.size = size; r.group.add(w.mesh)
  }
  cut(angle, power = 1) { const r = this.rows.find(r => r.live && r.rank === 0); if (r) { r.ang = angle; r.gap = .13 * power } }
  update(t, dt, { beat = 0, hot = false, calm = false } = {}) {
    if (t < (this.at ?? -9) - .5) { const l = this.lines; this.clear(); this.lines = l; while (this.next < l.length && l[this.next].end < t) this.next++ } this.at = t // lagunya mundur sesudah jeda
    while (this.next < this.lines.length && this.lines[this.next].t - 1.2 < t) { const l = this.lines[this.next]; if (l.end > t) this.rows.push(this.build(l, this.next, hot)); this.next++ }
    const fresh = this.rows.find(r => r.words.some(w => !w.mesh)); if (fresh) this.draw(fresh)
    for (const r of this.rows) if (!r.live && t >= r.line.t && r.words.every(w => w.mesh)) { r.live = true; r.group.visible = true; r.fade = 1; r.y = 0; for (const o of this.rows) if (o !== r && o.live) o.rank++ }
    const ease = 1 - Math.exp(-dt * (calm ? 60 : 9)), now = this.rows.find(r => r.live && r.rank === 0); let tip = null; this.on = 0
    for (const r of [...this.rows]) {
      if (!r.live) continue
      const over = t > r.line.end + .35, k = Math.min(3, (r.style === 'ketik' ? r.rank : r.rank * 3) + (over ? 3 : 0)), high = now ? now.style === 'tumpuk' ? 2.9 : .62 * now.scale + .5 : 1.1
      r.fade += ([1, .34, .13, 0][k] - r.fade) * ease; r.soft += ([0, 1.7, 3, 3.6][k] - r.soft) * ease; r.y += ((k ? high + (k - 1) * .72 : 0) - r.y) * ease; r.gap *= Math.exp(-dt * 6); if (r.gap < .004) r.gap = 0
      if (k === 3 && r.fade < .02) { this.free(r); this.rows.splice(this.rows.indexOf(r), 1); continue }
      const s = r.scale * (k ? .62 : 1) * (1 + (calm || k ? 0 : beat * .045)); r.size = (r.size ?? s) + (s - (r.size ?? s)) * (k ? ease : 1); r.group.scale.setScalar(r.size); r.group.position.set(0, 2.05 + r.scale * .36 + r.y, k ? -.5 * k : 0)
      for (const w of r.words) {
        const u = w.mesh.material.uniforms, typing = r.style === 'ketik', age = t - w.t, seen = calm || !typing ? +(age >= (r.style === 'lewat' && !calm ? -.85 : 0)) * 1.001 : typed(w, t, w.edges), m = w.mesh; let pop = calm || age < 0 || age > .22 ? 0 : (1 - age / .22) ** 3, x = w.at, y = w.y, z = 0, size = 1 + pop * .2, tilt = 0, soft = r.soft, fade = r.fade, gap = calm ? 0 : r.gap, ang = r.ang
        if (typing) y += pop * .16
        else if (calm) { if (r.style !== 'tumpuk' && t >= w.next && w.k < r.words.length - 1) fade = 0 }
        else if (r.style === 'tumpuk') { const e = out(age / .17), side = w.k % 2 ? 1 : -1; x += side * 6 * (1 - e); tilt = side * .16 * (1 - e) + side * .012; size = 1 + (1 - e) * .25 + Math.max(0, 1 - age * 7) * .05 + (w.k === r.words.length - 1 ? beat * .05 : 0) }
        else if (r.style === 'hantam') {
          const e = out(age / .12), gone = w.k < r.words.length - 1 || over ? t - w.next : -1; size = 1 + 1.9 * (1 - e) ** 1.5 + Math.max(0, age) * .05 + beat * .03; z = (1 - e) * 1.6; soft += (1 - e) * 3; tilt = (w.k % 2 ? .05 : -.05) * (1 + (1 - e) * 3); if (age >= 0 && !w.hit) { w.hit = true; this.slam = true }
          if (gone > 0) { gap += gone * 2.6; ang = (w.k % 2 ? -.35 : .3) + w.k * .2; fade *= Math.max(0, 1 - gone / .2) } }
        else { const past = Math.max(0, t - Math.min(w.next - .1, w.t + .9)); z = age < 0 ? Math.max(-9.6, age * 11.3) : age * .7 + past * past * 26; y += z < 0 ? -z * .03 : past * past * 5; fade *= (age < 0 ? out((age + .85) / .4) * .85 : 1) * Math.max(0, 1 - past / .3); size = 1 + Math.max(0, 1 - Math.abs(age) * 8) * .1 }
        u.seen.value = seen ? Math.max(seen, .001) : -1; u.soft.value = soft; u.fade.value = fade; u.gap.value = gap; u.ang.value = ang; u.fresh.value = k ? 0 : typing ? Math.exp(-Math.max(0, age - w.long) * 5) : 0; u.ink.value.set(...w.ink).multiplyScalar(typing || calm ? 1 : 1 + 1.3 * Math.exp(-Math.max(0, age) * 9) * (age >= 0))
        m.position.set(x, y, z); m.rotation.z = tilt; m.scale.set(w.size.x * w.s * size, w.size.y * w.s * size, 1); m.visible = fade > .01 && seen > 0
        if (seen > 0 && m.visible) { this.on++; if (r === now && typing) tip = { x: w.at + (seen >= 1 ? w.wide / HIGH / 2 + .05 : (seen - .5) * w.size.x), y: 0 } }
      }
    }
    // Panel bergeser supaya ujung ketikan selalu dekat tengah, dan miringnya berganti tiap baris.
    const shown = now && tip && t < now.line.end + .35; this.caret.visible = !!shown; if (shown) { const s = now.size; this.caret.position.set((tip.x + .1) * s, now.group.position.y + .02, .05); this.caret.scale.setScalar(s * .62); this.caret.material.opacity = calm ? .8 : .55 + .45 * beat; this.x += (-tip.x * s * .14 - this.x) * (1 - Math.exp(-dt * 5)) }
    if (!shown) this.x *= Math.exp(-dt * 5); this.turn += ((now && !calm ? (now.i % 2 ? 1 : -1) * ({ ketik: .24, tumpuk: .30, hantam: .05, lewat: 0 })[now.style] : 0) - this.turn) * (1 - Math.exp(-dt * 2.2)); this.page.rotation.set(0, this.turn, this.turn * .16); this.page.position.x = calm ? 0 : this.x
    this.busy = this.on ? 1 : 0
  }
}
