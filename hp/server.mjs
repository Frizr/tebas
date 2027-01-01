// Server permainan. Tiga pintu terpisah:
//   http://127.0.0.1:4196        layar laptop, hanya bisa dibuka dari laptop ini
//   https://<alamat Wi-Fi>:4197  halaman HP, hanya dengan kunci acak di kode QR
//   http://<alamat Wi-Fi>:4198   teman main bareng; tertutup sampai pemain membuka ruangnya, dan hanya dengan kunci di tautannya
// Data gerak tidak disimpan dan tidak keluar dari jaringan Wi-Fi. Jalankan: node hp/server.mjs
import { createServer } from 'node:http'
import { createServer as createSecure } from 'node:https'
import { execFile, execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { copyFileSync, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { extname, join } from 'node:path'
import { WebSocketServer } from 'ws'
import qrcode from 'qrcode-generator'
import { Hall } from './ruang.js'
import { SONGS, label, suit } from './tempat.js'

const here = import.meta.dirname, mods = join(here, '../node_modules'), LOCAL = 4196, WIFI = 4197, FRIENDS = 4198
// Alamat Wi-Fi. Jaringan buatan (WSL, VPN, mesin virtual) tidak bisa dijangkau HP.
const nets = Object.entries(networkInterfaces()).flatMap(([name, list]) => list.filter(n => n.family === 'IPv4' && !n.internal).map(n => ({ name, ip: n.address })))
const real = nets.filter(n => !/vEthernet|WSL|VMware|VirtualBox|Tailscale|ZeroTier|VPN/i.test(n.name))
const ip = process.env.HP_IP ?? (real.find(n => /wi-?fi|wlan/i.test(n.name)) ?? real[0])?.ip
if (!ip) { console.error('Laptop belum tersambung ke Wi-Fi.'); process.exit(1) }

// Browser HP hanya memberi sensor gerak ke alamat https, jadi laptop membuat sertifikatnya sendiri.
function certificate() {
  const dir = join(here, '.kunci'), key = join(dir, 'key.pem'), cert = join(dir, 'cert.pem'), who = join(dir, 'ip.txt')
  if (!existsSync(cert) || !existsSync(who) || readFileSync(who, 'utf8') !== ip) {
    mkdirSync(dir, { recursive: true })
    const tool = ['C:/Program Files/Git/mingw64/bin/openssl.exe', 'C:/Program Files/Git/usr/bin/openssl.exe'].find(existsSync) ?? 'openssl'
    execFileSync(tool, ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '365', '-keyout', key, '-out', cert, '-subj', '/CN=Tebas', '-addext', `subjectAltName=IP:${ip}`, '-addext', 'extendedKeyUsage=serverAuth'], { stdio: 'pipe', env: { ...process.env, MSYS_NO_PATHCONV: '1' } })
    writeFileSync(who, ip)
  }
  return { key: readFileSync(key), cert: readFileSync(cert) }
}

// Kunci tetap sama setelah server dijalankan ulang, supaya tautan di HP tidak mati. Hapus hp/.kunci untuk menggantinya.
function keep() { const f = join(here, '.kunci/token.txt'); if (!existsSync(f)) { mkdirSync(join(here, '.kunci'), { recursive: true }); writeFileSync(f, randomBytes(9).toString('base64url')) } return readFileSync(f, 'utf8').trim() }
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.woff2': 'font/woff2', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg', '.lrc': 'text/plain; charset=utf-8' }
const send = (res, file) => { res.writeHead(200, { 'Content-Type': TYPE[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }); res.end(readFileSync(file)) }
const no = (res, code = 404) => { res.writeHead(code); res.end() }
const font = join(mods, '@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2')
const token = keep(), link = `https://${ip}:${WIFI}/${token}/`

let screen = null, phone = null
const waiting = new Map()
const tell = (to, msg) => to?.readyState === 1 && to.send(JSON.stringify(msg))

// Pintu laptop. Host diperiksa supaya situs lain tidak bisa menyamar lewat DNS.
const mine = req => [`127.0.0.1:${LOCAL}`, `localhost:${LOCAL}`].includes(req.headers.host)
const files = { '/': 'layar.html', '/logo.svg': 'logo.svg', '/logo.png': 'logo.png', '/layar.js': 'layar.js', '/layar.css': 'layar.css', '/dunia.js': 'dunia.js', '/cahaya.js': 'cahaya.js', '/panggung.js': 'panggung.js', '/tempat.js': 'tempat.js', '/kata.js': 'kata.js', '/suara.js': 'suara.js', '/tayang.js': 'tayang.js', '/lirik.js': 'lirik.js', '/pedang.js': 'pedang.js', '/gerak.js': 'gerak.js', '/bareng.js': 'bareng.js', '/potong.js': 'potong.js', '/nilai.js': 'nilai.js' }
const shared = ['audio.js', 'lyric.js', 'paper.js', 'pose.js', 'stage.js'] // dipakai bersama game utama
const songs = join(here, '../lagu'), extra = join(songs, 'tambahan.json')
const added = () => { try { return JSON.parse(readFileSync(extra, 'utf8')) } catch { return [] } }
// Lagu yang diseret pemain ke jendela game. Namanya dirapikan, petanya dibuat oleh tools/peta_lagu.py, dan dunianya dipilih dari nadanya.
let busy = false
function take(req, res, raw) {
  const say = (code, body) => { if (res.headersSent) return; res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)) }
  if (busy) return say(409, { why: 'Still working on the last song.' })
  busy = true; const { known, name, from, slug } = label(raw)
  const dir = join(songs, '.masuk'), src = join(dir, randomBytes(6).toString('hex')); mkdirSync(dir, { recursive: true }); let size = 0; const file = createWriteStream(src), end = (code, body) => { busy = false; rmSync(src, { force: true }); say(code, body) }
  req.on('data', d => { size += d.length; if (size > 150e6) { file.destroy(); req.destroy(); end(413, {}) } }); req.on('aborted', () => { file.destroy(); end(400, {}) }); req.pipe(file)
  file.on('error', () => end(500, { why: 'Could not save that file.' }))
  file.on('finish', () => execFile('python', [join(here, '../tools/peta_lagu.py'), '--masuk', src, slug], { timeout: 240000, windowsHide: true, env: { ...process.env, PYTHONUTF8: '1' } }, (e, out, err) => {
    if (e) { const t = `${err}`; console.error(t.slice(-500)); return end(422, { why: /PANJANG/.test(t) ? 'Songs must be between 30 seconds and 15 minutes.' : /BUKAN LAGU/.test(t) ? 'No music found in that file.' : e.code === 'ENOENT' ? 'This needs Python and ffmpeg on the laptop.' : 'Could not read that song. Try an mp3.' }) }
    try {
      const map = JSON.parse(readFileSync(join(here, `peta/${slug}.json`), 'utf8')), one = known ?? { file: `${slug}.mp3`, name, from, place: suit(map) }
      if (!known) writeFileSync(extra, JSON.stringify([...added().filter(s => s.file !== one.file), one], null, 1)); console.log(`Lagu masuk: ${one.name} (${one.place})`); end(200, one)
    } catch (e) { console.error(e); end(500, { why: 'The map did not come out right.' }) }
  }))
}
const code = (link, more) => { const q = qrcode(0, 'M'); q.addData(link); q.make(); const n = q.getModuleCount(); return { link, ...more, rows: Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => +q.isDark(y, x)).join('')) } }
const json = (res, body) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)) }
// Berkas game yang sama untuk pemain dan temannya: kode, peta balok, huruf. Tanpa lagu dan lirik.
function common(path, res) {
  // Pustakanya terhapus saat server menyala: halaman setengah jadi lebih membingungkan daripada pesan yang jelas.
  if (path === '/' && !existsSync(join(mods, 'three/build/three.module.js'))) { res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<!doctype html><title>Tebas</title><body style="margin:12vh 8vw;background:#03082b;color:#fff;font:700 28px system-ui">Some game files are missing.<p style="font-weight:400">Close the black Tebas window, then open Main Tebas.cmd again. It puts them back by itself.'); return true }
  const three = /^\/three\/((?:build|examples\/jsm)\/[\w./-]+\.js)$/.exec(path)
  const f = files[path] ? join(here, files[path]) : /^\/peta\/[\w-]+\.json$/.test(path) ? join(here, path) : path === '/font.woff2' ? font : path.startsWith('/src/') && shared.includes(path.slice(5)) ? join(here, '../src', path.slice(5)) : three && !path.includes('..') ? join(mods, 'three', three[1]) : null
  if (!f || !existsSync(f)) return false; send(res, f); return true
}
const local = createServer((req, res) => {
  if (!mine(req)) return no(res, 403)
  const path = req.url.split('?')[0]
  if (common(path, res)) return
  // Lirik yang ditempel pemain disimpan di folder lagu. Hanya dari halaman ini sendiri; yang lama disisihkan.
  if (req.method === 'PUT' && path === '/lagu/baru') { if (!/^http:\/\/(127\.0\.0\.1|localhost):4196$/.test(req.headers.origin ?? '')) return no(res, 403); return take(req, res, new URL(req.url, 'http://x').searchParams.get('nama') ?? '') }
  if (req.method === 'PUT') {
    const f = join(songs, path.slice(6)); if (!/^\/lagu\/[\w-]+\.lrc$/.test(path) || !/^http:\/\/(127\.0\.0\.1|localhost):4196$/.test(req.headers.origin ?? '') || !existsSync(f.replace(/lrc$/, 'mp3'))) return no(res, 403)
    let body = ''; req.setEncoding('utf8'); req.on('data', d => { body += d; if (body.length > 60000) req.destroy() }); return req.on('end', () => { if (existsSync(f) && readFileSync(f, 'utf8') !== body) copyFileSync(f, `${f}.lama`); writeFileSync(f, body); no(res, 204) })
  }
  // Lagu dan lirik milik pemain: hanya lewat pintu laptop, tidak pernah lewat pintu Wi-Fi.
  if (path === '/lagu/daftar.json') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(existsSync(songs) ? readdirSync(songs).filter(f => f.endsWith('.mp3')) : [])) }
  if (path === '/lagu/tambahan.json') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(added())) }
  if (/^\/lagu\/[\w-]+\.(mp3|lrc)$/.test(path)) { const f = join(songs, path.slice(6)); if (existsSync(f)) return send(res, f); if (path.endsWith('.lrc')) { res.setHeader('Content-Type', TYPE['.lrc']); return res.end() } return no(res) }
  if (path === '/kode.json') return json(res, code(link))
  if (path === '/kirim') return send(res, join(here, 'kirim.html'))
  no(res)
})
const localWs = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 65536 })
local.on('upgrade', (req, sock, head) => mine(req) && /^http:\/\/(127\.0\.0\.1|localhost):4196$/.test(req.headers.origin ?? '') ? localWs.handleUpgrade(req, sock, head, ws => {
  screen?.close(4000, 'layar baru'); screen = ws; sock.setNoDelay(true); tell(ws, { type: 'hp', on: phone?.readyState === 1 }); tell(phone, { type: 'ulang' })
  const room = () => tell(ws, { type: 'r:ruang', ...code(`http://${ip}:${FRIENDS}/${hall.open(ws)}`) }); if (hall.key) room()
  ws.on('error', () => {}); ws.on('close', () => { hall.leave(ws); if (screen === ws) screen = null })
  ws.on('message', (data, binary) => {
    if (!binary) { const m = JSON.parse(data); if (m.type === 'answer') { waiting.get(m.id)?.(m.sdp); return } if (m.type?.startsWith('r:')) return m.type === 'r:buka' ? room() : m.type === 'r:tutup' ? hall.close() : hall.hear(ws, m) }
    if (phone?.readyState === 1) phone.send(data, { binary })
  })
}) : sock.destroy())

// Pintu HP. Tanpa kunci dari kode QR tidak ada apa-apa di sini.
const wifi = createSecure(certificate(), (req, res) => {
  const [, key, ...rest] = req.url.split('?')[0].split('/'), path = rest.join('/')
  if (key !== token) return no(res)
  if (path === '' && req.method === 'GET') { tell(screen, { type: 'buka' }); return send(res, join(here, 'hp.html')) }
  if (path === 'gerak.js') return send(res, join(here, 'gerak.js'))
  if (path === 'font.woff2') return send(res, font)
  if (path === 'logo.svg' || path === 'logo.png') return send(res, join(here, path))
  if (path !== 'janji' || req.method !== 'POST') return no(res)
  // Jalur langsung HP ke browser laptop (WebRTC): HP mengirim tawaran, jawabannya dari halaman laptop.
  let body = ''; req.on('data', d => { body += d; if (body.length > 20000) req.destroy() })
  req.on('end', () => {
    if (screen?.readyState !== 1) return no(res, 503)
    const id = randomBytes(6).toString('hex'), from = req.socket.remoteAddress.replace('::ffff:', '')
    // Browser menyamarkan alamat lokal sebagai nama .local, yang sering tidak terbaca di Wi-Fi rumah. Alamat aslinya sudah diketahui di sini.
    const plain = (sdp, addr) => sdp.replace(/[\w-]+\.local/g, addr)
    const late = setTimeout(() => { waiting.delete(id); no(res, 504) }, 4000)
    waiting.set(id, sdp => { clearTimeout(late); waiting.delete(id); res.setHeader('Content-Type', 'application/sdp'); res.end(plain(sdp, ip)) })
    tell(screen, { type: 'offer', id, sdp: plain(body, from) })
  })
})
const wifiWs = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 4096 })
wifi.on('upgrade', (req, sock, head) => req.url === `/${token}/hp` ? wifiWs.handleUpgrade(req, sock, head, ws => {
  phone?.close(4000, 'HP lain tersambung'); phone = ws; sock.setNoDelay(true); tell(screen, { type: 'hp', on: true })
  ws.on('error', () => {}); ws.on('close', () => { if (phone === ws) { phone = null; tell(screen, { type: 'hp', on: false }) } })
  ws.on('message', (data, binary) => { if (screen?.readyState === 1 && screen.bufferedAmount < 4096) screen.send(data, { binary }) })
}) : sock.destroy())
wifi.on('tlsClientError', () => {}); wifi.on('clientError', (e, s) => s.destroy())

// Pintu teman. Tertutup sampai pemain membuka ruang. Kuncinya ada di tautan, lalu diingat sebagai cookie.
// Lagu milik pemain tidak pernah dikirim: di layar teman lagunya bisu, musiknya terdengar dari laptop tuan rumah. Hanya lagu bebas yang ikut.
const hall = new Hall(), free = new Set(SONGS.filter(s => s.bebas).map(s => s.file)), member = req => hall.key && (req.headers.cookie ?? '').split(/; */).includes(`tebas=${hall.key}`)
const friends = createServer((req, res) => {
  const path = req.url.split('?')[0]; if (req.method !== 'GET') return no(res, 405)
  if (hall.key && path === `/${hall.key}`) { res.setHeader('Set-Cookie', `tebas=${hall.key}; HttpOnly; SameSite=Strict; Path=/`); return send(res, join(here, 'layar.html')) }
  if (!member(req)) { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end('<!doctype html><meta name="viewport" content="width=device-width"><title>Tebas</title><body style="margin:12vh 8vw;background:#03082b;color:#fff;font:700 28px system-ui">This room is closed. Ask your friend for a new link.') }
  if (common(path, res)) return
  const here2 = existsSync(songs) ? readdirSync(songs) : []
  if (path === '/kode.json') return json(res, { tamu: true, rows: [] })
  if (path === '/lagu/daftar.json') return json(res, here2.filter(f => free.has(f)))
  if (path === '/lagu/tambahan.json') return json(res, [...SONGS, ...added()].filter(s => here2.includes(s.file) && !free.has(s.file)).map(({ cari, ...s }) => ({ ...s, sunyi: true })))
  const song = /^\/lagu\/([\w-]+\.mp3)$/.exec(path)?.[1]; if (song && free.has(song) && here2.includes(song)) return send(res, join(songs, song))
  if (/^\/lagu\/[\w-]+\.lrc$/.test(path)) { res.setHeader('Content-Type', TYPE['.lrc']); return res.end() }
  no(res)
})
const friendsWs = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 2048 })
friends.on('upgrade', (req, sock, head) => member(req) && req.headers.origin?.replace(/^https?:\/\//, '') === req.headers.host ? friendsWs.handleUpgrade(req, sock, head, ws => {
  sock.setNoDelay(true); if (!hall.join(ws)) return ws.close(4002, 'penuh'); let count = 0, since = Date.now()
  ws.on('error', () => {}); ws.on('close', () => hall.leave(ws))
  ws.on('message', (data, binary) => { if (Date.now() - since > 1000) { since = Date.now(); count = 0 } if (binary || ++count > 60) return; let m; try { m = JSON.parse(data) } catch { return } if (m?.type?.startsWith?.('r:')) hall.hear(ws, m) })
}) : sock.destroy())
friends.on('clientError', (e, s) => s.destroy())

// --buka: buka jendela game tanpa bilah browser. Bendera suara membuat musik langsung bunyi tanpa klik; bendera gpu memilih kartu grafis yang kencang di laptop berkartu dua; profilnya terpisah dari browser sehari-hari.
function openWindow() {
  const app = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync); if (!app) return console.log('Chrome atau Edge tidak ketemu. Buka alamatnya sendiri.')
  spawn(app, [`--app=http://127.0.0.1:${LOCAL}/`, '--autoplay-policy=no-user-gesture-required', '--force_high_performance_gpu', `--user-data-dir=${join(here, '.kunci/jendela')}`, '--start-fullscreen', '--no-first-run', '--no-default-browser-check', ...(process.env.TEBAS_BENDERA ?? '').split(' ').filter(Boolean)], { detached: true, stdio: 'ignore' }).unref()
}
const show = process.argv.includes('--buka')
for (const s of [local, wifi, friends]) s.on('error', e => { if (e.code === 'EADDRINUSE' && show) { console.log('Server sudah menyala. Membuka jendelanya.'); openWindow(); return setTimeout(() => process.exit(0), 500) } console.error(e.code === 'EADDRINUSE' ? `Port ${e.port} sedang dipakai.` : e.message); process.exit(1) })
local.listen(LOCAL, '127.0.0.1', () => wifi.listen(WIFI, ip, () => friends.listen(FRIENDS, ip, () => { console.log(`Buka di laptop: http://127.0.0.1:${LOCAL}\nHP: scan kode QR di layar itu (Wi-Fi yang sama)`); if (show) openWindow() })))
