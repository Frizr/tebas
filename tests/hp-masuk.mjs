// Memasukkan lagu sendiri. Memakai salinan lagu CC0 dengan nama karangan, lalu menghapus semua yang dibuat uji ini.
// node tests/hp-masuk.mjs <folder gambar>
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { HOME, ok, open, wait } from './hp-robot.mjs'
const at = p => new URL(`../${p}`, import.meta.url), out = process.argv[2] ?? 'hp-gambar', extra = at('lagu/tambahan.json'), before = existsSync(extra) ? readFileSync(extra, 'utf8') : null, made = ['lagu/uji-pintu-biru.mp3', 'hp/peta/uji-pintu-biru.json'].map(at)
for (const f of made) if (existsSync(f)) throw new Error(`sudah ada: ${f}`)
const r = await open(out), { pc, S, until, shot } = r, song = `${out}/Band Karangan - Uji Pintu Biru (Official Video).mp3`, junk = `${out}/bukan lagu.mp3`
copyFileSync(at('lagu/flying-temple.mp3'), song); writeFileSync(junk, 'bukan suara')
const box = () => pc.textContent('#masuk'), put = (origin, body) => fetch(HOME + 'lagu/baru?nama=x.mp3', { method: 'PUT', headers: { origin }, body }).then(x => x.status)
try {
  assert.equal(await put('https://jahat.example', 'x'), 403); ok('situs lain tidak bisa memasukkan berkas')
  await r.join(); await until(pc, () => uji().scene === 'menu' && uji().open); await r.pick('Play'); await until(pc, () => uji().page === 'lagu'); await wait(900)
  const s0 = await S(); console.log(s0.items.join(' | ')); for (const n of ['Free tracks', 'Back']) assert.ok(s0.items.includes(n))
  const need = { 'Hey Jude': 'lentera', 'Hong Kong': 'terowongan', '...Baby One More Time': 'lorong' }
  for (const [n, place] of Object.entries(need)) if (!s0.songs.includes(n)) { await r.aim(n); await until(pc, p => uji().place === p, place); await wait(1100); await shot(`m1-${place}`); if (n === 'Hong Kong') { await r.pc.evaluate(() => 0); await r.hp.tap('#ok'); await until(pc, () => !document.querySelector('#masuk').hidden); assert.match(await box(), /drag your song file/); assert.equal((await S()).page, 'lagu') } }
  ok('lagu yang berkasnya belum ada tetap tampil dengan dunianya, dan OK menjelaskan caranya')
  await pc.setInputFiles('#berkas', junk); await until(pc, () => document.querySelector('#masuk').classList.contains('gagal'), null, 30000); console.log(await box()); assert.equal((await S()).songs.length, s0.songs.length); ok('berkas yang bukan lagu ditolak dengan penjelasan')
  const T = Date.now(); await pc.evaluate(async b => { const d = new DataTransfer(); d.items.add(new File([await (await fetch('/lagu/flying-temple.mp3')).arrayBuffer()], b, { type: 'audio/mpeg' })); window.dispatchEvent(new DragEvent('dragover', { dataTransfer: d, cancelable: true })); window.seret = document.body.classList.contains('seret'); window.dispatchEvent(new DragEvent('drop', { dataTransfer: d, cancelable: true })) }, 'Band Karangan - Uji Pintu Biru (Official Video).mp3')
  assert.ok(await pc.evaluate(() => window.seret)); await until(pc, () => document.querySelector('#masuk').classList.contains('jalan')); await wait(300); await shot('m2-proses'); assert.equal(await put('http://127.0.0.1:4196', 'x'), 409)
  await until(pc, () => uji().songs.includes('Uji Pintu Biru'), null, 90000); console.log(`jadi dalam ${((Date.now() - T) / 1000).toFixed(0)} dtk:`, await box()); await until(pc, () => uji().open && uji().items[uji().focus] === 'Uji Pintu Biru'); await wait(900); await shot('m3-masuk'); ok('lagu diseret, petanya dibuat, dan langsung tersorot di daftar')
  const a = JSON.parse(readFileSync(at('hp/peta/flying-temple.json'))), b = JSON.parse(readFileSync(made[1])); console.log('BPM', a.bpm, b.bpm, 'dunia', JSON.parse(readFileSync(extra)).at(-1).place); assert.ok(Math.abs(a.bpm - b.bpm) < .2); assert.ok(b.notes.length > 100)
  await r.pick('Uji Pintu Biru'); await until(pc, () => uji().page === 'level'); await r.pick('Normal'); await wait(300); await pc.mouse.click(300, 760); await until(pc, () => uji().scene === 'main' && uji().game.time > 1, null, 25000); assert.equal(await pc.evaluate(() => uji().game.notes.length > 0), true); await wait(1500); await shot('m4-main'); ok('lagu baru bisa dimainkan')
  await pc.reload(); await until(pc, () => window.uji && uji().songs?.includes('Uji Pintu Biru'), null, 20000); ok('masih ada setelah halaman dimuat ulang')
  const noise = r.bad.filter(m => !/422|409|WebSocket/.test(m)); assert.deepEqual(noise, []); assert.deepEqual(r.outside, []); ok('console bersih')
} catch (e) { await r.fail(e) } finally { for (const f of [...made, song, junk]) rmSync(f, { force: true }); if (before === null) rmSync(extra, { force: true }); else writeFileSync(extra, before); await r.b.close(); process.exit(process.exitCode ?? 0) }
