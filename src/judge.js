// Menilai tebasan. Semua waktu dalam detik lagu; posisi dalam satuan bidang tebas (x -1.7..1.7, y -1..1).
export const WINDOW = .2          // paling jauh dari ketukan
const LOST = .24
export const RULES = {
  normal: { window: WINDOW, perfect: .06, good: .12, reach: .85, speed: 2, cone: 68 },
  // Mudah: kotak lebih jarang, waktunya lebih longgar, tebasan boleh lebih pelan dan lebih miring.
  easy: { window: .3, perfect: .09, good: .17, reach: 1.05, speed: 1.5, cone: 85 }
}
export const GRADES = { pas: 100, bagus: 70, kena: 40, arah: 15, lewat: 0 }

// Titik terdekat ke pusat kotak di sepanjang ayunan. Kamera 15 fps pun tidak bisa melompati kotak.
// k boleh sampai `beyond` (lebih dari 1): ayunan yang sedang menuju pusat diteruskan lurus, jadi ketepatannya
// dihitung saat bilah melewati tengah kotak, bukan saat menyentuh pinggirnya.
export function closest(a, b, c, beyond = 1) {
  const dx = b.x - a.x, dy = b.y - a.y, n = dx * dx + dy * dy
  const k = n ? Math.max(0, Math.min(beyond, ((c.x - a.x) * dx + (c.y - a.y) * dy) / n)) : 0
  const touch = Math.min(k, 1)
  return { k, away: Math.hypot(a.x + dx * k - c.x, a.y + dy * k - c.y), touch: Math.hypot(a.x + dx * touch - c.x, a.y + dy * touch - c.y) }
}
export const turn = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180)
export const multiplier = combo => combo >= 30 ? 4 : combo >= 15 ? 3 : combo >= 5 ? 2 : 1

export class Judge {
  // offset: jeda kamera pemain (detik), dipelajari dari tebasannya sendiri.
  constructor(notes, { offset = 0, learn = true, rules = RULES.normal } = {}) {
    this.notes = notes.map((n, id) => ({ ...n, id, done: null }))
    Object.assign(this, { offset, learn, rules, last: [], stroke: [], errors: [], score: 0, combo: 0, best: 0, calm: 0, quiet: [], first: 0 })
    this.count = { pas: 0, bagus: 0, kena: 0, arah: 0, lewat: 0 }
  }
  // points: satu atau dua titik bilah pada waktu yang sama. Mengembalikan kejadian yang baru terjadi.
  swing(points, time) {
    const events = []
    points.forEach((p, i) => {
      const a = this.last[i], b = { ...p, time }; this.last[i] = b
      if (!a || time <= a.time || time - a.time > LOST) { this.stroke[i] = null; return }
      const dt = time - a.time, dx = b.x - a.x, dy = b.y - a.y, speed = Math.hypot(dx, dy) / dt
      if (i === 0) this.rest(time, speed)
      const step = Math.atan2(dy, dx) * 180 / Math.PI
      let s = this.stroke[i]
      if (speed < this.rules.speed || s && turn(step, s.step) > 105) {
        // Ayunan selesai atau berbalik. Kalau berhenti dekat kotak tanpa melewati tengahnya, tetap dihitung.
        if (s) this.settle(s, events)
        s = this.stroke[i] = null
        if (speed < this.rules.speed) return
      }
      const going = !!s; s ??= this.stroke[i] = { from: a, near: new Map() }; s.step = step
      // Pergelangan mengayun melengkung, jadi arahnya diambil dari awal ayunan, bukan dari satu potongan pendek.
      const angle = Math.atan2(b.y - s.from.y, b.x - s.from.x) * 180 / Math.PI
      for (let n = this.first; n < this.notes.length; n++) {
        const note = this.notes[n]
        if (note.t + this.offset - this.rules.window > time) break
        if (note.done) continue
        const beyond = 1 + .06 / dt, near = closest(a, b, note, beyond), err = a.time + dt * near.k - note.t - this.offset
        if (near.k === 0 && going) { const c = s.near.get(note); if (c) { s.near.delete(note); this.land(note, c.err, angle, events) } continue }
        if (near.touch > (note.big ? 1.6 : this.rules.reach) || Math.abs(err) > this.rules.window) { if (near.k < beyond) s.near.delete(note); continue }
        if (near.k === beyond) { s.near.set(note, { err: time - note.t - this.offset, angle }); continue }   // masih menuju tengah
        s.near.delete(note); this.land(note, err, angle, events)
      }
    })
    return events
  }
  settle(stroke, events) { for (const [note, c] of stroke.near) if (!note.done) this.land(note, c.err, c.angle, events) }
  land(note, err, angle, events) {
    // Ancang-ancang ke arah sebaliknya belum dihukum. Pemain masih boleh menebas dengan benar sampai kotaknya lewat.
    if (!note.big && turn(angle, note.d) > this.rules.cone) { note.wrong ??= { err, angle }; return }
    events.push(this.hit(note, err, angle))
  }
  hit(note, err, angle) {
    const straight = !note.wrong || note.big || turn(angle, note.d) <= this.rules.cone
    const grade = !straight ? 'arah' : Math.abs(err) <= this.rules.perfect ? 'pas' : Math.abs(err) <= this.rules.good ? 'bagus' : 'kena'
    note.done = grade; this.count[grade]++
    // Salah arah tidak menambah combo, tapi juga tidak menghapusnya.
    if (straight) { this.combo++; this.best = Math.max(this.best, this.combo) }
    let points = GRADES[grade] * multiplier(this.combo)
    if (note.big) { this.calm = this.stillness(note.t); points = Math.round(1000 * (.3 + .7 * this.calm)) }
    this.score += points
    if (straight && !note.big) this.tune(err)
    return { note, grade, err, angle, points, combo: this.combo, calm: note.big ? this.calm : undefined }
  }
  // Webcam terlambat 40-150 ms tergantung alat. Median 12 tebasan terakhir menggeser patokannya pelan-pelan.
  tune(err) {
    this.errors.push(err); if (this.errors.length > 12) this.errors.shift()
    if (!this.learn || this.errors.length < 6) return
    const mid = [...this.errors].sort((a, b) => a - b)[this.errors.length >> 1], step = mid * .3
    const next = Math.max(-.05, Math.min(.22, this.offset + step)), moved = next - this.offset
    this.offset = next; this.errors = this.errors.map(e => e - moved)
  }
  rest(time, speed) { this.quiet.push([time, speed]); while (this.quiet[0]?.[0] < time - 2.2) this.quiet.shift() }
  // Seberapa diam tangan menjelang drop, 0..1. Setengah detik terakhir tidak dihitung: tangan sudah bersiap.
  stillness(until) {
    const s = this.quiet.filter(([t]) => t < until - .35 && t > until - 2)
    if (s.length < 5) return 0
    return s.reduce((n, [, v]) => n + Math.max(0, Math.min(1, 1 - (v - .35) / 1.4)), 0) / s.length
  }
  // Panggil setiap gambar: kotak yang lewat dihitung terlewat.
  pass(time) {
    const events = []
    for (let n = this.first; n < this.notes.length; n++) {
      const note = this.notes[n]
      if (note.t + this.offset + this.rules.window + .08 > time) break
      if (!note.done && note.wrong) events.push(this.hit(note, note.wrong.err, note.wrong.angle))
      if (!note.done) { note.done = 'lewat'; this.count.lewat++; this.combo = 0; events.push({ note, grade: 'lewat', points: 0, combo: 0 }) }
      if (n === this.first) this.first++
    }
    return events
  }
  get accuracy() {
    const all = this.notes.filter(n => n.done).length
    return all ? Object.entries(this.count).reduce((s, [g, n]) => s + GRADES[g] * n, 0) / all / 100 : 0
  }
}

// Peta mudah: paling rapat satu kotak per detik, hanya kiri, kanan, dan bawah. Kiri dan kanan bergantian,
// karena tangan yang baru menebas ke kanan memang sudah siap kembali ke kiri.
export function ease(notes, gap = .98) {
  const out = [], bigs = notes.filter(n => n.big); let last = -9, side = 180
  for (const n of notes) {
    if (n.big) { out.push(n); last = n.t + .5; continue }
    if (n.t - last < gap || bigs.some(b => b.t > n.t && b.t - n.t < 3.1)) continue
    let d = n.d === 90 || n.d === 270 ? 270 : side === 0 ? 180 : 0
    if (d === 270 && out.at(-1)?.d === 270) d = side === 0 ? 180 : 0
    if (d !== 270) side = d
    out.push({ ...n, d }); last = n.t
  }
  return out
}
