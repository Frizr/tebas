import test from 'node:test'
import assert from 'node:assert/strict'
import { fromEvent, heading, toScreen, turn, Pose, Clock, angle, slerp } from '../hp/gerak.js'
import { block, norm, split, volume, centre, dot } from '../hp/potong.js'

const near = (a, b, e = 1e-6, m) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${m ?? ''} ${a} vs ${b}`))
const blade = q => turn(q, [0, 1, 0])

test('HP diarahkan ke layar dari arah mata angin mana pun: bilah menunjuk ke dalam layar', () => {
  for (const alpha of [0, 77, 190, 340]) { const q = fromEvent(alpha, 0, 0); near(blade(toScreen(q, heading(q))), [0, 0, -1]) }
})
test('HP tegak dengan layar menghadap pemain: bilah ke atas, kanan tetap kanan', () => {
  for (const alpha of [10, 250]) { const q = fromEvent(alpha, 90, 0), s = toScreen(q, heading(q)); near(blade(s), [0, 1, 0]); near(turn(s, [1, 0, 0]), [1, 0, 0]) }
})
test('setelah disamakan: putar ke kanan ke kanan, angkat ke atas, miring memutar bilah', () => {
  const yaw = heading(fromEvent(120, 0, 0)), at = (a, b, g) => toScreen(fromEvent(120 + a, b, g), yaw)
  assert.ok(blade(at(-40, 0, 0))[0] > .6); assert.ok(blade(at(40, 0, 0))[0] < -.6); assert.ok(blade(at(0, 45, 0))[1] > .7); assert.ok(blade(at(0, -45, 0))[1] < -.7)
  near(blade(at(0, 0, 60)), [0, 0, -1]); assert.ok(turn(at(0, 0, 60), [1, 0, 0])[1] < -.8)
})

// Ayunan 150 derajat dalam 0,28 detik, 60 data per detik, tiba 12-30 ms terlambat dan kadang hilang.
// Dibandingkan dengan tangan 8 ms ke depan: kira-kira saat gambarnya benar-benar tampil.
const swing = t => { const k = Math.min(1, Math.max(0, (t - 200) / 280)); return 75 - 150 * (k * k * k * (k * (6 * k - 15) + 10)) }
const real = t => toScreen(fromEvent(swing(t), 10, 0), 0)
function follow(pose) {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, mail = [], err = []
  for (let t = 0; t < 900; t += 16.7) if (rnd() > .03) mail.push({ t, in: t + 12 + rnd() * 18, q: real(t) })
  mail.sort((a, b) => a.in - b.in)
  for (let now = 60; now < 880; now += 7) { while (mail[0]?.in <= now) { const m = mail.shift(); pose.add(m.t, m.q) } err.push(angle(pose.at(now), real(now + 8)) * 180 / Math.PI) }
  return { peak: Math.max(...err), mean: err.reduce((a, b) => a + b) / err.length, end: err.at(-1) }
}
test('penerusan gerak memangkas ketertinggalan sedikitnya separuh, dan tenang saat berhenti', () => {
  const raw = follow(new Pose({ cap: 0 })), now = follow(new Pose()); console.log('derajat meleset', { mentah: raw, diteruskan: now })
  assert.ok(now.mean < raw.mean / 2); assert.ok(now.peak < raw.peak * .7); assert.ok(now.end < .1)
})
test('data yang datang terlambat dibuang, jeda panjang memulai ulang', () => {
  const p = new Pose(); p.add(10, real(200)); p.add(30, real(300)); assert.equal(p.add(20, real(250)), false); assert.equal(p.last.t, 30); p.add(2000, real(0)); assert.equal(p.speed, 0)
})
test('jam: bolak-balik tercepat yang dipakai', () => { const c = new Clock(); c.add(0, 1030, 60); c.add(100, 1105, 110); c.add(200, 1290, 280); assert.equal(c.trip, 10); assert.equal(c.offset, 1000) })
test('slerp tepat di ujung dan tengah', () => { const a = real(0), b = real(900); near(slerp(a, b, 0), a); assert.ok(Math.abs(angle(slerp(a, b, .5), a) - angle(a, b) / 2) < 1e-6) })

test('terbelah: isinya utuh, tertutup rapat, dan bisa dibelah lagi', () => {
  const b = block(1), v = volume(b); assert.ok(v > .9 && v < 1)
  for (const n of [[0, 1, 0], [.5, .8, .33], [.9, .2, -.39], [1, 0, 0]]) {
    const l = Math.hypot(...n), u = n.map(x => x / l), [up, down] = split(b, u, .1)
    assert.ok(Math.abs(volume(up) + volume(down) - v) < 1e-9); assert.ok(volume(up) > 0 && volume(down) > 0); assert.ok(dot(u, centre(up)) > dot(u, centre(down)))
    const again = split(down, [.3, .1, .9487].map(x => x / Math.hypot(.3, .1, .9487)), -.05); assert.ok(Math.abs(volume(again[0]) + volume(again[1]) - volume(down)) < 1e-9)
  }
  assert.equal(split(b, [0, 1, 0], 5), null)
})

import { existsSync, readFileSync } from 'node:fs'
import { LEAD, LEVELS, LINE, Lights, Score, Tempo, WINDOW, along, away, chart, place } from '../hp/nilai.js'
import { PLACES, SKY, SONGS as ALL, label, suit } from '../hp/tempat.js'
// Lagu pilihan pemain belum punya peta sebelum berkasnya dimasukkan.
const SONGS = ALL.filter(s => existsSync(new URL(`../hp/peta/${s.file.replace('.mp3', '.json')}`, import.meta.url))), maps = SONGS.map(s => JSON.parse(readFileSync(new URL(`../hp/peta/${s.file.replace('.mp3', '.json')}`, import.meta.url)))), sides = c => [...new Set(c.map(n => n.t))].map(t => c.filter(n => n.t === t))
test('balok: tertutup rapat, muka depan memuat tandanya, dan dua belahannya utuh', () => {
  const b = block(.34), all = volume(b); assert.ok(all > .34 ** 3 * .9 && all < .34 ** 3); assert.ok(b.side.filter(t => t.every(p => p[2] > .169)).every(t => t.every(p => p[3] <= .45)))
  for (const n of [[1, 0, 0], [1, 2, .3], [-1, 1, 1]].map(norm)) { const [u, d] = split(b, n, .03); assert.ok(Math.abs(volume(u) + volume(d) - all) < 1e-9) }
})
test('peta: urut, tepat di ketukan, bisa diayun satu tangan, dan lega sebelum serta sesudah drop', () => {
  for (const map of maps) for (const level of Object.keys(LEVELS)) {
    const c = chart(map, level), swings = sides(c), times = swings.map(s => s[0].t), beats = new Set(map.notes.map(n => n.t)); assert.ok(c.length > 80, `${level}: ${c.length}`)
    assert.ok(c.every(n => beats.has(n.t) && Math.abs(n.lane) <= 1 && Math.abs(n.row) <= 1)); times.slice(1).forEach((t, i) => assert.ok(t - times[i] >= Math.min(.37, 60 / map.bpm - .05), `${level} ${times[i]} ke ${t}`))
    for (const d of map.drops) { assert.equal(c.filter(n => n.big && n.t === d).length, 1); assert.ok(!c.some(n => !n.big && n.t > d - 1.59 && n.t < d + .3)) }
    for (const s of swings) { assert.equal(new Set(s.map(n => n.dir)).size, 1); assert.equal(new Set(s.map(n => `${n.lane} ${n.row}`)).size, s.length) }
  }
})
test('arah: tebasan berikutnya berbalik, jadi satu pedang tidak perlu mengangkat ulang', () => {
  for (const map of maps) { const s = sides(chart(map, 'normal')); let flow = 0, n = 0; for (let i = 1; i < s.length; i++) if (!s[i][0].big && !s[i - 1][0].big) { const turn = Math.abs(((s[i][0].dir - s[i - 1][0].dir) % 360 + 540) % 360 - 180); n++; if (turn >= 135) flow++ } assert.ok(flow / n > .95, `${flow}/${n}`) }
  assert.ok(chart(maps[0], 'easy').every(n => n.dir % 90 === 0 && n.row === 0)); assert.ok(chart(maps[0], 'easy').length < chart(maps[0], 'hard').length)
})
test('arah tebasan dinilai dari laju bilah', () => { const n = { dir: 270 }; assert.ok(along(n, [0, -3, 1]) > .99); assert.ok(along(n, [0, 3, 0]) < -.99); assert.ok(along(n, [2, -2, 0]) > .7); assert.equal(along({ big: true, dir: 0 }, [-1, 0, 0]), 1) })
test('balok sampai di garis tepat pada ketukan dan selalu maju', () => { assert.equal(place({ lane: 1, row: 0 }, 0)[2], LINE); let old = -99; for (let t = LEAD; t > -WINDOW; t -= .02) { const z = LINE - away(t); assert.ok(z > old); old = z } assert.ok(away(LEAD) < 16, 'mulai di depan langit') })
test('nilai: tepat, agak meleset, salah arah, lewat, combo, dan tidak bisa dihitung dua kali', () => {
  const s = new Score([1, 2, 3, 4, 5, 6, 7].map(t => ({ t, big: t === 7 }))), n = s.notes
  assert.equal(s.hit(n[0], 1.05).grade, 'perfect'); assert.equal(s.hit(n[0], 1.05), null); assert.equal(s.miss(n[0]), null); assert.equal(s.hit(n[1], 1.87).grade, 'great'); assert.equal(s.hit(n[2], 3.25).grade, 'good'); assert.equal(s.combo, 3)
  assert.equal(s.hit(n[3], 4, false).grade, 'wrong'); assert.equal(s.combo, 0); assert.equal(s.total, 245); s.miss(n[4]); assert.equal(s.hit(n[6], 7).points, 500); assert.ok(Math.abs(s.accuracy - (100 + 75 + 50 + 20 + 0 + 100) / 600) < 1e-9)
})
test('selisih suara laptop dipelajari: selalu telat 0,12 detik pun akhirnya perfect', () => {
  const s = new Score(Array.from({ length: 40 }, (_, i) => ({ t: i }))); const g = s.notes.map((n, i) => s.hit(n, i + .12).grade); assert.equal(g[0], 'great'); assert.ok(g.slice(-20).every(x => x === 'perfect')); assert.ok(s.offset > .08 && s.offset <= .16)
})
test('tenaga: kosong dalam kira-kira sepuluh kesalahan berturut-turut, pulih saat kena, sederet dihitung sekali', () => {
  const run = level => { const s = new Score(Array.from({ length: 60 }, (_, i) => ({ t: i })), { level }); s.energy = 1; let k = 0; while (s.energy > 1e-9 && k < 60) s.miss(s.notes[k++]); return k }, n = Object.keys(LEVELS).map(run)
  assert.ok(n[0] >= 13 && n[1] >= 9 && n[1] <= 11 && n[2] >= 8 && n[2] <= 9, n.join(' '))
  const s = new Score([1, 1, 1, 2, 3].map(t => ({ t })), { level: 'normal' }), e = s.energy; s.miss(s.notes[0]); s.miss(s.notes[1]); s.miss(s.notes[2]); assert.ok(Math.abs(e - s.energy - .1 * 1.68) < 1e-9); const low = s.energy; s.hit(s.notes[3], 2); assert.ok(s.energy > low); s.hit(s.notes[4], 3, false); assert.ok(s.energy < low + .035)
})
test('pemain yang mengenai empat dari lima balok tetap selamat sampai akhir di semua level dan lagu', () => {
  for (const map of maps) for (const level of Object.keys(LEVELS)) { const s = new Score(chart(map, level), { level }); s.notes.forEach((n, i) => { assert.ok(s.energy > 0, level); if (i % 5 === 4) s.miss(n); else s.hit(n, n.t + .05) }); assert.ok(s.energy > 0) }
})
test('jam ketukan: tepat di tiap ketukan, selalu maju, dan lanjut di luar lagunya', () => {
  for (const map of maps) { const c = new Tempo(map); map.beats.forEach((t, i) => assert.ok(Math.abs(c.at(t) - (i - (map.first ?? 0))) < 1e-9)); let old = -99; for (let t = -2; t < map.end + 3; t += .037) { const n = c.at(t); assert.ok(n > old); old = n } }
})
test('lampu: hanya di ketukan yang terdengar, tidak pernah lebih dari tiga kilatan per detik', () => {
  for (const map of maps) { const l = new Lights(map); assert.ok(l.kicks.length > 60); for (const list of [l.kt, l.st]) list.forEach((t, i) => { if (i >= 3) assert.ok(t - list[i - 3] > 1, `${t}`) }); const k = l.at(l.kt[40]); assert.ok(k.kick >= .45 && k.kick <= 1); assert.ok(l.at(-5).kick === 0) }
})
test('setiap lagu punya tempatnya sendiri: langit, warna, bangunan, dan kata-kata yang tidak dipakai tempat lain', () => {
  assert.equal(ALL.length, 11); for (const f of [s => s.place, s => PLACES[s.place].name, s => PLACES[s.place].prop.kind, s => PLACES[s.place].main, s => SKY[s.place]]) { const v = ALL.map(f); assert.ok(v.every(Boolean)); assert.equal(new Set(v).size, 11) }
  const all = Object.values(PLACES).flatMap(p => [...p.calm, ...p.hot, ...p.drop]); assert.equal(new Set(all).size, all.length)
})
test('lagu dari pemain: nama berkas dikenali dan dirapikan', () => {
  for (const [raw, file] of [['Britney Spears - ...Baby One More Time (Official HD Video).mp3', 'one-more-time.mp3'], ['one_more_time.m4a', 'one-more-time.mp3'], ['The Weeknd – Hong Kong (feat. X) [Lyrics].mp3', 'hong-kong.mp3'], ['HeyJude-Remastered.flac', 'hey-jude.mp3'], ['5.17_Show_-_Some_Band_-_Do_I_Wanna_Know_(x).mp3', 'do-i-wanna-know.mp3']]) assert.equal(label(raw).known?.file, file, raw)
  assert.deepEqual(label('Some Band - Blue_Door (Live) [x1].wav'), { known: undefined, name: 'Blue Door', from: 'Some Band', slug: 'blue-door' })
  assert.deepEqual(label('01 - Band - Title.mp3'), { known: undefined, name: 'Title', from: 'Band', slug: 'title' })
  assert.equal(label('Ascend.mp3').slug, 'ascend-2'); assert.equal(label('../../etc/passwd').slug, 'etc-passwd'); assert.equal(label('夜.mp3').slug, 'lagu'); assert.equal(label('').name, 'My song')
})
test('lagu dari pemain: dunianya mengikuti tangga nada, tempo, dan kepadatan', () => {
  const minor = [0, 3, 5, 7, 10], major = [0, 2, 4, 7, 9]; for (const steps of [minor, major]) for (const bpm of [90, 130]) for (const l of [.5, .7, .95]) assert.ok(PLACES[suit({ steps, bpm, loud: [l] })])
  assert.equal(suit({ steps: major, bpm: 80, loud: [.5] }), 'lentera'); assert.equal(suit({ steps: minor, bpm: 130, loud: [.6] }), 'terowongan'); assert.ok(PLACES[suit({})])
})
