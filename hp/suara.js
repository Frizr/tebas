// Suara versi HP. Semua bunyi dihitung sekali di awal menjadi potongan pendek yang bersih.
// Aturannya: lagunya yang utama. Bunyi tebas tidak bernada, pendek, lebih pelan dari lagu, dan jatuh tepat di ketukan,
// jadi terdengar seperti bagian dari perkusinya. Lagunya tidak pernah dikecilkan saat kena; hanya tertutup sesaat saat meleset.
import { Sound } from '/src/audio.js'
import { SONGS } from './tempat.js'

// Nada dasar lagu (dari petanya), hanya dipakai bunyi menu.
export const pitch = (key, i) => key.root + key.steps[(i % 5 + 5) % 5] + 12 * Math.floor(i / 5)
const REST = .8 // keras lagu: sisanya ruang untuk tebasan, supaya pembatas puncak tidak ikut menekan lagunya
const TAU = Math.PI * 2, smooth = x => x * x * (3 - 2 * x), SLICES = 10

export class Sfx extends Sound {
  constructor() { super(SONGS); this.hint = 'interactive'; this.key = { root: 60, steps: [0, 2, 4, 7, 9] }; this.loud = 1; this.turn = 0; this.lastBeat = null; this.lastLost = -9 }
  wake() {
    const first = !this.ctx, done = super.wake(); if (!first) return done
    const c = this.ctx; this.fx.disconnect(); this.gain.disconnect(); this.shape(c)
    this.dip = new GainNode(c, { gain: REST }); this.out = new DynamicsCompressorNode(c, { threshold: -3, knee: 2, ratio: 20, attack: .001, release: .09 }); this.trim = new GainNode(c, { gain: .9 })
    this.gain.connect(this.dip).connect(this.out); this.fx.connect(this.out); this.out.connect(this.trim).connect(c.destination); this.fx.gain.value = this.share
    this.room = new ConvolverNode(c, { buffer: this.tail }); const wet = new GainNode(c, { gain: .5 }); this.room.connect(wet).connect(this.fx)
    return done
  }
  // Keras tebasan mengikuti keras lagu, jadi perbandingannya selalu sama.
  get share() { return this.loud * (.16 + .62 * this.volume ** 2) }
  setLoud(v) { this.loud = v; this.fx?.gain.setTargetAtTime(this.share, this.ctx.currentTime, .03) }
  setVolume(v) { super.setVolume(v); this.tube?.setVolume(v); if (this.trim) this.fx.gain.setTargetAtTime(this.share, this.ctx.currentTime, .03) }
  tune(map) { if (map?.steps) this.key = { root: map.root, steps: map.steps }; this.map = map }
  // Di bagian lagu yang pelan tebasannya ikut pelan, supaya tidak menutupi vokal atau pianonya.
  near(t) { const { beats, loud } = this.map ?? {}; if (t === null || !loud?.length) return 1; let i = beats.findIndex(b => b > t + .03); i = i < 0 ? loud.length - 1 : Math.max(0, i - 1); const l = ((loud[i - 1] ?? loud[i]) + loud[i] * 2 + (loud[i + 1] ?? loud[i])) / 4; return Math.min(1, Math.max(.55, .25 + .85 * l)) }
  play(from) { this.reset(); const tube = this.track?.tube; super.play(from); if (tube) { const now = performance.now(); this.tube.setVolume(this.volume); this.tube.play(from, now + (from - super.songAt(now)) * 1000) } }
  // quiet: layar teman. Menunya tanpa musik, karena musiknya sudah ada di laptop tuan rumah.
  under() { this.reset(); if (!this.quiet) super.under() }
  drop(after) { if (!this.quiet) super.drop(after) }
  // Di layar teman, lagu milik tuan rumah bisu: jamnya tetap jalan, musiknya terdengar dari laptop tuan rumah.
  // tube: pemutar YouTube (hanya versi online). Lagu yang berkasnya dipunyai pemain sendiri tetap memakai berkas itu.
  far(s) { return !!this.tube && !!s?.yt && !this.own[s.file] }
  pick(i) { const s = this.available[i]; if (this.far(s)) return; if (!s.sunyi) return super.pick(i); this.song = i; this.audio.pause() }
  async ready(file) {
    const s = this.available.find(a => a.file === file), still = () => this.track = { file, buffer: new AudioBuffer({ length: 8000 * 900, sampleRate: 8000 }) }; this.tube?.close()
    if (this.far(s)) { await this.tube.load(s); still().tube = true; return this.track }
    return s?.sunyi ? still() : super.ready(file)
  }
  get tubing() { return !!this.tube?.on && !!this.source }
  songAt(now) { if (!this.tubing) return super.songAt(now); const t = this.tube.at(now); this.zero = this.heard(now) - t; return t }
  endPlay() { super.endPlay(); this.tube?.stop() }
  // Video tidak bisa didengar oleh penganalisis suara, jadi denyut lampunya dihitung dari peta ketukan.
  beat() {
    if (!this.tubing) return super.beat()
    const t = this.tube.at(performance.now()), { beats = [], loud = [] } = this.map ?? {}; let i = beats.findIndex(b => b > t); i = (i < 0 ? beats.length : i) - 1; const gone = i < 0 ? 9 : t - beats[i]
    this.level = Math.exp(-gone * 7) * (.35 + .65 * (loud[i] ?? .6)); for (let k = 0; k < this.bins.length; k++) this.bins[k] = k < 90 ? 235 * this.level * (1 - k / 90) : 0; return this.level
  }
  reset() { if (!this.dip) return; const t = this.ctx.currentTime; this.dip.gain.cancelScheduledValues(t); this.dip.gain.setTargetAtTime(REST, t, .01); this.lastBeat = null }
  // Jeda dari kartu suara ke telinga, dalam detik.
  get late() { return this.ctx ? this.ctx.outputLatency || this.ctx.baseLatency || 0 : 0 }

  shape(c) {
    const R = c.sampleRate, make = (long, f, ch = 1) => { const b = c.createBuffer(ch, Math.ceil(R * long), R), n = b.length; for (let k = 0; k < ch; k++) { const d = b.getChannelData(k); f(d, n, k); for (let i = 0; i < 48; i++) { d[i] *= i / 48; d[n - 1 - i] *= i / 48 } } return b }
    const even = (b, top) => { const all = Array.from({ length: b.numberOfChannels }, (_, k) => b.getChannelData(k)); let m = 0; for (const d of all) for (const v of d) m = Math.max(m, Math.abs(v)); for (const d of all) for (let i = 0; i < d.length; i++) d[i] *= top / m; return b }
    const soft = (d, n, cut) => { let a = 0, b = 0, e = 0; const k = 1 - Math.exp(-TAU * cut / R); for (let i = 0; i < n; i++) { a += (Math.random() * 2 - 1 - a) * k; b += (a - b) * k; e += (b - e) * k; d[i] = e } let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) d[i] /= m }
    // Sayatan: belasan nada logam yang tidak selaras (jadi tidak terdengar sebagai nada), semuanya meluncur turun dan mati dalam seperdelapan detik,
    // ditambah hentakan rendah yang sangat pendek. Kiri dan kanan sedikit berbeda supaya lebar. Sepuluh ragam, tidak pernah sama dua kali berturut-turut.
    let s = 77; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647
    this.slices = Array.from({ length: SLICES }, () => {
      const parts = Array.from({ length: 15 }, (_, i) => ({ f: 1350 * (1 + i * .29 + rnd() * .2), a: (i < 2 ? .55 : 1) / (1 + i * .19), k: 24 + i * 4.5 + rnd() * 14, p: rnd() * TAU, q: rnd() * TAU, late: i % 3 * .0016 })), fall = .55 + rnd() * .3, deep = 165 + rnd() * 30
      return even(make(.24, (d, n, side) => { const ph = parts.map(x => side ? x.q : x.p); let low = 0; for (let i = 0; i < n; i++) { const t = i / R, slide = 1 + fall * Math.exp(-t * 75); let v = 0; for (let j = 0; j < parts.length; j++) { const x = parts[j], u = t - x.late; ph[j] += TAU * x.f * slide / R; if (u > 0) v += x.a * Math.sin(ph[j]) * Math.exp(-u * x.k) } low += TAU * (58 + deep * Math.exp(-t * 60)) / R; d[i] = v * .15 + Math.sin(low) * Math.exp(-t * 30) * .55 } }, 2), .9)
    })
    // Angin yang mengantar sayatan: naik sebelum ketukan, habis tepat di ketukan.
    this.pull = make(.11, (d, n) => { soft(d, n, 1500); for (let i = 0; i < n; i++) d[i] *= (i / n) ** 2.4 * .8 })
    this.wind = make(.24, (d, n) => { soft(d, n, 520); for (let i = 0; i < n; i++) { const x = i / n; d[i] *= (x < .35 ? smooth(x / .35) : smooth((1 - x) / .65)) * .8 } })
    const drop = (long, from, to, fall, fade) => make(long, (d, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / R; p += TAU * (to + (from - to) * Math.exp(-t * fall)) / R; d[i] = Math.tanh(Math.sin(p) * 1.4 * Math.exp(-t * fade)) * .85 } })
    this.kick = drop(.2, 190, 54, 38, 17); this.sub = drop(1.1, 140, 36, 11, 3.4); this.dull = drop(.24, 120, 66, 20, 15)
    this.tail = make(.9, (d, n) => { soft(d, n, 3600); for (let i = 0; i < n; i++) d[i] *= Math.exp(-i / R * 6.5) }, 2)
    this.drip = make(.2, (d, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / R; p += TAU * (240 + 900 * t / .2) / R; d[i] = Math.sin(p) * Math.exp(-t * 20) * .5 } })
    // Hanya untuk menu: petikan kaca (nada A4) dan logam.
    this.pluck = make(1.1, (d, n) => { for (let i = 0; i < n; i++) { const t = i / R, w = TAU * 440 * t; d[i] = (Math.sin(w + 1.7 * Math.exp(-t * 16) * Math.sin(w * 2)) * Math.exp(-t * 5) + .32 * Math.sin(w * 2.002) * Math.exp(-t * 8) + .12 * Math.sin(w * 3.01) * Math.exp(-t * 14)) * .5 } })
    this.steel = make(.34, (d, n) => { const parts = [[1318, 1, 15], [1975, .7, 19], [2637, .55, 25], [3951, .3, 34], [5274, .14, 46]]; for (let i = 0; i < n; i++) { const t = i / R; d[i] = parts.reduce((s, [f, a, k]) => s + a * Math.sin(TAU * f * t * (1 + .012 * Math.exp(-t * 60))) * Math.exp(-t * k), 0) * .26 } })
  }
  // when = detik mutlak di jam suara; at = sekian detik dari sekarang.
  put(buffer, gain, { note = null, rate = 1, at = 0, when = null, pan = 0, room = 0 } = {}) {
    const c = this.ctx; if (!buffer || c?.state !== 'running' || !this.loud) return
    const s = new AudioBufferSourceNode(c, { buffer, playbackRate: note === null ? rate : 2 ** ((note - 69) / 12) }), g = new GainNode(c, { gain }), p = new StereoPannerNode(c, { pan: Math.max(-.6, Math.min(.6, pan)) })
    s.connect(g).connect(p).connect(this.fx); if (room) g.connect(new GainNode(c, { gain: room })).connect(this.room); s.start(when ?? c.currentTime + at)
  }
  slice() { this.turn = (this.turn + 1 + Math.floor(Math.random() * (SLICES - 1))) % SLICES; return this.slices[this.turn] }
  // Satu ketukan, satu bunyi, sekalipun baloknya tiga sederet. t = detik lagu baloknya: bunyinya dijadwalkan tepat di situ,
  // baik dipanggil sebelum pedangnya sampai (ayunannya sudah pasti kena) maupun saat tebasannya sedikit lebih awal.
  cut({ t = null, grade = 'perfect', big = false, pan = 0 } = {}) {
    const c = this.ctx; if (!c) return
    if (grade === 'wrong') { this.put(this.dull, .8, { pan }); this.put(this.slice(), .12, { rate: .55, pan }); this.cover(.6, .1); return }
    if (t !== null && t === this.lastBeat) return
    this.lastBeat = t; const now = c.currentTime, beat = t === null ? now : this.zero + t, when = beat > now && beat - now < .2 ? beat : now, k = ({ great: .8, good: .6 }[grade] ?? 1) * (big ? 1 : this.near(t))
    if (when - now > .108) this.put(this.pull, .2 * k, { when: when - .108, pan: -pan })
    this.put(this.slice(), .44 * k, { when, rate: .96 + Math.random() * .08, pan: pan * .7, room: big ? .8 : .16 })
    if (big) { this.put(this.sub, 1.15, { when, room: .2 }); this.put(this.slice(), .5, { when: when + .012, rate: .7, pan: -.5, room: .9 }); this.put(this.slice(), .5, { when: when + .012, rate: 1.2, pan: .5, room: .9 }) }
  }
  // Meleset: lagunya tertutup sesaat, seperti gitar yang putus di game band.
  cover(amount = 1, long = .2) { if (this.tubing) return this.tube.duck(long); const f = this.muffle?.frequency; if (!f || !this.source) return; const t = this.ctx.currentTime; f.cancelScheduledValues(t); f.setTargetAtTime(19000 - 18500 * amount, t, .008); f.setTargetAtTime(19000, t + long, .07) }
  lost() { const t = this.ctx?.currentTime ?? 0; if (t - this.lastLost < .06) return; this.lastLost = t; this.cover(1, .22); this.put(this.dull, .75) }
  // Tenaga habis: pitanya berhenti berputar.
  tapeStop(long = 1.3) { const s = this.source, c = this.ctx; if (!s) return; if (this.tubing) this.tube.out(long); const t = c.currentTime, g = this.dip.gain; s.playbackRate.setValueAtTime(1, t); s.playbackRate.linearRampToValueAtTime(.04, t + long); g.cancelScheduledValues(t); g.setValueAtTime(REST, t); g.setValueAtTime(REST, t + long * .7); g.linearRampToValueAtTime(0, t + long); this.put(this.sub, .9, { at: long * .82, rate: .8, room: .5 }) }
  swish(power, pan) { this.put(this.wind, .05 + .07 * power, { pan }) }
  splash(hard, pan) { this.put(this.drip, .07 * hard, { pan, room: .3 }) }
  lift() { this.put(this.slice(), .3, { rate: 1.5, room: .9 }) } // pengali naik
  // Menu.
  tick() { this.put(this.pluck, .16, { note: this.key.root + 12 }) }
  slash() { this.put(this.wind, .3); this.put(this.steel, .4, { room: .4 }) }
  chop() { this.put(this.kick, .7); [0, 2, 3].forEach((k, i) => this.put(this.pluck, .3, { note: pitch(this.key, k + 5), at: i * .03, room: .3 })) }
  strike() { this.put(this.kick, .4); this.put(this.pluck, .3, { note: this.key.root + 7, room: .2 }) }
  ring() { [0, 3, 5].forEach((k, i) => this.put(this.pluck, .34, { note: pitch(this.key, k), at: i * .07, room: .4 })) }
  surge() { this.put(this.sub, 1, { room: .3 }) }
  boom() { this.put(this.sub, .9, { room: .3 }) }
  gateCut() { this.put(this.steel, .8, { room: .7 }); this.put(this.kick, .9); [0, 3, 5, 7].forEach((k, i) => this.put(this.pluck, .3, { note: pitch(this.key, k), at: .04 + i * .04, room: .6 })) }
  no() { this.put(this.dull, .8) }
  burst() {}
}
