// Uji alur di Chrome sungguhan. Kamera diganti kanvas berisi tangan 3D; pelacak, menu, dan lagu asli.
// Pakai: npm run dev, lalu: node tests/alur.mjs <folder hasil> [menu|main|gerak|privasi|gagal|perangkat]
import { chromium } from 'playwright-core'
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const [out = 'hasil', part = 'menu'] = process.argv.slice(2); mkdirSync(out, { recursive: true })
const url = 'http://127.0.0.1:4195/'
const args = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required']
if (part === 'perangkat') args.push('--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${process.argv[4]}`)
const browser = await chromium.launch({ channel: 'chrome', args })
const context = await browser.newContext({ viewport: { width: 1440, height: 810 }, reducedMotion: process.env.TENANG ? 'reduce' : 'no-preference' })
const page = await context.newPage()
const problems = [], outside = []
page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(m.text().slice(0, 200)) })
page.on('pageerror', e => problems.push('EXC ' + e.message))
page.on('request', r => { if (!/^(http:\/\/127\.0\.0\.1:4195|data:|blob:)/.test(r.url())) outside.push(r.url()) })
const state = () => page.evaluate(() => window.tebas?.())
const until = (f, arg, ms = 8000) => page.waitForFunction(f, arg, { timeout: ms, polling: 30 }).catch(async e => { await shot('gagal'); console.log('KEADAAN', JSON.stringify(await state()), problems); throw e })
const shot = n => page.screenshot({ path: `${out}/${n}.png` })
const ok = t => console.log('LOLOS', t)

if (['menu', 'main', 'gerak', 'privasi'].includes(part)) {
  const sprites = [0, 1, 2, 3].map(i => 'data:image/png;base64,' + readFileSync(new URL(`tangan/${i}.png`, import.meta.url)).toString('base64'))
  await page.addInitScript(([sprites, mirror]) => {
    const hand = window.fake = { x: 320, y: 270, k: 0, show: false, size: 400, r: 0 }
    const load = Promise.all(sprites.map(src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src })))
    navigator.mediaDevices.getUserMedia = async () => {
      const img = await load, c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d')
      setInterval(() => {
        // Pemain patuh: saat diminta, tangannya menyapu ke kanan-nya sendiri.
        if (window.tebas?.().state === 'arah' && !hand.stay) { hand.sweep ??= performance.now(); const q = performance.now() - hand.sweep; if (q > 500) hand.x = 320 - Math.min(1, (q - 500) / 250) * 170 } else if (hand.sweep) { hand.sweep = null; hand.x = 320 }
        g.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? 640 : 0, 0)
        const b = g.createLinearGradient(0, 0, 640, 480); b.addColorStop(0, '#77705f'); b.addColorStop(1, '#2c3138'); g.fillStyle = b; g.fillRect(0, 0, 640, 480)
        g.fillStyle = '#3d4650'; g.fillRect(60, 60, 150, 210); g.fillStyle = '#8b8372'; g.fillRect(470, 200, 120, 280)
        if (!hand.show) return; const wy = hand.size * .3; g.save(); g.translate(hand.x, hand.y + wy); g.rotate(hand.r * Math.PI / 180); g.drawImage(img[hand.k], -hand.size / 2, -hand.size / 2 - wy, hand.size, hand.size); g.restore()
      }, 1000 / 30)
      const s = c.captureStream(30); window.fakeTrack = s.getVideoTracks()[0]; Object.defineProperty(fakeTrack, 'label', { value: 'Kamera uji' }); return s
    }
  }, [sprites, !!process.env.CERMIN])
}
if (part === 'gagal') await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('x', window.failAs ?? 'NotAllowedError') } })

await page.goto(url, { waitUntil: 'commit' }); await until(() => window.tebas, null, 12000)
const fake = v => page.evaluate(v => Object.assign(window.fake, v), v)
const wait = ms => page.waitForTimeout(ms)
// Arahkan kursor ke sebuah pilihan dengan menggerakkan tangan, seperti pemain: lihat kursor, koreksi.
async function aim(i) {
  await until(() => tebas().ready)
  for (let n = 0; n < 16; n++) {
    const s = await state(); if (!s.hand) { await wait(120); continue } const r = s.rects[i], dx = (r.left + r.right) / 2 - s.cursor.x, dy = (r.top + r.bottom) / 2 - s.cursor.y
    if (s.focus === i && Math.abs(dy) < 34 && Math.abs(dx) < 260) return
    await page.evaluate(([dx, dy]) => { fake.x -= dx / innerWidth * .5 * 640 * .8; fake.y += dy / innerHeight * .5 * 480 * .8 }, [dx, dy]); await wait(260)
  }
  throw new Error(`tidak sampai ke pilihan ${i}: ${JSON.stringify(await state())}`)
}
// Menutup tangan = OK, seperti di rekaman pemain: dua jari melipat dalam dua gambar kamera.
async function close() { for (const k of [2, 3, 3, 3]) { await fake({ k }); await wait(45) } if (process.env.RINCI) for (let i = 0; i < 6; i++) { await wait(60); const s = await state(); console.log('  tutup', s.hand, s.ratio.toFixed(2), s.closed, s.page, s.focus) } }
async function open() { for (const k of [2, 1]) { await fake({ k }); await wait(45) } await wait(150) }

const enter = async () => {
  await page.click('#open'); await until(() => tebas().state === 'cari', null, 45000)
}
if (part === 'menu') {
  await wait(600); await shot('1-gelap'); assert.ok(await page.evaluate(() => document.body.hasAttribute('data-quiet') || !tebas().song.paused)); await page.mouse.click(700, 500); await until(() => !tebas().song.paused && tebas().song.at > .2); assert.equal((await state()).state, 'tutup'); assert.ok(!await page.evaluate(() => document.body.hasAttribute('data-quiet'))); ok('klik di mana saja: lagu bunyi di layar masuk, kamera belum nyala')
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Escape'); assert.equal((await state()).state, 'tutup'); ok('tanpa kamera tetap di layar masuk')
  await enter(); await wait(700); assert.equal((await state()).state, 'cari'); ok('kamera nyala tanpa tangan: belum masuk')
  await fake({ show: true, k: 3 }); await wait(1200); assert.equal((await state()).state, 'cari'); ok('tangan mengepal: belum masuk')
  await fake({ k: 0 }); await until(() => tebas().hold > 450); await shot('2-tahan')
  await fake({ stay: true }); await until(() => tebas().state === 'arah'); await wait(900); await shot('2b-sapu'); assert.equal((await state()).state, 'arah'); await fake({ stay: false })
  await until(() => tebas().state === 'masuk'); assert.equal((await state()).flip, !!process.env.CERMIN); ok('sapuan ke kanan: arah kamera dikenali'); for (const n of ['3a', '3b', '3c', '3d', '3e']) { await shot(n); await wait(40) } ok('telapak ditahan: masuk')
  await until(() => tebas().ready); await fake({ k: 1 }); await wait(700); await shot('6-menu')
  let s = await state(); if (s.song.name) { assert.ok(!s.song.paused && s.song.at > 44 && s.song.at < 54, JSON.stringify(s.song)); ok(`lagu mulai di drop (${s.song.at.toFixed(1)} s)`) }
  await page.mouse.move(1000, 300); await page.mouse.click(1000, 300); await wait(200); assert.equal((await state()).page, 'utama'); ok('mouse tidak mengendalikan menu')
  await aim(1); await shot('6b-pindah'); await aim(2); await close(); for (const n of ['7a', '7b', '7c', '7d']) await shot(n); await until(() => tebas().page === 'lagu'); ok('menutup tangan membuka Songs, sekali saja'); await open(); await wait(400); await shot('8-lagu')
  if (s.song.name) { await aim(1); await close(); await until(() => tebas().song.name === 'Watson' && !tebas().song.paused); await open(); ok('ganti lagu dengan jari') }
  await aim(s.song.name ? 2 : 0); await close(); await until(() => tebas().page === 'utama'); await open(); ok('kembali')
  await aim(3); await close(); await until(() => tebas().page === 'atur'); await open()
  const reach = () => page.evaluate(() => JSON.parse(localStorage.tebas ?? '{}').reach); await aim(0); await close(); await open(); assert.equal(await reach(), 'lebar'); ok('ubah jangkauan tersimpan'); await shot('9-atur')
  { const a = (await state()).cursor.x; await fake({ x: (await page.evaluate(() => fake.x)) - 40 }); await wait(500); assert.ok((await state()).cursor.x > a + 60); ok('tangan ke kanan pemain: kursor ke kanan') }
  await fake({ x: 320, y: 270, k: 0 }); await until(() => tebas().held > 450); await shot('9b-kembali'); await until(() => tebas().page === 'utama'); await wait(1500); assert.equal((await state()).page, 'utama'); await fake({ k: 1 }); ok('telapak ditahan: kembali, sekali saja')
  await fake({ show: false }); await wait(700); assert.equal((await state()).state, 'masuk'); ok('tangan hilang: tetap di menu')
  await fake({ show: true, x: 320, y: 270 }); await until(() => tebas().hand, null, 3000); ok('tangan kembali terbaca')
  await page.evaluate(() => { fakeTrack.stop(); fakeTrack.dispatchEvent(new Event('ended')) }); await wait(300)
  assert.equal((await state()).state, 'tutup'); ok('kamera putus: kembali ke layar masuk')
  await fake({ k: 0 }); await page.click('#open'); await until(() => { if (tebas().state === 'arah') window.asked = true; return tebas().state === 'masuk' && tebas().ready }, null, 15000); assert.ok(!await page.evaluate(() => window.asked)); ok('kamera yang sudah dikenal: tidak ditanya lagi'); await fake({ k: 1 }); await wait(700); await aim(4); await close(); await until(() => tebas().state === 'tutup')
  assert.ok(await page.evaluate(() => fakeTrack.readyState === 'ended' && document.getElementById('video').srcObject === null)); ok('Quit mematikan kamera')
}
if (part === 'main') {
  await fake({ show: true }); await enter(); await until(() => tebas().state === 'masuk' && tebas().ready, null, 15000); await fake({ k: 1 }); await wait(300)
  // Kata-kata uji, bukan lirik lagu mana pun.
  await page.evaluate(() => kata('[00:35.00]one two three four five\n[00:37.20]paper city never sleeps tonight\n[00:40.20]cut\n[00:41.50]<00:41.50>six <00:41.80>seven <00:42.10>eight\n[00:46.00]blue rain over the wire\n[00:49.00]hold the line and let it go'))
  await aim(0); await close(); await until(() => tebas().game?.stage === 'latih', null, 15000); await open(); await wait(150); await shot('t1'); ok('Play membuka tutorial dulu')
  // Pemain otomatis: menggerakkan gambar tangan di depan kamera palsu, lewat pelacak yang sebenarnya.
  await page.evaluate(() => {
    let hold = 0, c0 = null, fisted = 0; window.robot = { on: true }; const pos = { x: 0, y: 0 }
    setInterval(() => {
      if (!robot.on) return; const s = berikut(), now = performance.now(); if (!s.home) return
      if (s.stage === 'latih' && s.kind === 'palm') { fake.k = 0; return }
      if (s.stage === 'latih' && s.kind === 'fist') { fisted ||= now; fake.k = now - fisted < 900 ? 1 : now - fisted < 960 ? 2 : 3; return } if (fake.k !== 1) fake.k = 1
      c0 ??= { x: s.at[0] * 480 - fake.x, y: s.at[1] * 480 - fake.y }
      // Tengah bilah dibawa ke (x,y). Bilah berdiri tegak, jadi tengahnya sekitar setengah satuan di atas buku jari.
const put = (x, y) => { fake.x = Math.max(130, Math.min(510, (s.home[0] - x * s.size / .8) * 480 - c0.x)); fake.y = Math.max(200, Math.min(330, (s.home[1] - (y + .1) * s.size / .8) * 480 - c0.y)) }
      const n = s.notes?.[0]; if (!n) { put(pos.x *= .97, pos.y *= .97); return }
      const a = (n.d ?? 0) * Math.PI / 180, c = Math.cos(a), v = Math.sin(a); let dt
      if (n.wait) { if (!hold) hold = now + 1300; dt = (now - hold) / 1000; if (dt > .5) hold = 0 } else { hold = 0; dt = s.time - n.t }
      if (dt < -.12) { const k = n.big && dt > -3 ? .3 : Math.min(1, .016 / Math.max(.016, -.12 - dt) * 2.2); pos.x += (n.x - c * .75 - pos.x) * k; pos.y += (n.y - v * .75 - pos.y) * k }
      else if (dt < .13) { pos.x = n.x + c * dt / .12 * .75; pos.y = n.y + v * dt / .12 * .75 }
      put(pos.x, pos.y)
    }, 8)
  })
  const seen = new Set(); for (let i = 0; i < 400; i++) { const s = await state(); if (process.env.RINCI && i % 5 === 0) console.log(s.mode, s.game?.stage, s.game?.kind, s.hand, s.blade?.map(v => +v.toFixed(2)).join(' '), JSON.stringify(s.game?.count)); if (s.game?.stage === 'lagu') break; if (s.game?.stage === 'latih' && !seen.has(s.game.lesson)) { seen.add(s.game.lesson); await wait(520); await shot('t-' + s.game.kind + s.game.lesson) } await wait(80) }
  assert.equal((await state()).game.stage, 'lagu'); assert.equal(seen.size, 7); ok('tujuh langkah tutorial selesai, lagu mulai'); await wait(3300); await shot('m1-judul')
  await page.evaluate(() => lompat(34)); await until(() => tebas().game.time > 36.4); await shot('m2-lirik'); assert.ok(await page.evaluate(() => document.querySelectorAll('#lyric .on').length > 2)); ok('kata lirik muncul mengikuti waktu lagu'); await until(() => tebas().game.time > 39.3); await shot('m2b-lirik'); await until(() => tebas().game.time > 42.6); await shot('m3-tahan')
  await until(() => tebas().game.time > 44.25); await shot('m4-terbelah'); await until(() => tebas().game.time > 47.6); await shot('m5-reff'); await until(() => tebas().game.time > 50.6); await shot('m5b')
  let s = await state(); console.log('MAIN', JSON.stringify(s.game)); console.log('UKUR', JSON.stringify({ layar: s.frame, gang: s.draw, gambar: s.calls, segitiga: s.tris, skala: s.scale, jeda: s.longest, pelacak: s.tracker }))
  const c = s.game.count, hit = c.pas + c.bagus + c.kena; assert.ok(hit >= 7 && hit / (hit + c.arah + c.lewat) > .7, JSON.stringify(c)); ok(`tebasan terbaca: ${hit} kena, ${c.arah} salah arah, ${c.lewat} lewat`)
  await page.evaluate(() => { robot.on = false }); await fake({ x: 320, y: 270, k: 0 }); await until(() => tebas().held > 450); await shot('m5c-tahan'); await until(() => tebas().mode === 'jeda', null, 4000); ok('telapak ditahan: jeda'); await wait(1300); assert.equal((await state()).mode, 'jeda')
  await fake({ k: 1 }); await wait(400); await aim(0); await close(); await until(() => tebas().mode === 'main'); await open(); await wait(500)
  await fake({ show: false }); await until(() => tebas().mode === 'jeda', null, 6000); const paused = await state(); await wait(900); await shot('m6-jeda'); assert.equal((await state()).game.score, paused.game.score); ok('tangan hilang: lagu berhenti sendiri')
  await fake({ show: true, x: 320, y: 270, k: 1 }); await wait(400); await aim(0); await close(); await until(() => tebas().mode === 'main'); await open(); await wait(500); s = await state(); assert.ok(s.game.time > paused.game.time - 4 && s.game.score >= paused.game.score); ok('lanjut dari tempat yang sama')
  await page.evaluate(() => { robot.on = true; lompat(143) }); await until(() => tebas().mode === 'hasil', null, 12000); await wait(2400); await shot('m7-hasil'); ok('sampai skor akhir')
  s = await state(); assert.equal(await page.textContent('#total'), s.game.score.toLocaleString('en')); assert.ok(await page.evaluate(() => { const p = JSON.parse(localStorage.tebas); return p.tutor === 2 && p.bestEasy > 0 && Number.isFinite(p.delay) })); ok('rekor dan jeda kamera tersimpan')
  await page.evaluate(() => { robot.on = false }); await fake({ x: 320, y: 270, k: 1 }); await wait(300); await aim(1); await close(); await until(() => tebas().page === 'utama' && tebas().mode === 'menu'); await wait(600); await shot('m8-menu'); ok('kembali ke menu')
}
// Seberapa halus dan seberapa telat kursor, dibanding tangan yang bergerak mulus di depan kamera palsu.
if (part === 'gerak') {
  await fake({ show: true }); await enter(); await until(() => tebas().state === 'masuk' && tebas().ready, null, 15000); await fake({ k: 1 }); await wait(1500)
  const m = await page.evaluate(() => new Promise(done => {
    const out = [], t0 = performance.now(); const f = () => { const t = performance.now() - t0; fake.x = 320 + 75 * Math.sin(t / 1000 * 3.2); const s = document.getElementById('cursor').style.transform; if (t > 700) out.push([t, parseFloat(s.slice(10))]); t < 9000 ? requestAnimationFrame(f) : done(out) }; f()
  }))
  const amp = 75 / 320 * 1440, path = t => -amp * Math.sin(t / 1000 * 3.2), mean = m.reduce((s, [, x]) => s + x, 0) / m.length; let best = [1e9, 0]
  for (let lag = -40; lag <= 220; lag += 2) { const e = Math.sqrt(m.reduce((s, [t, x]) => s + (x - mean - path(t - lag)) ** 2, 0) / m.length); if (e < best[0]) best = [e, lag] }
  const still = m.filter(([, x], i) => i && Math.abs(x - m[i - 1][1]) < .05).length / m.length, steps = m.slice(1).map(([t, x], i) => Math.abs((x - m[i][1]) / (t - m[i][0]) - (path(t) - path(m[i][0])) / (t - m[i][0]))).sort((a, b) => a - b)
  const s = await state(); console.log('GERAK', JSON.stringify({ telat_ms: best[1], galat_px: +best[0].toFixed(1), gambar_tanpa_gerak: +(still * 100).toFixed(1) + '%', selisih_laju_p95_px_per_ms: +steps[Math.floor(steps.length * .95)].toFixed(2) })); console.log('UKUR', JSON.stringify({ layar: s.frame, gang: s.draw, skala: s.scale, pelacak: s.tracker }))
  assert.ok(best[1] < 110 && still < .1); ok('kursor halus dan tidak tertinggal jauh')
}
// Pustaka pelacak mengirim statistik setiap 60 detik, jadi uji privasi harus lebih lama dari itu.
if (part === 'privasi') { await fake({ show: true }); await enter(); await until(() => tebas().tracker.frames > 30, null, 15000); await wait(66000); assert.ok((await state()).tracker.frames > 900); ok('pelacak jalan 66 detik') }
if (part === 'gagal') {
  for (const name of ['NotAllowedError', 'NotFoundError', 'NotReadableError']) {
    await page.evaluate(n => { window.failAs = n }, name); await page.click('#open'); await until(() => tebas().state === 'tutup' && document.body.hasAttribute('data-error'), null, 12000)
    await page.keyboard.press('Enter'); await wait(100); console.log(name, '->', await page.textContent('#step')); assert.equal((await state()).state, 'tutup')
    assert.ok(await page.isVisible('#open'))
  }
  await shot('ditolak'); ok('semua kegagalan kamera tetap di layar masuk dengan alasan')
}
if (part === 'perangkat') {
  await page.click('#open'); await until(() => tebas().state === 'arah' || tebas().state === 'masuk', null, 30000); ok('jalur kamera browser yang asli sampai ke menu')
  await wait(2500); console.log('UKUR', JSON.stringify((await state()).tracker))
}
assert.deepEqual(outside, []); ok('tidak ada permintaan ke luar komputer')
console.log('GPU', await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) }))
console.log(problems.length ? 'MASALAH CONSOLE\n' + [...new Set(problems)].join('\n') : 'console bersih')
await browser.close()
