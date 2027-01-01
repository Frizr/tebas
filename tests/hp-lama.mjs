// Apakah game melambat kalau dimainkan berkali-kali? Memulai banyak lagu berurutan dan mencatat yang menumpuk. node tests/hp-lama.mjs [kali] [id tempat]
import { chromium } from 'playwright-core'
const [, , times = '10', place = 'lorong'] = process.argv, b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--force_high_performance_gpu', '--enable-precise-memory-info'] }), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), c = await p.context().newCDPSession(p)
await p.goto('http://127.0.0.1:4196/'); await p.waitForFunction(() => window.uji?.().sound === 'running', null, { timeout: 30000 }); await p.waitForFunction(() => window.siap, null, { timeout: 40000 }); await c.send('Performance.enable')
for (let i = 0; i < +times; i++) {
  await p.evaluate(([i, place]) => coba(i % uji().songs.length, 'normal', place), [i, place]); await p.waitForFunction(() => uji().scene === 'main'); await p.evaluate(() => lompat(20)); await p.waitForTimeout(3200)
  const m = Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])), w = await p.evaluate(async () => { const t = []; let a = performance.now(); for (let k = 0; k < 60; k++) { await new Promise(requestAnimationFrame); const n = performance.now(); t.push(n - a); a = n } t.sort((x, y) => x - y); const i = dunia().renderer.info; return { mid: +t[30].toFixed(1), p90: +t[54].toFixed(1), geo: i.memory.geometries, tex: i.memory.textures, prog: i.programs.length, calls: i.render.calls, tri: i.render.triangles, obj: (() => { let n = 0; dunia().scene.traverse(() => n++); return n })(), ratio: dunia().ratio } })
  console.log(i, JSON.stringify({ ...w, heap: Math.round(m.JSHeapUsedSize / 1e6), nodes: m.Nodes, listeners: m.JSEventListeners }))
}
await b.close()
