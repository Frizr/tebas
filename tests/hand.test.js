import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { Fist, Aim, Palm, Swipe, Sword, edge, openness, tip, toScreen, nearest, isOpenPalm, REACH } from '../src/hand.js'
import { Judge } from '../src/judge.js'
import { OPEN, TWO, FIST, swingPose } from '../src/pose.js'

// Pose layar menjadi titik kamera (belum dicerminkan).
const cam = (pose, x = .5, y = .5, size = .22) => pose.map(([a, b]) => ({ x: x - a * size, y: y + b * size }))
// Titik tangan pemain dari videonya sendiri, 30 per detik. Berkasnya milik pribadi dan tidak ikut repo; tanpa itu tiga tes rekaman dilewati.
const record = new URL('gerakan-pemain.json', import.meta.url), skip = existsSync(record) ? false : 'rekaman pribadi tidak ada', take = skip ? { frames: [] } : JSON.parse(readFileSync(record)), real = take.frames.map(f => f && Array.from({ length: 21 }, (_, i) => ({ x: f[i * 2], y: f[i * 2 + 1] })))

test('menutup tangan memilih sekali, dan harus dibuka dulu', () => {
  const f = new Fist(); let t = 0; const at = r => f.update(r, t += 33)
  assert.equal([.8, .8, .8, .8].some(at), false, 'datang sudah mengepal: tidak memilih')
  at(1.3); assert.deepEqual([.8, .8, .8, .8].map(at).filter(Boolean).length, 1)
  assert.equal([1.05, .9, .9, .9].some(at), false, 'belum dibuka penuh: tidak mengulang')
  at(1.3); assert.equal(at(.9), false, 'pendek satu gambar saja belum dihitung'); assert.equal(at(1.3), false)
})
test('kepalan pemain di rekaman aslinya terbaca semua, tanpa pilihan palsu di antaranya', { skip }, () => {
  const f = new Fist(), oks = []; real.forEach((p, i) => { if (p && f.update(openness(p, take.aspect), i * 1000 / 30)) oks.push(i / 30) })
  // Kepalan yang terlihat di video sebelum bagian menebas, ditambah dua di akhir.
  for (const want of [1.5, 2.3, 3.1, 8.5, 9.2, 9.8, 24.8, 25.3]) assert.ok(oks.some(t => Math.abs(t - want) < .2), `kepalan di ${want} s`)
  assert.equal(oks.filter(t => t > 6 && t < 12).length, 3)
})
test('tebasan pemain di rekaman aslinya: minimal 85% terbaca di lima letak kotak', { skip }, () => {
  const pos = i => { const t = tip(real[i], take.aspect); return [-t.x * take.aspect, -t.y] }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), cuts = []
  for (let i = 330; i < real.length - 30; i++) {
    if (!real[i] || !real[i - 1]) continue
    let j = i; while (real[j] && real[j - 1] && far(pos(j), pos(j - 1)) * 30 > 1.5) j++
    if (j > i) { const a = pos(i - 1), b = pos(j - 1); if (far(a, b) > .3) cuts.push([i - 1, j - 1, Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI]); i = j }
  }
  assert.ok(cuts.length >= 15); let hit = 0, all = 0
  for (const [x, y] of [[0, 0], [.42, .16], [-.42, .16], [.42, -.16], [-.42, -.16]]) for (const [from, to, d] of cuts) {
    const t = (from + to) / 60, j = new Judge([{ t, x, y, d: Math.round(d / 45) * 45 }], { learn: false }), s = new Sword(); let got = false
    for (let i = Math.max(0, from - 60); i < to + 10; i++) if (real[i]) { const p = edge(s.read(real[i], take.aspect, i * 1000 / 30)); if (i < from - 1) j.last = p.map(q => ({ ...q, time: i / 30 })); else got ||= j.swing(p, i / 30).length > 0 }
    all++; hit += got
  }
  assert.ok(hit / all > .85, `${hit}/${all}`)
})
test('bilah mengikuti dua jari: memutar pergelangan memindahkan ujungnya, bukan pangkalnya', () => {
  const s = new Sword(), up = s.read(cam(TWO), 1, 0), side = s.read(cam(swingPose(TWO, 70)), 1, 33)
  assert.ok(up[3] > .9 && Math.abs(up[2]) < .5, 'jari ke atas, bilah ke atas'); assert.ok(side[2] > .8, 'tangan diputar ke kanan layar, bilah ke kanan')
  const near = new Sword().read(cam(TWO, .5, .5, .4), 1, 0), far = new Sword().read(cam(TWO, .2, .7, .12), 1, 0)
  near.forEach((v, i) => assert.ok(Math.abs(v - far[i]) < 1e-6, 'jarak dan letak duduk tidak mengubah bilah'))
})
test('telapak terbuka dikenali; dua jari dan kepalan tidak', () => {
  assert.equal(isOpenPalm(cam(OPEN), 1), true); assert.equal(isOpenPalm(cam(TWO), 1), false); assert.equal(isOpenPalm(cam(FIST), 1), false)
  assert.ok(openness(cam(TWO), 1) > 1.2 && openness(cam(FIST), 1) < 1)
})
test('kursor dicerminkan dan dibatasi layar', () => {
  assert.ok(toScreen({ x: .3, y: .45 }).x > .5); assert.deepEqual(toScreen({ x: 0, y: 1 }), { x: 1, y: 1 }); assert.deepEqual(toScreen({ x: 1, y: 0 }), { x: 0, y: 0 })
  assert.ok(toScreen({ x: .4, y: .45 }, REACH.dekat).x > toScreen({ x: .4, y: .45 }, REACH.lebar).x)
})
test('pilihan terdekat menempel', () => {
  const r = [0, 100].map(top => ({ left: 0, right: 100, top, bottom: top + 80 }))
  assert.equal(nearest(r, 50, 88, 0), 0); assert.equal(nearest(r, 50, 92, 0), 0); assert.equal(nearest(r, 50, 130, 0), 1); assert.equal(nearest(r, 900, 150, -1), 1); assert.equal(nearest([], 0, 0), -1)
})
test('menutup tangan tidak menggeser pilihan, walau ujung jari ikut turun', () => {
  const rows = [0, 1, 2, 3, 4].map(i => ({ left: 750, right: 1440, top: 113 + i * 113, bottom: 226 + i * 113 }))
  for (const gap of [33, 66]) for (const from of [150, 185]) {
    const f = new Fist(), aim = new Aim(); let focus = 0, chosen = -1, t = 0
    const step = k => { t += gap; const ratio = 1.34 - k * .5, hit = f.update(ratio, t), free = aim.free(ratio, t); if (free && !f.closed) focus = nearest(rows, 900, from + 330 * k, focus); if (hit) chosen = focus }
    for (let i = 0; i < 10; i++) step(0)
    for (let ms = 0; ms <= 130; ms += gap) step(Math.min(1, ms / 110)); step(1); step(1)
    assert.equal(chosen, 0, `${gap} ms dari ${from}`)
  }
})
test('telapak yang ditahan diam menekan sekali; bergerak, dua jari, atau belum ditutup dulu tidak', () => {
  const run = (palm, pose, ms, dx = 0) => { let n = 0; for (let k = 0; k < ms; k += 33) { run.x = (run.x ?? .5) + dx; if (palm.update(cam(pose, run.x), 1, run.t = (run.t ?? 1000) + 33)) n++ } return n }
  const p = new Palm(); assert.equal(run(p, OPEN, 2500), 0, 'tangan sudah terbuka sejak layar sebelumnya')
  run(p, TWO, 200); assert.equal(run(p, OPEN, 700), 0); assert.equal(run(p, OPEN, 3000), 1)
  run(p, FIST, 200); assert.equal(run(p, TWO, 3000), 0)
  run(p, TWO, 200); let n = 0; for (let i = 0; i < 12; i++) n += run(p, OPEN, 300, i % 2 ? .03 : -.03); assert.equal(n, 0, 'menebas dengan tangan terbuka tidak menjeda')
})
test('rekaman pemain: menebas dan mengepal tidak pernah terbaca sebagai jeda', { skip }, () => {
  const p = new Palm(); let n = 0, most = 0; real.forEach((f, i) => { if (f) { n += p.update(f, take.aspect, i * 1000 / 30); most = Math.max(most, p.amount) } }); assert.equal(n, 0); assert.ok(most < .5, `${most}`)
})
test('geser ke samping memberi arah di gambar kamera; kembali ke tengah, ancang-ancang, dan naik turun tidak', () => {
  const run = (xs, y = .5, gap = 33) => { const s = new Swipe(); return xs.map((x, i) => s.update(cam(OPEN, x, i ? y : .5), 1, i * gap)).find(Boolean) ?? 0 }
  for (const gap of [33, 100]) { assert.equal(run([.5, .4, .25, .2, .2, .2, .2], .5, gap), -1); assert.equal(run([.5, .6, .75, .8, .8, .8, .8], .5, gap), 1) }
  assert.equal(run([.5, .56, .6, .45, .3, .2, .2, .2, .2]), -1, 'ancang-ancang ke arah lain')
  assert.equal(run([.5, .2, .5, .5, .5, .5, .5]), 0, 'terlewat lalu kembali: belum ada jawaban, bukan jawaban terbalik')
  assert.equal(run([.5, .2, .2], .5, 500), -1, 'tangan hilang selama sapuan'); assert.equal(run([.5, .5, .5, .5, .5], .9), 0)
})
