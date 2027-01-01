import { defineConfig } from 'vite'
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = import.meta.dirname
const wasm = join(root, 'node_modules/@mediapipe/tasks-vision/wasm')
const engine = {
  '/pelacak/vision_wasm_module_internal.js': [join(wasm, 'vision_wasm_module_internal.js'), 'text/javascript'],
  '/pelacak/vision_wasm_module_internal.wasm': [join(wasm, 'vision_wasm_module_internal.wasm'), 'application/wasm'],
  '/pelacak/hand_landmarker.task': [join(root, 'model/hand_landmarker.task'), 'application/octet-stream']
}
const songs = () => existsSync(join(root, 'lagu')) ? readdirSync(join(root, 'lagu')).filter(f => f.endsWith('.mp3')) : []

function send(req, res, file, type) {
  const size = statSync(file).size
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
  let from = 0, to = size - 1
  if (range && (range[1] || range[2])) {
    from = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
    if (range[1] && range[2]) to = Math.min(to, Number(range[2]))
    if (from > to) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end() }
    res.statusCode = 206
    res.setHeader('Content-Range', `bytes ${from}-${to}/${size}`)
  }
  res.setHeader('Content-Type', type)
  res.setHeader('Content-Length', to - from + 1)
  res.setHeader('Accept-Ranges', 'bytes')
  createReadStream(file, { start: from, end: to }).pipe(res)
}

// Lagu hanya dilayani saat main di komputer sendiri. Hasil build tidak pernah memuatnya.
const local = {
  name: 'tebas-lokal',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      // Worker memakai CSP dari jawaban berkasnya sendiri, bukan dari index.html.
      if (/worker/.test(req.url)) res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' ws://127.0.0.1:4195")
      const path = decodeURIComponent(req.url.split('?')[0])
      if (engine[path]) return send(req, res, ...engine[path])
      if (path === '/lagu/daftar.json') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(songs())) }
      // Lirik juga berhak cipta: hanya lokal. Berkas yang belum ada dijawab kosong, bukan galat.
      if (/^\/lagu\/[\w-]+\.lrc$/.test(path)) { const file = join(root, path); res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.end(existsSync(file) ? readFileSync(file) : '') }
      const song = songs().find(f => path === `/lagu/${f}`)
      return song ? send(req, res, join(root, 'lagu', song), 'audio/mpeg') : next()
    })
  },
  generateBundle() {
    for (const [path, [file]] of Object.entries(engine)) this.emitFile({ type: 'asset', fileName: path.slice(1), source: readFileSync(file) })
    this.emitFile({ type: 'asset', fileName: 'lagu/daftar.json', source: '[]' })
  }
}

export default defineConfig({
  plugins: [local],
  // 4187 dipakai server portofolio.
  server: { host: '127.0.0.1', port: 4195, strictPort: true },
  worker: { format: 'es' },
  build: { target: 'es2023' }
})
