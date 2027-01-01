// Berat gambar: berapa milidetik satu gambar tanpa menunggu layar. node tests/hp-berat.mjs [folder versi pembanding]
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
const old = process.argv[2], b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-gpu-vsync', '--disable-frame-rate-limit', ...(process.env.KENCANG ? ['--force_high_performance_gpu'] : [])] })
for (const kind of old ? ['baru', 'lama', 'baru', 'lama', 'baru'] : ['baru']) {
  const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  if (kind === 'lama') await p.route('**/*', r => { const n = new URL(r.request().url()).pathname, f = join(old, n === '/' ? 'layar.html' : n.split('/').pop()); return /\.(js|css)$|^\/$/.test(n) && !n.startsWith('/three') && existsSync(f) ? r.fulfill({ path: f }) : r.continue() })
  await p.goto('http://127.0.0.1:4196/'); await p.waitForFunction(() => window.uji); await p.waitForTimeout(1500)
  const out = await p.evaluate(async () => { const gl = document.querySelector('canvas').getContext('webgl2'), info = gl.getExtension('WEBGL_debug_renderer_info'), px = new Uint8Array(4); document.body.dataset.scene = 'main'; const T = []; let last = performance.now(); for (let i = 0; i < 260; i++) { await new Promise(requestAnimationFrame); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const n = performance.now(); T.push(n - last); last = n } T.splice(0, 60); T.sort((a, b) => a - b); return { gpu: gl.getParameter(info.UNMASKED_RENDERER_WEBGL).slice(0, 60), tengah: +T[100].toFixed(1), p95: +T[190].toFixed(1), skala: uji().ratio } }).catch(e => e.message.slice(0, 200))
  console.log(kind, JSON.stringify(out)); await p.close()
}
await b.close()
