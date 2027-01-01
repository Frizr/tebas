// Lagu dari video resminya di YouTube, hanya di versi online. Tidak ada berkas lagu yang disimpan atau dibagikan: tiap pemain memutar videonya sendiri.
// Kotak videonya selalu terlihat dan tidak ditutupi apa pun, sesuai aturan pemutar YouTube. YouTube baru dihubungi saat lagunya dipilih.
let api
const script = () => api ??= new Promise((ok, no) => {
  if (window.YT?.Player) return ok(window.YT)
  window.onYouTubeIframeAPIReady = () => ok(window.YT); const s = Object.assign(document.createElement('script'), { src: 'https://www.youtube.com/iframe_api' }); s.onerror = () => { api = null; s.remove(); no(new Error('YouTube tidak terjangkau')) }; document.head.append(s)
})
const wait = ms => new Promise(r => setTimeout(r, ms)), HELD = .15, RETRY = 4000, GIVE_UP = 14000

export class Tube {
  // lost: dipanggil kalau videonya berhenti di tengah lagu dan tidak mau lanjut lagi.
  // ask: dipanggil kalau pemain harus menekan videonya sendiri (browser menahan putar otomatis, atau ada iklan).
  constructor(box, ask, lost = () => {}) { this.box = box; this.ask = ask; this.lost = lost; this.id = null; this.turn = 0; this.on = false; this.lag = .28; this.volume = 1; this.lean = 0 }
  // Selesai kalau videonya sudah benar-benar sempat berjalan (iklan lewat, awal lagunya termuat), lalu dijeda lagi di detik nol.
  async load({ yt, geser = 0, long }) {
    const turn = ++this.turn; this.stop(); this.shift = geser; this.box.hidden = false; const YT = await script(), mine = () => { if (turn !== this.turn) throw new Error('batal') }; mine()
    this.fail = 0; this.blocked = false
    // Pemutar yang sama dipakai untuk semua lagu: di HP, sentuhan pertama pada videonya berlaku terus untuk pemutar itu.
    if (this.id !== yt && this.id && this.player) { this.player.cueVideoById(yt); this.id = yt; for (let i = 0; i < 160 && !(Math.abs(this.player.getDuration() - long) < 3 || this.player.getPlayerState() === 5); i++) { await wait(25); mine() } }
    if (this.id !== yt) {
      this.player?.destroy(); this.player = this.id = null; const at = document.createElement('div'); this.box.replaceChildren(at)
      const p = await Promise.race([new Promise(ok => { const p = new YT.Player(at, { width: '100%', height: '100%', videoId: yt, playerVars: { playsinline: 1, rel: 0, fs: 0, disablekb: 1, origin: location.origin }, events: { onReady: () => ok(p), onError: e => { this.fail = e.data }, onAutoplayBlocked: () => { this.blocked = true } } }) }), wait(15000)]); mine(); if (!p) throw new Error('YouTube tidak menjawab'); this.player = p; this.id = yt
    }
    const p = this.player; this.setVolume(this.volume); if (p.getCurrentTime() > .5) p.seekTo(0, true); p.playVideo(); const since = performance.now(); let asked = false
    for (;;) {
      await wait(25); mine(); if (this.fail) { this.id = null; throw new Error(`YouTube ${this.fail}`) }
      const t = p.getCurrentTime(), past = performance.now() - since; if (p.getPlayerState() === 1 && t > .03 && t < 30 && Math.abs(p.getDuration() - long) < 3) break
      if ((this.blocked || past > 3500) && !asked) { asked = true; this.box.toggleAttribute('data-ask', true); this.ask(true) } if (past > 120000) throw new Error('Videonya tidak mulai')
    }
    p.pauseVideo(); p.seekTo(0, true); for (let i = 0; i < 60 && !(p.getPlayerState() === 2 && p.getCurrentTime() < .05); i++) await wait(25)
    mine(); this.box.removeAttribute('data-ask'); if (asked) this.ask(false); document.activeElement?.blur?.(); window.focus()
  }
  // Detik lagu `from` seharusnya terdengar pada waktu performance.now() = at. Videonya disuruh mulai lebih awal sebesar jedanya.
  play(from, at) {
    clearTimeout(this.soon); this.on = true; this.rolled = false; this.marks = []; this.seen = performance.now(); this.still = null; this.tried = false; this.lean = from - at / 1000; const begin = from - this.shift, go = () => { this.told = performance.now(); this.player.playVideo() }
    if (begin >= 0) { this.start = begin + this.lag; this.player.seekTo(this.start, true); go() } else { this.start = 0; this.told = 0; this.soon = setTimeout(go, (this.shift - this.lean) * 1000 - this.lag * 1000 - performance.now()) }
  }
  stop() { clearTimeout(this.soon); clearInterval(this.fade); this.on = false; this.player?.pauseVideo?.() }
  close() { this.turn++; this.stop(); if (this.box.hasAttribute?.('data-ask')) { this.box.removeAttribute('data-ask'); this.ask(false) } this.box.hidden = true }
  setVolume(v) { this.volume = v; this.player?.setVolume?.(Math.round(90 * v * v)) }
  duck(long) { clearTimeout(this.up); const v = this.volume; this.player.setVolume(Math.round(25 * v * v)); this.up = setTimeout(() => this.setVolume(this.volume), long * 1000) }
  out(long) { let k = 1; clearInterval(this.fade); clearTimeout(this.up); this.fade = setInterval(() => { k -= .08; if (k <= 0) { clearInterval(this.fade); this.player.pauseVideo(); return } this.player.setVolume(Math.round(90 * this.volume ** 2 * k)) }, long * 80) }
  // Jam lagu mengikuti jam video. Selisih kecil dikejar pelan-pelan tanpa pernah mundur; kalau videonya macet, baloknya ikut menunggu.
  step() {
    const now = performance.now(), gone = (now - this.seen) / 1000; if (!this.on || gone < .004) return; this.seen = now
    const state = this.player.getPlayerState(), v = this.player.getCurrentTime() ?? 0
    // Videonya tidak maju: minta lagi sekali dari detik yang sama, lalu menyerah dengan penjelasan.
    if (this.told && state !== 0 && v === this.last) {
      this.still ??= now; const stuck = now - this.still
      if (stuck > RETRY && !this.tried) { this.tried = true; this.player.loadVideoById({ videoId: this.id, startSeconds: v }) } else if (stuck > GIVE_UP) { this.stop(); this.id = null; this.lost(); return }
    } else { if (state === 1 && this.still !== null) { this.still = null; this.tried = false } this.last = v }
    if (!this.rolled) {
      if (this.told && state === 1 && v > this.start + .01 && (v < this.start + 2 || now - this.told > 1500)) { this.rolled = true; const took = (now - this.told) / 1000 - (v - this.start); if (took > 0 && took < 1) this.lag += (took - this.lag) * .5 }
      else { this.lean = Math.min(this.lean, this.start + this.shift + HELD - now / 1000); return }
    }
    if (state === 0) return // videonya habis: jamnya jalan terus sampai balok terakhir
    if (state !== 1) { this.lean -= gone; this.marks = []; return }
    const aim = v + this.shift - now / 1000; this.marks = this.marks.filter(m => now - m[0] < 300); this.marks.push([now, aim])
    const mid = this.marks.map(m => m[1]).sort((a, b) => a - b)[this.marks.length >> 1]; this.lean += Math.max(-gone, Math.min(gone, (mid - this.lean) * (1 - Math.exp(-gone / .25))))
  }
  facts() { const at = this.at(performance.now()), p = this.player; return { rolled: this.rolled, state: p.getPlayerState(), lag: Math.round(this.lag * 1000), away: Math.round((at - p.getCurrentTime() - this.shift) * 1000), id: this.id } }
  at(now) { this.step(); return now / 1000 + this.lean }
}
