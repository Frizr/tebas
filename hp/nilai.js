// Peta balok dan penilaian untuk pedang HP. Waktu dalam detik lagu.
// lane: -1 kiri, 0 tengah, 1 kanan. row: -1 bawah, 0 tengah, 1 atas. dir: arah tebasan dalam derajat; 0 ke kanan, 90 ke atas, 270 ke bawah.
export const WINDOW = .28
export const POINTS = { perfect: 100, great: 75, good: 50, wrong: 20, miss: 0 }
export const multiplier = combo => combo >= 30 ? 4 : combo >= 15 ? 3 : combo >= 5 ? 2 : 1
// step: jarak terdekat antarbalok di awal, di tengah, dan di bagian ramai. free: arah tebasan bebas.
// gain/miss/wrong: tenaga yang bertambah atau hilang. Tenaga habis = lagu berhenti.
export const LEVELS = {
  easy: { name: 'Easy', note: 'About one block a second. Any swing counts.', step: [1.25, 1.05, .95], free: true, gain: .05, miss: .07, wrong: .04 },
  normal: { name: 'Normal', note: 'Follow the mark on each block. Wide rows after the drop.', step: [1.2, .8, .5], pair: 4, gain: .035, miss: .1, wrong: .07 },
  hard: { name: 'Hard', note: 'Nearly every beat, from every side. Eight misses in a row end it.', step: [.8, .42, .4], pair: 3, gain: .035, miss: .12, wrong: .09 }
}
const wrap = a => (a % 360 + 360) % 360, unit = d => [Math.round(Math.cos(d * Math.PI / 180)), Math.round(Math.sin(d * Math.PI / 180))]

// Jam ketukan: mengubah detik lagu menjadi hitungan ketukan, juga untuk lagu yang temponya bergeser.
export class Tempo {
  constructor(map) { this.b = map.beats; this.first = map.first ?? 0; this.beat = 60 / map.bpm; this.i = 0 }
  at(t) { const b = this.b, n = b.length; if (t <= b[0]) return (t - b[0]) / this.beat - this.first; if (t >= b[n - 1]) return n - 1 + (t - b[n - 1]) / this.beat - this.first; if (b[this.i] > t || this.i >= n - 1) this.i = 0; while (b[this.i + 1] <= t) this.i++; return this.i + (t - b[this.i]) / (b[this.i + 1] - b[this.i]) - this.first }
}
const near = (list, t, within) => list.some(k => Math.abs(k - t) < within), before = (list, t) => { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m] <= t) a = m + 1; else b = m } return a - 1 }
// Lampu panggung. Hanya ketukan yang benar-benar punya kick atau snare di rekamannya yang menyala, jadi bagian sepi ikut redup.
export class Lights {
  constructor(map) {
    const loud = i => .45 + .55 * Math.min(1, map.loud?.[i] ?? 1), pick = (list, want) => map.beats.map((t, i) => [t, loud(i), i]).filter(([t, , i]) => want(i) && near(list, t, .05)), odd = i => ((i - (map.first ?? 0)) % 2 + 2) % 2 === 1
    this.kicks = pick(map.kick, () => true); this.snares = pick(map.snare, odd); this.kt = this.kicks.map(k => k[0]); this.st = this.snares.map(k => k[0])
  }
  at(t) { const k = before(this.kt, t), s = before(this.st, t), glow = (list, i, fall) => i < 0 ? 0 : list[i][1] * Math.exp(-(t - list[i][0]) * fall); return { kick: glow(this.kicks, k, 6.5), snap: glow(this.snares, s, 7.5), snares: s + 1 } }
}
// Dari semua hantaman yang terdengar, pilih yang paling kuat dengan jarak aman antarayunan.
function choose(notes, least) {
  const best = [], from = []; let top = 0
  notes.forEach((n, i) => { while (top < i && notes[top].t <= n.t - least(n)) top++; const j = top - 1; /* notes[0..j] cukup jauh */ const before = j >= 0 ? best[j] : 0, take = before + (n.w ?? 1) + .6, skip = i ? best[i - 1] : 0; best[i] = Math.max(take, skip); from[i] = take >= skip ? j : null })
  const out = []; for (let i = notes.length - 1; i >= 0;) if (from[i] === null) i--; else { out.push(notes[i]); i = from[i] } return out.reverse()
}
// Satu pedang: setiap tebasan mulai dari tempat tebasan sebelumnya berhenti, jadi arahnya berbalik, lurus atau miring 45 derajat.
export function chart(map, level = 'normal') {
  const { step, free, pair } = LEVELS[level], beat = 60 / map.bpm, least = i => Math.ceil(step[i] / beat * 2 - .04) * beat / 2 - .035
  const bigs = map.notes.filter(n => n.big).map(n => n.t), first = map.notes[0]?.t ?? 0, out = []
  let seed = 11, dir = 180, lane = 9, k = 0; const pick = list => list[(seed = seed * 16807 % 2147483647) % list.length]
  const phase = t => { const drop = bigs.filter(b => b < t).at(-1); return t - first < 10 ? 0 : drop !== undefined && (level === 'hard' || Math.floor((t - drop) / 8) % 2 === 0) ? 2 : 1 }
  const edges = [-9, ...bigs, 1e9], list = edges.slice(1).flatMap((b, i) => [...choose(map.notes.filter(n => !n.big && n.t > edges[i] + (i ? .75 + least(1) * .5 : 0) && b - n.t > 1.6), n => least(phase(n.t))), ...map.notes.filter(n => n.big && n.t === b)])
  for (const n of list) {
    if (n.big) { out.push({ t: n.t, lane: 0, row: 0, dir: 0, big: true }); dir = 180; k = 0; continue }
    const drop = bigs.filter(b => b < n.t).at(-1), warm = n.t - first > 10
    dir = free || !warm ? k % 4 === 0 && k ? (dir % 180 ? 0 : 270) : wrap(dir + 180) : wrap(dir + 180 + pick([-45, 0, 0, 45])); k++
    const [dx, dy] = unit(dir), put = (lane, row) => out.push({ t: n.t, lane, row, dir })
    if (pair && drop !== undefined && k % pair === 0) { // sederet: satu ayunan lebar menebas semuanya
      if (!dy) for (const l of [-1, 0, 1]) put(l, 0); else if (!dx) { lane = pick([-1, 1]); put(lane, -1); put(lane, 1) } else { lane = pick([-1, 0]); put(lane, -dx * dy); put(lane + 1, dx * dy) }
      continue
    }
    lane = pick([-1, 0, 1].filter(l => l !== lane)); put(lane, free || !warm ? 0 : pick([-1, 1]))
  }
  return out
}

// 1 = tepat searah tanda, -1 = berlawanan. v = laju bilah di balok.
export const along = (note, v) => { const a = note.dir * Math.PI / 180, n = Math.hypot(v[0], v[1]) || 1; return note.big ? 1 : (Math.cos(a) * v[0] + Math.sin(a) * v[1]) / n }

export class Score {
  // offset: selisih suara dan layar di laptop ini, dipelajari dari tebasan pemain sendiri.
  constructor(notes, { offset = 0, level = 'normal' } = {}) {
    this.notes = notes.map((n, id) => ({ ...n, id, done: null })); Object.assign(this, { offset, total: 0, combo: 0, best: 0, energy: .6, rule: LEVELS[level], lastLoss: -9, errors: [], count: { perfect: 0, great: 0, good: 0, wrong: 0, miss: 0 } })
  }
  // Sederet balok yang lewat bersamaan dihitung satu kesalahan penuh; sisanya sepertiganya.
  lose(amount, t) { this.energy = Math.max(0, this.energy - amount * (Math.abs(t - this.lastLoss) < .02 ? .34 : 1)); this.lastLoss = t }
  hit(note, time, right = true) {
    if (note.done) return null
    const err = time - note.t - this.offset, off = Math.abs(err), grade = !right ? 'wrong' : off <= .09 ? 'perfect' : off <= .17 ? 'great' : 'good'
    note.done = grade; this.count[grade]++; this.combo = right ? this.combo + 1 : 0; this.best = Math.max(this.best, this.combo)
    if (right) this.energy = Math.min(1, this.energy + this.rule.gain * (note.big ? 4 : grade === 'perfect' ? 1 : grade === 'great' ? .8 : .5)); else this.lose(this.rule.wrong, note.t)
    const points = (note.big ? 500 : POINTS[grade]) * multiplier(this.combo); this.total += points
    this.errors.push(err); if (this.errors.length > 12) this.errors.shift()
    if (this.errors.length >= 6) { const mid = [...this.errors].sort((a, b) => a - b)[this.errors.length >> 1], next = Math.max(-.08, Math.min(.16, this.offset + mid * .3)), move = next - this.offset; this.offset = next; this.errors = this.errors.map(e => e - move) }
    return { note, grade, err, points, combo: this.combo }
  }
  miss(note) { if (note.done) return null; note.done = 'miss'; this.count.miss++; this.combo = 0; this.lose(this.rule.miss, note.t); return { note, grade: 'miss', points: 0, combo: 0 } }
  get accuracy() { const n = Object.values(this.count).reduce((a, b) => a + b, 0); return n ? Object.entries(this.count).reduce((s, [g, c]) => s + POINTS[g] * c, 0) / n / 100 : 0 }
}

// Jalur: balok melaju dari cakrawala dan melewati garis tebas tepat pada ketukannya. Garis ketukan di lantai memakai hitungan yang sama.
export const LEAD = 2, LINE = -.14, CELL = [.52, .19], MID = 1.06, NEAR = 3.2, FAR = 2.2
export const away = left => left > 0 ? left * (NEAR + FAR * left) : left * NEAR
export const place = (note, left) => [note.lane * CELL[0], note.big ? 1.05 : MID + note.row * CELL[1], LINE - away(left)]
