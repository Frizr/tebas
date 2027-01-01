// Robot memilih lagu dari menu dan memainkannya lewat halaman HP sungguhan.
// node tests/hp-lagu.mjs <folder gambar> [nomor lagu 0..10] [easy|normal|hard] [penuh]
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MID, CELL } from '../hp/nilai.js'
import { SONGS } from '../hp/tempat.js'
import { ok, open, wait } from './hp-robot.mjs'
const [, , out = 'hp-gambar', song = '0', level = 'normal', long] = process.argv, which = +song, full = long === 'penuh', { name: NAME, place: PLACE, file, bebas } = SONGS[which], MAP = JSON.parse(readFileSync(new URL(`../hp/peta/${file.replace('.mp3', '.json')}`, import.meta.url))), LV = level[0].toUpperCase() + level.slice(1)
const r = await open(out), { pc, hp, S, until, shot } = r
try {
  for (const f of ['lagu/in-love.mp3', 'lagu/daftar.json', 'layar.js']) assert.notEqual((await hp.context().request.get(r.link + f)).status(), 200); ok('lagu tidak bisa diambil lewat pintu Wi-Fi')
  await r.join(); await until(pc, () => uji().scene === 'menu' && uji().open); await wait(300); await shot('m1-menu')
  await r.pick('Play'); if (bebas) { await r.pick('Free tracks'); await until(pc, () => uji().page === 'bebas') } await r.aim(NAME); await until(pc, p => uji().place === p, PLACE); await wait(1500); await shot('m1b-lagu'); ok(`menyorot lagu membuka tempatnya: ${PLACE}`); await r.pick(NAME); await until(pc, () => uji().page === 'level'); await r.pick(LV); await until(pc, () => ['muat', 'main'].includes(uji().scene)); await wait(500)
  // Perintah robot kadang dihitung Chrome sebagai klik, jadi musik bisa sudah boleh bunyi sebelum diklik.
  if ((await S()).sound === 'running') ok('pilih lagu dan level dengan ayunan (musik sudah menyala)'); else { await shot('m2-klik'); assert.equal((await S()).game ?? null, null); ok('pilih lagu dan level dengan ayunan; tanpa suara, layar minta satu klik') }
  await pc.mouse.click(300, 760); await until(pc, () => uji().scene === 'main', null, 20000); ok('satu klik: lagu mulai'); await r.shakes()
  // Rencana ayunan dari ketukan berikutnya, dikirim ke HP lebih dulu.
  const known = new Set(), sent = new Map(); let on = true
  const robot = (async () => { while (on) {
    const g = await pc.evaluate(() => { const g = uji().game; return uji().scene === 'main' && g ? { now: performance.timeOrigin + performance.now(), time: g.time, notes: g.notes } : null }).catch(() => null)
    if (g) for (const t of new Set(g.notes.map(n => n.t))) {
      if (t - g.time > .85 || t - g.time < .12 || known.has(t)) continue; known.add(t)
      const set = g.notes.filter(n => n.t === t), T = g.now + (t - g.time) * 1000, x = set.reduce((s, n) => s + n.lane, 0) / set.length * CELL[0], y = set[0].big ? 1.05 : MID + set.reduce((s, n) => s + n.row, 0) / set.length * CELL[1], flat = set[0].dir % 180 === 0
      const keys = r.stroke(T, x, y, set[0].dir, set.length > 2 ? 52 : flat ? 30 : 27, 85), last = sent.last ?? 0; sent.last = T + 85; if (keys[0][0] < last) keys[0][0] = last + 12
      sent.set(t, Math.round(keys[0][0] - await hp.evaluate(k => { window.add(k); return performance.timeOrigin + performance.now() }, keys)))
    }
    await wait(50)
  } })()
  const jump = async t => { known.clear(); await r.rest(); await pc.evaluate(t => lompat(t), t) }, hits = c => c.perfect + c.great + c.good
  await until(pc, () => { const c = uji().game.count; return c.perfect + c.great + c.good >= 4 }, null, 22000); await until(pc, () => uji().game.time > 10.6); await shot('m4-main'); await until(pc, () => uji().words > 0, null, 9000); ok('kata lirik muncul mengikuti lagu')
  const felt = await r.shakes(), g4 = (await S()).game; console.log('getar', JSON.stringify(felt.slice(0, 8))); assert.ok(felt.filter(p => p[0] === 240 || p[0] === 180).length >= hits(g4.count) - 1, 'getar kena'); ok('HP bergetar kuat di setiap balok yang kena')
  const drop = MAP.drops[0]
  if (!full) await jump(drop - 6)
  await until(pc, t => uji().game?.time > t - .5, drop, full ? 200000 : 12000); await shot('m5-besar'); await until(pc, t => uji().game?.time > t + .3, drop); await shot('m6-belah'); await wait(2500); await shot('m7-ramai'); await wait(1130); await shot('m7b'); await wait(1370); await shot('m7c')
  if (!full) {
    await wait(5000); await hp.waitForSelector('#pause:not([hidden])'); await shot('h4-main', hp); await hp.tap('#pause'); await until(pc, () => uji().scene === 'jeda'); const p = (await S()).game; await r.rest(); await wait(900); await shot('m8-jeda'); assert.equal((await S()).game.time, p.time); assert.equal((await S()).set, 1); assert.equal((await S()).focus, 0, 'jeda mulai dari Resume'); ok('tombol Pause di HP menghentikan lagu, tidak menggeser arah')
    await r.pick('Resume'); await until(pc, () => uji().scene === 'main'); known.clear(); await wait(300); const q = (await S()).game; assert.ok(q.time < p.time && q.time > p.time - 3.5 && q.total >= p.total); ok('Resume: mundur sebentar, skor tetap')
    await wait(3000); await jump((await S()).game.end - 4)
  }
  await until(pc, () => uji().scene === 'hasil', null, 200000); assert.equal(await pc.textContent('#judul'), 'Score'); on = false; await robot; await r.rest(); await wait(1100); await shot('m9-hasil'); const s = await S(), c = s.game.count, all = hits(c) + c.wrong + c.miss
  console.log('UKUR', JSON.stringify({ lagu: NAME, tempat: s.place, tenaga: s.energy, telat_suara: s.late, skor: s.game.total, hitungan: c, geser: +s.game.offset.toFixed(3), layar: s.pace, skala: s.ratio, umur_data: s.age, gambar: s.calls, benda: s.pieces }))
  if (s.jumps.length) console.log('jam meloncat [detik, ms, berturut]', JSON.stringify(s.jumps.slice(-12)))
  // Ayunan yang terkirim kurang dari 100 ms sebelum mulai = robotnya terlambat (laptop macet), bukan gamenya.
  if (c.miss || c.wrong) console.log('lewat', JSON.stringify(s.game.missed.slice(0, 14).map(m => [...m, sent.get(m[0]) ?? 'tidak terkirim'])))
  assert.ok(hits(c) / all > .9, `kena ${hits(c)} dari ${all}, salah arah ${c.wrong}`); assert.ok((c.perfect + c.great) / hits(c) > .8, 'ketepatan'); assert.ok(Math.abs(s.game.offset) < .07, `geser ${s.game.offset}`); ok(`${hits(c)} dari ${all} balok kena`)
  await r.pick('Songs'); await until(pc, p => uji().page === p, bebas ? 'bebas' : 'lagu'); await r.pick(NAME); await until(pc, () => uji().page === 'level'); await wait(800); await shot('m10-level'); assert.match(await pc.textContent('#items'), /Best [\d,]+/); ok('kembali ke pilihan lagu, rekor tercatat')
  assert.deepEqual(r.outside, []); assert.deepEqual(r.bad, []); ok('tidak ada permintaan keluar, console bersih')
} catch (e) { await r.fail(e) } finally { await r.b.close(); process.exit(process.exitCode ?? 0) }
