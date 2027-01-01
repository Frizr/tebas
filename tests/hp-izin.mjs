// Sensor gerak ditutup browser: halaman HP harus mengantar pemain keluar, bukan menyuruh menekan izin yang tidak ada.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const out = process.argv[2] ?? 'hp-gambar', b = await chromium.launch({ channel: 'chrome' }), link = (await (await fetch('http://127.0.0.1:4196/kode.json')).json()).link
const A = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
try {
  const pc = await b.newPage({ viewport: { width: 1440, height: 810 } }); await pc.goto('http://127.0.0.1:4196/'); await pc.waitForFunction(() => window.uji); await pc.waitForTimeout(700); await pc.screenshot({ path: `${out}/1-sambung.png` })
  for (const [n, userAgent, mode, brave, title] of [['brave-ditolak', A, 'denied', 1, 'Brave blocks motion'], ['brave-diam', A, 'none', 1, 'Brave blocks motion'], ['android-galat', A, 'throw', 0, 'This browser blocks motion'], ['iphone', I, 'denied', 0, 'This browser blocks motion']]) {
    const c = await b.newContext({ ignoreHTTPSErrors: true, userAgent, viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(), bad = []; p.on('pageerror', e => bad.push(e.message))
    await p.addInitScript(([mode, brave]) => { if (brave) navigator.brave = {}; if (mode === 'none') delete DeviceOrientationEvent.requestPermission; else DeviceOrientationEvent.requestPermission = async () => { if (mode === 'throw') throw new Error('x'); return mode } }, [mode, brave])
    await p.goto(link); await p.click('#go'); await p.waitForFunction(t => document.getElementById('big').textContent === t, title, { timeout: 7000 }); await p.waitForTimeout(1700); assert.equal(await p.textContent('#big'), title)
    assert.equal(await p.isVisible('#go'), false); assert.equal(await p.isVisible('#move'), userAgent === A)
    if (userAgent === A) assert.equal(await p.getAttribute('#move', 'href'), link.replace('https:', 'intent:') + '#Intent;scheme=https;package=com.android.chrome;end')
    await p.screenshot({ path: `${out}/${n}.png` }); await p.click('#copy'); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), link)
    // Sensor yang ternyata menyala belakangan tetap diterima.
    if (mode === 'none') { await p.evaluate(() => setInterval(() => dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 10, beta: 0, gamma: 0 })), 16)); await p.waitForFunction(() => document.getElementById('big').textContent === 'Feel this?'); assert.equal(await p.isVisible('#move'), false) }
    assert.deepEqual(bad, []); console.log('LOLOS', n); await c.close()
  }
} catch (e) { console.log('GAGAL', e.message.slice(0, 500)); process.exitCode = 1 } finally { await b.close() }
