// Membuat folder online/: situs statis untuk Vercel. Hanya berkas yang disebut di sini yang ikut, jadi lagu berhak cipta dan lirik tidak mungkin terbawa.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { SONGS } from '../hp/tempat.js'
const root = join(import.meta.dirname, '..'), out = join(root, 'online'), mods = join(root, 'node_modules'); rmSync(out, { recursive: true, force: true })
const put = (to, text) => { const f = join(out, to); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text) }, copy = (from, to) => { const f = join(out, to); mkdirSync(dirname(f), { recursive: true }); copyFileSync(from, f) }
// Semua modul diikuti dari layar.js, supaya daftar berkasnya tidak pernah ketinggalan.
const where = p => p.startsWith('/three/') ? join(mods, 'three', p.slice(7)) : p.startsWith('/src/') ? join(root, p) : p === '/qrcode.mjs' ? join(mods, 'qrcode-generator/dist/qrcode.mjs') : join(root, 'hp', p)
const real = (spec, from) => spec === 'three' ? '/three/build/three.module.js' : spec.startsWith('three/addons/') ? `/three/examples/jsm/${spec.slice(13)}` : new URL(spec, `http://x${from}`).pathname
const done = new Set(), follow = p => { if (done.has(p)) return; done.add(p); copy(where(p), p); const text = readFileSync(where(p), 'utf8'); for (const m of text.matchAll(/^\s*(?:import|export)\b[^'"`;]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]|\bimport\(['"]([^'"]+)['"]\)/gm)) follow(real(m[1] ?? m[2] ?? m[3], p)) }
follow('/layar.js'); follow('/pos.js')
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '', about = 'Cut the blocks on the beat with your phone as the sword, a mouse, or a finger. Play alone or send a link to a friend.'
const meta = `<meta name="description" content="${about}"><meta property="og:title" content="Tebas"><meta property="og:description" content="${about}"><meta property="og:type" content="website">${site ? `<meta property="og:url" content="${site}/"><meta property="og:image" content="${site}/gambar.jpg"><meta name="twitter:card" content="summary_large_image">` : ''}`
put('index.html', readFileSync(join(root, 'hp/layar.html'), 'utf8').replace('<body data-page="pintu">', '<body data-page="pintu" data-online>').replace('<title>Tebas</title>', `<title>Tebas</title>${meta}`)); copy(join(root, 'hp/layar.css'), 'layar.css'); copy(join(root, 'docs/images/temple.jpg'), 'gambar.jpg')
const font = join(mods, '@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2'); copy(font, 'font.woff2')
copy(join(root, 'hp/hp.html'), 'hp.html'); for (const f of ['logo.svg', 'logo.png']) copy(join(root, 'hp', f), f)
const free = SONGS.filter(s => s.bebas); for (const s of free) { copy(join(root, 'lagu', s.file), `lagu/${s.file}`); }
// Peta balok semua lagu ikut, supaya pemain bisa memasukkan berkasnya sendiri. Petanya hanya waktu dan arah balok, bukan lagunya.
for (const s of SONGS) { const f = s.file.replace('.mp3', '.json'); copy(join(root, 'hp/peta', f), `peta/${f}`) }
put('lagu/daftar.json', JSON.stringify(free.map(s => s.file))); put('lagu/tambahan.json', '[]'); put('kode.json', '{"online":true}')
console.log(`online/: ${done.size} modul, ${free.length} lagu bebas`)
