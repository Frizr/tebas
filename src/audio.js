// Lagu dan suara. Semua efek disintesis; tidak ada sampel.
export const SONGS = [
  { file: 'in-love.mp3', name: 'In Love With Myself', from: 'Cyberpunk: Edgerunners 2', drop: 44.03 },
  { file: 'watson.mp3', name: 'Watson', from: 'Petite Meller ft. Oslo Green', drop: 156.35 }
]

export class Sound {
  constructor(songs = SONGS) {
    this.volume = .6; this.song = 0; this.available = []; this.level = 0; this.fast = 0; this.slow = 0
    this.own = {}; this.audio = new Audio(); this.audio.loop = true; this.audio.preload = 'auto'
    this.list = fetch('/lagu/daftar.json').then(r => r.json()).then(list => { this.available = songs.filter(s => list.includes(s.file)); if (this.available[0]) this.audio.src = `/lagu/${this.available[0].file}` }).catch(() => {})
  }
  where(file) { return this.own[file] ?? `/lagu/${file}` } // lagu yang disimpan di browser punya alamat sendiri
  // Harus dipanggil dari ketukan tombol; browser menahan suara sebelum itu.
  wake() {
    if (this.ctx) return this.ctx.resume()
    const c = this.ctx = new AudioContext({ latencyHint: this.hint ?? 'interactive' }); this.audio.volume = 1
    this.muffle = new BiquadFilterNode(c, { type: 'lowpass', frequency: 320, Q: .8 })
    this.gain = new GainNode(c, { gain: 0 }); this.meter = new AnalyserNode(c, { fftSize: 512, smoothingTimeConstant: 0 })
    this.bins = new Uint8Array(256); this.fx = new GainNode(c, { gain: .5 })
    c.createMediaElementSource(this.audio).connect(this.meter).connect(this.muffle).connect(this.gain).connect(c.destination)
    this.fx.connect(c.destination)
    this.noise = new AudioBuffer({ length: c.sampleRate, sampleRate: c.sampleRate })
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  // Coba bunyi tanpa klik. Browser biasanya menolak; kembalikan false supaya halaman menunggu klik atau tombol pertama.
  async greet() {
    await this.list; if (this.ctx || !this.available.length) return !!this.ctx
    try { this.audio.volume = this.volume ** 2; await this.audio.play(); return true } catch { return false }
  }
  setVolume(v) { this.volume = v; if (!this.ctx) this.audio.volume = v * v; this.gain?.gain.setTargetAtTime(v * v, this.ctx.currentTime, .08) }
  // Layar masuk: lagu terdengar jelas, tapi masih tertutup sedikit supaya drop saat masuk terasa.
  under() {
    if (!this.ctx || !this.available.length) return
    this.muffle.frequency.setTargetAtTime(2600, this.ctx.currentTime, .15)
    this.setVolume(this.volume); this.audio.play().catch(() => {})
  }
  // Listrik menyala: lagu langsung di drop, setelah `after` detik hening.
  drop(after = 0) {
    const s = this.available[this.song]; if (!this.ctx || !s) return
    const f = this.muffle.frequency, g = this.gain.gain, t = this.ctx.currentTime
    f.cancelScheduledValues(t); f.setTargetAtTime(90, t, .04); g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .05)
    clearTimeout(this.wait); this.wait = setTimeout(() => {
      f.cancelScheduledValues(0); f.setValueAtTime(19000, this.ctx.currentTime); this.setVolume(this.volume)
      this.audio.currentTime = s.drop; this.audio.play().catch(() => {})
    }, after * 1000)
  }
  pick(i) {
    if (i === this.song) { this.audio.paused ? this.audio.play().catch(() => {}) : this.audio.pause(); return }
    this.song = i; this.audio.src = this.where(this.available[i].file); this.audio.play().catch(() => {})
  }
  stop() { clearTimeout(this.wait); this.endPlay(); this.audio.pause(); this.audio.currentTime = 0 }

  /* Lagu permainan: memakai AudioBuffer, karena jamnya tepat sampai milidetik. */
  async ready(file) {
    if (this.track?.file === file) return this.track
    const data = await fetch(this.where(file)).then(r => { if (!r.ok) throw new Error('Lagu tidak ditemukan'); return r.arrayBuffer() })
    return this.track = { file, buffer: await this.ctx.decodeAudioData(data) }
  }
  // Mulai dari detik `from`. Nilai negatif berarti hitungan masuk sebelum lagu.
  play(from) {
    this.endPlay(); this.audio.pause(); const c = this.ctx, begin = c.currentTime + .06
    this.muffle.frequency.cancelScheduledValues(0); this.muffle.frequency.setValueAtTime(19000, c.currentTime); this.setVolume(this.volume)
    this.source = new AudioBufferSourceNode(c, { buffer: this.track.buffer }); this.source.connect(this.meter)
    this.source.start(begin + Math.max(0, -from), Math.max(0, from)); this.zero = begin - from
  }
  endPlay() { if (!this.source) return; try { this.source.stop() } catch { /* belum sempat mulai */ } this.source.disconnect(); this.source = null }
  // Detik lagu yang sedang TERDENGAR pada waktu performance.now() tertentu, termasuk jeda pengeras suara.
  songAt(now) { return this.heard(now) - this.zero }
  heard(now) {
    const s = this.ctx.getOutputTimestamp?.()
    return s?.performanceTime > 0 ? s.contextTime + (now - s.performanceTime) / 1000 : this.ctx.currentTime - (this.ctx.outputLatency || 0) + (now - performance.now()) / 1000
  }
  duck(open) { this.muffle?.frequency.setTargetAtTime(open ? 19000 : 700, this.ctx.currentTime, open ? .01 : .5) }
  beat() {
    if (!this.ctx || this.audio.paused && !this.source) return this.level *= .9
    this.meter.getByteFrequencyData(this.bins)
    const low = (this.bins[0] + this.bins[1] + this.bins[2]) / 765
    this.slow += (low - this.slow) * .04
    this.level = Math.max(this.level * .88, Math.min(1, Math.max(0, low - this.slow) * 5))
    return this.level
  }
  burst(from, to, time, gain, q = 1.2) {
    const c = this.ctx; if (!c) return; const t = c.currentTime
    const src = new AudioBufferSourceNode(c, { buffer: this.noise }), f = new BiquadFilterNode(c, { type: 'bandpass', Q: q }), g = new GainNode(c)
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + time)
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + time)
    src.connect(f).connect(g).connect(this.fx); src.start(t, Math.random() * .5, time)
  }
  ring(freq, time, gain) {
    const c = this.ctx; if (!c) return; const t = c.currentTime
    for (const [m, a] of [[1, 1], [2.76, .5], [5.4, .25]]) {
      const o = new OscillatorNode(c, { frequency: freq * m }), g = new GainNode(c)
      g.gain.setValueAtTime(gain * a, t); g.gain.exponentialRampToValueAtTime(.0005, t + time / m ** .4)
      o.connect(g).connect(this.fx); o.start(t); o.stop(t + time)
    }
  }
  tick() { this.burst(2600, 1500, .035, .35, 3) }
  slash() { this.burst(7500, 900, .16, .9); this.ring(1870, .35, .1) }
  // Kotak terbelah: robekan, kaca, dan nada yang naik bersama combo.
  chop(combo, good) {
    this.burst(good ? 8800 : 3200, good ? 700 : 400, .13, good ? 1 : .6, .9); this.burst(5200, 3800, .22, .3, 6)
    if (good) this.ring([523, 587, 659, 784, 880][Math.min(4, combo % 5)] * (combo >= 15 ? 2 : 1), .3, .07)
  }
  // Lampu tabung menyala: dengung 100 Hz dan dua klik starter.
  strike(pitch = 1) {
    const c = this.ctx; if (!c) return; const t = c.currentTime
    this.burst(4200 * pitch, 2600, .03, .7, 4)
    const o = new OscillatorNode(c, { type: 'sawtooth', frequency: 100 * pitch }), g = new GainNode(c), f = new BiquadFilterNode(c, { type: 'lowpass', frequency: 900 })
    g.gain.setValueAtTime(.11, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.connect(f).connect(g).connect(this.fx); o.start(t); o.stop(t + .36)
  }
  // Listrik satu gang masuk.
  surge() { this.burst(60, 3600, .5, .9, .5); this.boom() }
  boom() {
    const c = this.ctx; if (!c) return; const t = c.currentTime, o = new OscillatorNode(c, { frequency: 120 }), g = new GainNode(c)
    o.frequency.exponentialRampToValueAtTime(34, t + .5); g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .7); o.connect(g).connect(this.fx); o.start(t); o.stop(t + .72)
  }
  gateCut() { this.burst(9500, 240, .42, 1.6, .7); this.ring(1240, 1.1, .16) }
  no() { this.burst(240, 130, .12, 1.2, 2) }
}
