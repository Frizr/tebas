// Jendela dari "Main Tebas.cmd": musik harus bunyi tanpa satu klik pun di laptop.
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] }), p = await b.newPage(); await p.goto('http://127.0.0.1:4196/')
const good = await p.waitForFunction(() => window.uji?.().sound === 'running' && document.querySelector('#mute').hidden, null, { timeout: 8000 }).then(() => true, () => false); console.log(good ? 'LOLOS musik menyala tanpa klik' : 'GAGAL masih minta klik'); await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); process.exit(good ? 0 : 1)
