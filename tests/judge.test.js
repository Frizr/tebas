import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { RULES, ease, Judge, closest, turn, multiplier, WINDOW } from '../src/judge.js'

const note = (t, over = {}) => ({ t, x: 0, y: 0, d: 0, ...over })
// Ayunan lurus melewati (x,y) tepat pada waktu t, dengan laju kamera tertentu.
function slash(j, t, { d = 0, x = 0, y = 0, fps = 30, speed = 6, phase = .4 } = {}) {
  const c = Math.cos(d * Math.PI / 180), s = Math.sin(d * Math.PI / 180), out = []
  for (let i = -8; i < 8; i++) { const at = t + (i + phase) / fps, k = (at - t) * speed; if (Math.abs(k) < 1.4) out.push(...j.swing([{ x: x + c * k, y: y + s * k }], at)) }
  j.last = [null, null]
  return out
}
test('ketepatan dibaca di antara dua frame kamera, juga di 15 fps', () => {
  for (const fps of [15, 24, 30, 60]) for (const phase of [.1, .4, .8]) {
    const e = slash(new Judge([note(2)]), 2.04, { fps, phase })
    assert.equal(e.length, 1, `${fps} fps`); assert.ok(Math.abs(e[0].err - .04) < .002); assert.equal(e[0].grade, 'pas')
  }
})
test('batas nilai: pas, bagus, kena, terlalu jauh', () => {
  const grade = d => slash(new Judge([note(2)]), 2 + d)[0]?.grade
  assert.deepEqual([0, .055, -.055, .07, -.115, .13, -.19].map(grade), ['pas', 'pas', 'pas', 'bagus', 'bagus', 'kena', 'kena'])
  assert.equal(grade(.23), undefined); assert.equal(grade(-.23), undefined)
})
test('arah salah bernilai kecil dan tidak menambah combo; miring sedikit diterima', () => {
  for (const d of [0, 45, 90, 135, 180, 225, 270, 315]) {
    assert.equal(slash(new Judge([note(2, { d })]), 2, { d })[0].grade, 'pas')
    assert.equal(slash(new Judge([note(2, { d })]), 2, { d: d + 55 })[0].grade, 'pas')
    const j = new Judge([note(2, { d })]); assert.equal(slash(j, 2, { d: d + 180 }).length, 0); assert.equal(j.pass(2.5)[0].grade, 'arah'); assert.equal(j.combo, 0); assert.equal(j.count.lewat, 0)
  }
})
test('gerakan pelan dan tangan diam di atas kotak tidak dihitung', () => {
  const j = new Judge([note(2)]); assert.equal(slash(j, 2, { speed: 1.5 }).length, 0)
  for (let t = 1.5; t < 2.5; t += .033) assert.equal(j.swing([{ x: 0, y: 0 }], t).length, 0)
  assert.equal(j.pass(2.4)[0].grade, 'lewat')
})
test('ayunan jauh dari kotak meleset', () => assert.equal(slash(new Judge([note(2, { y: 1 })]), 2, { y: -.1 }).length, 0))
test('tangan hilang sebentar masih kena, hilang lama tidak disambung', () => {
  const j = new Judge([note(2)]); j.swing([{ x: -.8, y: 0 }], 1.9); assert.equal(j.swing([{ x: .8, y: 0 }], 2.1).length, 1)
  const k = new Judge([note(2)]); k.swing([{ x: -.8, y: 0 }], 1.8); assert.equal(k.swing([{ x: .8, y: 0 }], 2.15).length, 0)
})
test('satu kotak hanya kena sekali walau dua titik bilah melewatinya', () => {
  const j = new Judge([note(2)]); j.swing([{ x: -.8, y: 0 }, { x: -.8, y: .2 }], 1.95)
  assert.equal(j.swing([{ x: .8, y: 0 }, { x: .8, y: .2 }], 2.05).length, 1); assert.equal(j.count.pas, 1)
})
test('skor, pengali, dan combo putus', () => {
  const j = new Judge([1, 2, 3, 4, 5, 6].map(t => note(t)), { learn: false })
  for (const t of [1, 2, 3, 4, 5]) slash(j, t)
  assert.equal(j.score, 100 * 4 + 200); assert.equal(j.combo, 5); assert.equal(j.accuracy, 1)
  j.pass(6.5); assert.equal(j.combo, 0); assert.equal(j.best, 5); assert.ok(Math.abs(j.accuracy - 5 / 6) < 1e-9)
  assert.deepEqual([0, 4, 5, 15, 30].map(multiplier), [1, 1, 2, 3, 4])
})
test('jeda kamera dipelajari: pemain yang selalu terbaca telat 130 ms akhirnya pas', () => {
  const notes = Array.from({ length: 40 }, (_, i) => note(1 + i)), j = new Judge(notes)
  const grades = notes.map((n, i) => slash(j, n.t + .13 + (i % 3 - 1) * .012)[0]?.grade)
  assert.ok(Math.abs(j.offset - .13) < .03, `offset ${j.offset}`); assert.ok(grades.slice(-10).every(g => g === 'pas'), grades.join(' '))
})
test('Sarung: diam menjelang drop bernilai penuh, gelisah bernilai kecil', () => {
  const play = move => { const j = new Judge([note(4, { big: true })]); for (let t = 1.5; t < 3.7; t += .033) j.swing([{ x: move ? Math.sin(t * 9) * .5 : .002 * Math.sin(t * 40), y: 0 }], t); return slash(j, 4)[0] }
  const calm = play(false), restless = play(true)
  assert.ok(calm.calm > .95 && calm.points > 950, JSON.stringify(calm)); assert.ok(restless.calm < .35, JSON.stringify(restless))
})
test('alat bantu geometri', () => {
  assert.equal(turn(350, 10), 20); assert.equal(turn(0, 180), 180); assert.equal(turn(-90, 270), 0)
  assert.equal(closest({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 3, y: 4 }).away, 5)
})
test('peta lagu masuk akal untuk satu tangan', () => {
  const map = JSON.parse(readFileSync(new URL('../src/peta/in-love.json', import.meta.url))), n = map.notes
  assert.ok(n.length > 120 && n.at(-1).t < map.end)
  for (let i = 1; i < n.length; i++) assert.ok(n[i].t - n[i - 1].t > .25, `terlalu rapat di ${n[i].t}`)
  for (const d of map.drops) {
    assert.ok(n.some(q => q.big && Math.abs(q.t - d) < .01)); assert.ok(!n.some(q => q.t < d - .01 && q.t > d - 2), 'ada jeda diam sebelum drop')
  }
  const beat = 60 / map.bpm
  for (const q of n) { const k = (q.t - map.start) / (beat / 2); assert.ok(Math.abs(k - Math.round(k)) < .02) }
  // Sebagian besar ayunan berbalik arah, jadi tangan tidak perlu kembali kosong.
  const flows = n.filter((q, i) => i && !q.big && !n[i - 1].big && turn(q.d, n[i - 1].d) >= 130).length
  assert.ok(flows / n.length > .9, String(flows / n.length)); assert.ok(WINDOW < .25)
})
test('ancang-ancang ke arah sebaliknya lalu tebasan benar tetap dihitung benar', () => {
  const j = new Judge([note(2)]); assert.equal(slash(j, 1.86, { d: 180 }).length, 0)
  const e = slash(j, 2.02); assert.equal(e[0].grade, 'pas'); assert.equal(j.combo, 1); assert.equal(j.count.arah, 0); assert.equal(j.pass(3).length, 0)
})

test('mudah: waktu lebih longgar, tebasan pelan dan miring tetap kena', () => {
  const easy = () => new Judge([note(2)], { rules: RULES.easy })
  assert.equal(slash(easy(), 2.26)[0]?.grade, 'kena'); assert.equal(slash(easy(), 2, { speed: 1.8 })[0]?.grade, 'pas'); assert.equal(slash(easy(), 2, { d: 80 })[0]?.grade, 'pas')
  assert.equal(slash(new Judge([note(2)]), 2.26).length, 0)
})
test('peta mudah: jarang, tiga arah saja, papan besar tetap ada dan bersih di depannya', () => {
  const notes = JSON.parse(readFileSync(new URL('../src/peta/in-love.json', import.meta.url))).notes, e = ease(notes), small = e.filter(n => !n.big)
  assert.equal(e.filter(n => n.big).length, notes.filter(n => n.big).length); assert.ok(small.every(n => [0, 180, 270].includes(n.d)))
  e.slice(1).forEach((n, i) => assert.ok(n.t - e[i].t >= .97)); for (const b of e.filter(n => n.big)) assert.ok(!small.some(n => b.t > n.t && b.t - n.t < 3))
  assert.ok(e.length > 90)
})
