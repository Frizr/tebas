// HP tiruan yang dipakai semua uji: membuka halaman HP sungguhan, lalu menggerakkan sensornya.
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join as at } from 'node:path'
import { chromium } from 'playwright-core'
export const wait = ms => new Promise(r => setTimeout(r, ms)), ok = m => console.log('LOLOS', m), HOME = 'http://127.0.0.1:4196/'
export async function open(out, { taught = true, relay = false } = {}) {
  mkdirSync(out, { recursive: true }); for (const f of readdirSync(out)) if (/^[amh]\d\w*(-[\w-]+)?\.png$/.test(f)) rmSync(at(out, f)); const bad = [], outside = []
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] })
  const pc = await (await b.newContext({ viewport: { width: 1440, height: 810 }, reducedMotion: process.env.TENANG ? 'reduce' : 'no-preference' })).newPage(), hp = await (await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true })).newPage()
  for (const [n, p] of [['laptop', pc], ['hp', hp]]) { p.on('pageerror', e => bad.push(`${n}: ${e.message}`)); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/autoplay|AudioContext was not allowed|status of 50[34]/i.test(m.text())) bad.push(`${n}: ${m.text()}`) }) }
  pc.on('request', r => { if (!r.url().startsWith(HOME) && !/^(data|blob):/.test(r.url())) outside.push(r.url()) })
  if (relay) await hp.addInitScript(() => { delete self.RTCPeerConnection })
  await hp.addInitScript(() => { window.shakes = []; navigator.vibrate = p => { shakes.push([].concat(p)); return true } })
  if (taught) await pc.addInitScript(() => { if (!localStorage.tebasHp) localStorage.tebasHp = JSON.stringify({ taught: true }) })
  const S = () => pc.evaluate(() => { const s = uji(); return s }), until = (p, f, a, timeout = 12000) => p.waitForFunction(f, a, { timeout }), shot = (n, p = pc) => p.screenshot({ path: `${out}/${n}.png` })
  await pc.goto(HOME); await until(pc, () => window.uji && uji().q); const link = (await S()).link
  // Titik gerak: [ms mutlak, arah (kiri positif), angkat, lurus?], dihubungkan halus.
  const sensor = () => hp.evaluate(() => {
    window.keys = [[0, 0, 6]]; window.add = list => { keys.push(...list); keys.sort((a, b) => a[0] - b[0]); if (keys.length > 60) keys.splice(0, 20) }
    window.gerak = T => { let i = keys.length - 1; while (i > 0 && keys[i][0] > T) i--; const a = keys[i], c = keys[i + 1]; if (!c) return [a[1], a[2]]; const from = Math.max(a[0], c[0] - 420), k = Math.min(1, Math.max(0, (T - from) / (c[0] - from))), e = a[3] ? k : k * k * (3 - 2 * k); return [a[1] + (c[1] - a[1]) * e, a[2] + (c[2] - a[2]) * e] }
    setInterval(() => { const [yaw, up] = gerak(performance.timeOrigin + performance.now()); dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: (200 + yaw + 720) % 360, beta: up, gamma: 0 })) }, 1000 / 60)
  })
  const rest = () => hp.evaluate(() => { const [y, u] = gerak(performance.timeOrigin + performance.now()), T = performance.timeOrigin + performance.now(); window.keys = [[T, y, u], [T + 260, 0, 6]] })
  // Arah dan angkat supaya bilah menunjuk ke sebuah titik; siku pemain di (.05, .98, 1.02).
  const toward = (x, y) => { const X = x - .05, Y = y - .98, Z = 1.16; return [-Math.atan2(X, Z) * 180 / Math.PI, Math.atan2(Y, Math.hypot(X, Z)) * 180 / Math.PI] }
  const stroke = (T, x, y, dir, reach = 34, half = 110) => { const [yaw, up] = toward(x, y), c = Math.cos(dir * Math.PI / 180), s = Math.sin(dir * Math.PI / 180); return [[T - half, yaw + reach * c, up - reach * s, 1], [T + half, yaw - reach * c, up + reach * s]] }
  const slash = async (x, y, dir, { reach = 34, half = 110, lead = 420 } = {}) => { const keys = stroke(0, x, y, dir, reach, half); await hp.evaluate(([k, lead, half]) => { const T = performance.timeOrigin + performance.now() + lead; add([...k.map(a => [a[0] + T, ...a.slice(1)]), [T + half + 420, 0, 6]]) }, [keys, lead, half]); await wait(lead + half + 60) }
  // Menu: arahkan ke pilihan, tenang sebentar, lalu ayun ke samping.
  const aim = async name => { await until(pc, n => uji().open && uji().items.includes(n), name); for (let i = 0; i < 30; i++) { const s = await S(), at = s.items.indexOf(name), n = s.items.length, span = Math.max(26, n * 4.2); if (s.focus === at && s.armed) return; const up = 6 + span / 2 - span * (at + .5) / n; await hp.evaluate(u => { const T = performance.timeOrigin + performance.now(), g = gerak(T); window.keys = [[T, ...g], [T + 200, 0, u]] }, up + (i % 3 === 1 ? up > 6 ? -9 : 9 : 0)); await wait(300) } throw new Error(`tidak bisa mengarah ke ${name}: ${JSON.stringify(await S()).slice(0, 300)}`) }
  const pick = async name => { const sig = s => s.page + s.scene + s.waitingClick; for (let n = 0; n < 3; n++) { await aim(name); await wait(200); const was = sig(await S()); await hp.evaluate(() => { const T = performance.timeOrigin + performance.now(), u = gerak(T)[1]; add([[T + 40, 0, u, 1], [T + 230, -52, u], [T + 750, 0, 6]]) }); for (let i = 0; i < 12; i++) { await wait(100); if (sig(await S()) !== was) return } console.log('ayunan diulang', name) } throw new Error(`tidak terpilih: ${name}`) }
  // Pertama kali, HP bertanya apakah getarnya terasa.
  const felt = async () => { await until(hp, () => window.hp().asking === 'rasa'); await hp.tap('#ya'); await until(hp, () => !window.hp().asking) }
  const join = async () => { await hp.goto(link); await until(pc, () => uji().stage === 'buka'); await sensor(); await hp.click('#go'); await until(pc, () => uji().stage === 'sama'); await felt(); await wait(500); await hp.touchscreen.tap(190, 500); await until(pc, () => uji().stage === 'main') }
  const fail = async e => { console.log('GAGAL', e.message.slice(0, 600)); for (const p of [pc, hp]) console.log(await p.evaluate(() => JSON.stringify(window.uji ? { ...uji(), q: 0, game: uji().game && { ...uji().game, notes: 0 } } : window.hp?.()).slice(0, 900)).catch(String)); console.log(bad.slice(0, 6)); process.exitCode = 1 }
  return { b, pc, hp, bad, outside, S, until, shot, link, sensor, rest, stroke, slash, aim, pick, join, felt, fail, shakes: () => hp.evaluate(() => shakes.splice(0)) }
}
