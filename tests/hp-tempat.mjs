// Memotret semua tempat tanpa HP: bagian tenang dan saat drop. node tests/hp-tempat.mjs <folder gambar> [id tempat ...]
import { chromium } from 'playwright-core'
import { SONGS } from '../hp/tempat.js'
const [, , out = 'hp-gambar', ...only] = process.argv, b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--force_high_performance_gpu'] }), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), bad = []
p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text().slice(0, 900)) })
await p.goto('http://127.0.0.1:4196/'); await p.waitForFunction(() => window.uji?.().sound === 'running', null, { timeout: 30000 }); const t0 = Date.now(); await p.waitForFunction(() => window.siap, null, { timeout: 40000 }); await p.addStyleTag({ content: '#join,#tips{display:none!important}' }); console.log('semua tempat siap', Date.now() - t0, 'ms')
// Lagu yang berkasnya belum ada meminjam lagu pertama yang ada, supaya dunianya tetap bisa dilihat.
const have = await p.evaluate(() => uji().songs), spare = SONGS.find(s => have.includes(s.name) && s.file === 'vessel.mp3') ?? SONGS.find(s => have.includes(s.name))
for (const [i, song] of SONGS.entries()) {
  const s = have.includes(song.name) ? song : { ...spare, place: song.place }
  if (only.length && !only.includes(s.place)) continue
  await p.evaluate(([i, place]) => coba(i, 'normal', place), [have.indexOf(s.name), s.place]); await p.waitForFunction(() => uji().scene === 'main' && uji().game?.time > -1, null, { timeout: 15000 })
  for (const [n, at, wait] of [['a', 11, 1500], ['b', s.drop - .9, 1300]]) { await p.evaluate(at => lompat(at), at); await p.waitForTimeout(wait); if (n === 'b') await p.evaluate(() => kilat()); await p.waitForTimeout(n === "b" ? 450 : 0); await p.screenshot({ path: `${out}/${i}-${s.place}-${n}.png` }) }
  const u = await p.evaluate(() => { const u = uji(); return { pace: u.pace, ratio: u.ratio, calls: u.calls, stalls: u.stalls.slice(-4) } }); console.log(s.place, JSON.stringify(u))
}
console.log(bad.length ? 'GAGAL ' + bad.slice(0, 4).join('\n') : 'LOLOS console bersih'); await b.close(); process.exit(bad.length ? 1 : 0)
