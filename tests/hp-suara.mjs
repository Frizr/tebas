// Mengukur bunyi permainan tanpa mendengarnya: lagu aslinya dirender bersama tebasan dari petanya sendiri, di ketujuh lagu.
// Yang dijaga: tidak ada puncak terpotong, lagunya tidak ikut mengecil, tebasannya lebih pelan dari lagu, dan jatuhnya tepat di ketukan.
// node tests/hp-suara.mjs   (tidak menyentuh layar atau HP yang sedang dipakai)
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { chart } from '../hp/nilai.js'
import { SONGS } from '../hp/tempat.js'
const b = await chromium.launch({ channel: 'chrome' }), ctx = await b.newContext(); let bad = 0
const one = async ({ file }) => {
  const map = JSON.parse(readFileSync(new URL(`../hp/peta/${file.replace('.mp3', '.json')}`, import.meta.url))), from = map.drops[0] - 2, notes = chart(map, 'hard').filter(n => n.t > from + .3 && n.t < from + 7.5).map(n => ({ t: n.t, big: !!n.big })), p = await ctx.newPage()
  await p.route('**/ukur', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><script type="importmap">{"imports":{}}</script>' })); await p.goto('http://127.0.0.1:4196/ukur')
  const r = await p.evaluate(async ([file, from, notes, map]) => {
    const { Sfx } = await import('/suara.js'), RATE = 48000, LONG = 8, song = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await (await fetch(`/lagu/${file}`)).arrayBuffer())
    const run = async (volume, music, hits, loud = 1) => {
      let seed = 7; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647 // acakan sama di tiap render, supaya bisa dikurangkan
      const real = window.AudioContext, c = new OfflineAudioContext(2, RATE * LONG, RATE); Object.defineProperty(c, 'state', { get: () => 'running' }); c.createMediaElementSource = () => new GainNode(c); window.AudioContext = function () { return c }
      const s = new Sfx(); s.loud = loud; s.volume = volume; s.wake(); window.AudioContext = real; s.gain.gain.value = volume ** 2; s.muffle.frequency.value = 19000; s.tune(map); s.zero = -from
      if (music) { const t = new AudioBufferSourceNode(c, { buffer: song }); t.connect(s.meter); t.start(0, from) }
      // Seperti di permainan: dijadwalkan sekitar 80 ms sebelum ketukannya.
      if (hits) notes.forEach((n, i) => c.suspend(Math.max(.01, n.t - from - .08) + i * 1e-4).then(() => { s.cut({ t: n.t, grade: 'perfect', big: n.big, pan: (i % 3 - 1) * .5 }); c.resume() }))
      return c.startRendering()
    }
    const two = b => [b.getChannelData(0), b.getChannelData(1)], rms = (b, a, z) => { let s = 0; for (const d of two(b)) for (let i = a; i < z; i++) s += d[i] ** 2; return Math.sqrt(s / (2 * (z - a))) }, db = x => +(20 * Math.log10(x)).toFixed(1), peak = b => { let m = 0; for (const d of two(b)) for (const v of d) m = Math.max(m, Math.abs(v)); return +m.toFixed(3) }
    const fx = await run(.6, false, true), only = await run(.6, true, false), all = await run(.6, true, true), top = await run(1, true, true, 1.6), at = t => Math.round((t - from) * RATE)
    const beside = notes.filter(n => !n.big).map(n => rms(fx, at(n.t), at(n.t) + RATE * .09) / rms(only, at(n.t), at(n.t) + RATE * .09)).sort((a, b) => a - b), mid = beside[beside.length >> 1]
    // Seberapa jauh lagunya berubah karena tebasan: (semua - tebasan) dibanding lagu saja.
    let change = 0, whole = 0; for (let k = 0; k < 2; k++) { const A = two(all)[k], F = two(fx)[k], O = two(only)[k]; for (let i = 0; i < A.length; i++) { change += (A[i] - F[i] - O[i]) ** 2; whole += O[i] ** 2 } }
    // Saat bunyi tebasan mulai dibanding ketukannya; pembatas puncak menunda semuanya sama rata 6 ms, jadi dikurangi.
    const starts = notes.filter((n, i) => !i || n.t - notes[i - 1].t > .3).map(n => { const d = fx.getChannelData(0), a = at(n.t) - RATE * .02, top = d.slice(a, a + RATE * .06).reduce((m, v) => Math.max(m, Math.abs(v)), 0); let i = a; while (Math.abs(d[i]) < top * .35) i++; return (i - at(n.t)) / RATE * 1000 - 6 }).sort((a, b) => a - b)
    return { balok: notes.length, puncak: peak(all), puncak_maks: peak(top), tebasan_vs_lagu: db(mid), terkeras: db(beside.at(-1)), lagu_berubah: db(Math.sqrt(change / whole)), mulai_ms: [starts[0], starts[starts.length >> 1], starts.at(-1)].map(v => +v.toFixed(1)) }
  }, [file, from, notes, map]); await p.close()
  console.log(file.padEnd(19), JSON.stringify(r)); assert.ok(r.puncak < 1 && r.puncak_maks < 1, `${file}: puncak terpotong`); assert.ok(r.tebasan_vs_lagu <= -4 && r.tebasan_vs_lagu >= -14, `${file}: tebasan ${r.tebasan_vs_lagu} dB`); assert.ok(r.lagu_berubah < -20, `${file}: lagunya ikut tertekan`); assert.ok(r.mulai_ms.every(v => Math.abs(v) < 6), `${file}: bunyinya tidak di ketukan`)
}
const line = SONGS.filter(s => existsSync(new URL(`../hp/peta/${s.file.replace('.mp3', '.json')}`, import.meta.url))); await Promise.all([1, 2, 3].map(async () => { for (let s; s = line.shift();) await one(s).catch(e => { bad = 1; console.log('GAGAL', e.message.slice(0, 400)) }) }))
if (!bad) console.log('LOLOS bunyi: tidak terpotong, lagu utuh, tebasan di bawah lagu dan tepat di ketukan'); await b.close(); process.exit(bad)
