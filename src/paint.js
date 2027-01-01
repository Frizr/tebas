// Semua gambar gang dilukis di sini saat game dibuka: ruko, papan nama, langit. Tidak ada foto atau aset luar.
const rng = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
export const fonts = () => Promise.all(['64px Bungee', '64px "Oleo Script Swash Caps"', '800 64px "Archivo Variable"'].map(f => document.fonts.load(f, 'TEBASkopi')))

function fit(g, text, font, size, width) {
  g.font = font.replace('$', size); const w = g.measureText(text).width
  if (w > width) g.font = font.replace('$', size * width / w)
}
const BUNGEE = '$px Bungee', OLEO = '$px "Oleo Script Swash Caps"', PLAIN = '800 $px "Archivo Variable"'

// Akrilik yang disinari dari dalam: dua tabung mendatar, pinggir lebih gelap, noda air hujan.
function backlight(g, x, y, w, h, r) {
  const v = g.createLinearGradient(0, y, 0, y + h)
  for (const [k, a] of [[0, .5], [.2, .05], [.36, .1], [.5, .2], [.68, .06], [.84, .08], [1, .55]]) v.addColorStop(k, `rgba(8,4,16,${a})`)
  g.fillStyle = v; g.fillRect(x, y, w, h)
  const s = g.createLinearGradient(x, 0, x + w, 0); s.addColorStop(0, 'rgba(8,4,16,.5)'); s.addColorStop(.09, 'rgba(8,4,16,0)'); s.addColorStop(.91, 'rgba(8,4,16,0)'); s.addColorStop(1, 'rgba(8,4,16,.5)')
  g.fillStyle = s; g.fillRect(x, y, w, h)
  for (let i = 0; i < w / 14; i++) { const sx = x + r() * w, len = h * (.15 + r() * .6), d = g.createLinearGradient(0, y, 0, y + len); d.addColorStop(0, `rgba(30,18,10,${.05 + r() * .16})`); d.addColorStop(1, 'rgba(30,18,10,0)'); g.fillStyle = d; g.fillRect(sx, y, 1 + r() * 5, len) }
}

/* ---------- kotak yang ditebas: merah = terang akrilik, hijau = huruf ---------- */
export const WORDS = ['BASS', 'NOISE', 'GHOST', 'STATIC', 'RAIN', 'ECHO', 'PULSE', 'HEAT', 'SIREN', 'VOLT', 'BLUR', 'LOUD', 'DRIFT', 'GLOW', 'RIOT', '24 HR']
export function boxAtlas() {
  const [c, g] = sheet(1024, 1024), r = rng(5)
  WORDS.forEach((word, i) => {
    const x = i % 4 * 256, y = (i >> 2) * 256
    g.fillStyle = '#f00'; g.fillRect(x, y, 256, 256); g.save(); g.beginPath(); g.rect(x, y, 256, 256); g.clip()
    g.fillStyle = '#ff0'; g.textAlign = 'center'; g.textBaseline = 'middle'
    fit(g, word, i % 3 === 1 ? OLEO : BUNGEE, i % 3 === 1 ? 118 : 96, 214); g.fillText(word, x + 128, y + 134)
    g.fillRect(x + 28, y + 206, 200, 7); g.fillRect(x + 28, y + 42, 200, 7); backlight(g, x, y, 256, 256, r); g.restore()
  })
  return c
}

/* ---------- papan menu ---------- */
export const PANELS = {
  kuning: ['#d8ff2e', '#03082b', '#ffffff'], biru: ['#ffffff', '#1238ff', '#35b6ff']
}
export function panel(canvas, { name, value, tone = 'kuning', script, center }) {
  const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height, [bg, fg, mark] = PANELS[tone], r = rng(name.length * 97 + 3)
  g.fillStyle = bg; g.fillRect(0, 0, w, h)
  g.fillStyle = mark; g.fillRect(0, h * .84, w, h * .055)
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = fg
  let room = w * .9
  if (value) {
    g.font = PLAIN.replace('$', h * .3); const vw = Math.min(w * .42, g.measureText(value).width + h * .36)
    g.fillStyle = fg; g.fillRect(w - vw - h * .16, h * .2, vw, h * .5); g.fillStyle = bg; g.textAlign = 'center'; fit(g, value, PLAIN, h * .3, vw - h * .2); g.fillText(value, w - vw / 2 - h * .16, h * .47)
    room = w - vw - h * .5; g.textAlign = 'left'; g.fillStyle = fg
  }
  fit(g, name, script ? OLEO : BUNGEE, h * (script ? .72 : center ? .5 : .6), room); if (center) g.textAlign = 'center'; g.fillText(name, center ? w / 2 : h * .2, h * .47)
  backlight(g, 0, 0, w, h, r)
}
export const canvas = (w, h) => sheet(w, h)[0]

/* ---------- papan nama di dinding ---------- */
export const DECOR = [
  // [tulisan, tegak?, dasar, huruf, font]
  ['HOTEL', 1, '#10142c', '#7fd8ff', BUNGEE], ['PHARMACY', 1, '#f2fbff', '#1238ff', BUNGEE], ['KARAOKE', 1, '#0a1650', '#d8f4ff', BUNGEE], ['PHOTO', 1, '#e8f8ff', '#0a1a8f', BUNGEE],
  ['DINER', 1, '#1b62ff', '#ffffff', BUNGEE], ['NOODLES', 1, '#0d2ad0', '#d8f4ff', BUNGEE], ['MASSAGE', 1, '#071238', '#5fe0ff', BUNGEE], ['PAWN', 1, '#f5fbff', '#1238ff', BUNGEE],
  ['Night Bakery', 0, '#dff4ff', '#0a1a8f', OLEO], ['TYRE REPAIR', 0, '#f4fbff', '#1238ff', BUNGEE], ['Corner Grill', 0, '#1238ff', '#e8f8ff', OLEO], ['24 HR ARCADE', 0, '#081430', '#36e3f0', BUNGEE],
  ['Late Supper', 0, '#e8f8ff', '#0a55c8', OLEO], ['Milk Coffee', 0, '#081238', '#a8e8ff', OLEO], ['PHONE FIX', 0, '#1166f4', '#ffffff', BUNGEE], ['Car Wash', 0, '#e9f8ff', '#1166c4', OLEO]
]
export function decorAtlas() {
  const [c, g] = sheet(1024, 1024), r = rng(29)
  DECOR.forEach(([text, tall, bg, fg, font], i) => {
    // Papan tegak 128x512 di separuh atas, papan mendatar 512x128 di separuh bawah.
    const [x, y, w, h] = tall ? [i * 128, 0, 128, 512] : [(i - 8) % 2 * 512, 512 + ((i - 8) >> 1) * 128, 512, 128]
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h)
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
    if (tall) { const step = 470 / text.length; g.font = `${Math.min(96, step * .98)}px Bungee`; [...text].forEach((ch, k) => g.fillText(ch, x + 64, y + 26 + step * (k + .5))) }
    else { fit(g, text, font, font === OLEO ? 92 : 74, w - 56); g.fillText(text, x + w / 2, y + h / 2 + 4) }
    g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 9, y + 9, w - 18, h - 18)
    backlight(g, x, y, w, h, r); g.restore()
  })
  return c
}
export const decorCell = i => i < 8 ? [i / 8, .5, 1 / 8, .5] : [(i - 8) % 2 / 2, .5 - (((i - 8) >> 1) + 1) / 8, .5, 1 / 8]

/* ---------- ruko: 4 muka bangunan, 5 x 10 meter. Dua lembar: permukaan dan cahaya ---------- */
export function facadeAtlas() {
  const [base, b] = sheet(2048, 1024), [light, l] = sheet(2048, 1024), r = rng(71), W = 512, H = 1024
  l.fillStyle = '#000'; l.fillRect(0, 0, 2048, 1024)
  const walls = ['#6f6a5c', '#55655f', '#7a5a4c', '#4f5866'], glass = ['#ffd9a0', '#cfe6ff', '#ffc27a', '#bff0da']
  for (let n = 0; n < 4; n++) {
    const X = n * W
    b.save(); b.beginPath(); b.rect(X, 0, W, H); b.clip(); l.save(); l.beginPath(); l.rect(X, 0, W, H); l.clip()
    b.fillStyle = walls[n]; b.fillRect(X, 0, W, H)
    for (let i = 0; i < 2600; i++) { b.fillStyle = `rgba(${r() > .5 ? '255,250,230' : '10,8,14'},${r() * .06})`; b.fillRect(X + r() * W, r() * H, 2 + r() * 34, 2 + r() * 14) }
    // Garis lantai, pilaster, dan noda air dari atas.
    b.fillStyle = 'rgba(12,10,18,.55)'; for (const y of [0, 332, 664]) b.fillRect(X, y, W, 14)
    b.fillStyle = 'rgba(255,250,235,.12)'; for (const y of [14, 346]) b.fillRect(X, y, W, 7)
    b.fillStyle = 'rgba(12,10,18,.4)'; b.fillRect(X, 0, 16, H); b.fillRect(X + W - 16, 0, 16, H)
    for (let i = 0; i < 46; i++) { const x = X + r() * W, y = [14, 346][+(r() > .5)], len = 60 + r() * 260, d = b.createLinearGradient(0, y, 0, y + len); d.addColorStop(0, `rgba(12,12,16,${.15 + r() * .4})`); d.addColorStop(1, 'rgba(12,12,16,0)'); b.fillStyle = d; b.fillRect(x, y, 3 + r() * 16, len) }
    // Lantai dua dan tiga.
    for (const [floor, y] of [[0, 66], [1, 400]]) {
      const count = n % 2 ? 2 : 3, gap = (W - 60) / count, w = gap * .74, h = 196
      for (let k = 0; k < count; k++) {
        const x = X + 30 + gap * k + (gap - w) / 2, on = r() > .45, tint = glass[Math.floor(r() * 4)]
        b.fillStyle = 'rgba(8,8,14,.6)'; b.fillRect(x - 8, y - 8, w + 16, h + 22); b.fillStyle = '#c9c3b2'; b.fillRect(x - 8, y + h + 6, w + 16, 9)
        b.fillStyle = '#10151d'; b.fillRect(x, y, w, h)
        if (on) {
          const v = l.createLinearGradient(0, y, 0, y + h); v.addColorStop(0, tint); v.addColorStop(1, '#3b2616'); l.globalAlpha = .4 + r() * .5; l.fillStyle = v; l.fillRect(x, y, w, h); l.globalAlpha = 1
          l.fillStyle = 'rgba(0,0,0,.45)'; const cw = w * (.18 + r() * .3); l.fillRect(x, y, cw, h); l.fillRect(x + w - cw * .7, y, cw * .7, h)   // tirai
          if (r() > .5) { l.fillStyle = 'rgba(0,0,0,.75)'; const px = x + w * (.35 + r() * .3); l.beginPath(); l.arc(px, y + h * .52, w * .08, 0, 7); l.fill(); l.fillRect(px - w * .13, y + h * .58, w * .26, h * .42) }
        } else { b.fillStyle = 'rgba(140,170,200,.13)'; b.beginPath(); b.moveTo(x, y + h); b.lineTo(x + w * .6, y); b.lineTo(x + w * .9, y); b.lineTo(x + w * .3, y + h); b.fill() }
        // Teralis.
        for (const [g, a] of [[b, 'rgba(6,6,10,.9)'], [l, 'rgba(0,0,0,.85)']]) { g.fillStyle = a; for (let q = 0; q <= 6; q++) g.fillRect(x + w * q / 6 - 1.5, y, 3, h); for (const q of [.33, .66]) g.fillRect(x, y + h * q, w, 3) }
      }
      if (floor === n % 2) { // Jemuran basah.
        const y2 = y + h + 34; b.fillStyle = '#0a0a10'; b.fillRect(X + 40, y2, W - 80, 3)
        for (let k = 0; k < 7; k++) { b.fillStyle = ['#8f3a36', '#34607c', '#b9b2a0', '#3d6b52', '#8a7a3a'][Math.floor(r() * 5)]; b.fillRect(X + 56 + k * 60 + r() * 12, y2, 26 + r() * 18, 34 + r() * 26) }
      }
    }
    // Lantai dasar.
    const top = 700, foot = H - 18
    if (n % 2 === 0) { // Rolling door dengan grafiti samar.
      b.fillStyle = n ? '#59636b' : '#6a5b4c'; b.fillRect(X + 34, top, W - 68, foot - top)
      for (let y = top; y < foot; y += 13) { b.fillStyle = 'rgba(8,8,12,.5)'; b.fillRect(X + 34, y, W - 68, 5); b.fillStyle = 'rgba(255,255,255,.1)'; b.fillRect(X + 34, y + 7, W - 68, 3) }
      b.save(); b.translate(X + W / 2, 860); b.rotate(-.09); b.globalAlpha = .5; b.fillStyle = n ? '#d8412f' : '#2f8fa8'; b.textAlign = 'center'; b.font = '92px "Oleo Script Swash Caps"'; b.fillText(n ? 'blue hour' : 'cut here', 0, 20); b.restore()
      l.fillStyle = '#ffe2b0'; l.fillRect(X + 60, 688, W - 120, 5)
    } else { // Warung buka.
      b.fillStyle = '#1b1512'; b.fillRect(X + 26, top, W - 52, foot - top)
      const v = l.createLinearGradient(0, top, 0, foot); v.addColorStop(0, '#fff0cc'); v.addColorStop(.55, '#d99a4e'); v.addColorStop(1, '#50290f'); l.fillStyle = v; l.fillRect(X + 26, top, W - 52, foot - top)
      l.fillStyle = '#fff'; l.fillRect(X + 90, top + 14, 150, 7); l.fillRect(X + 290, top + 14, 130, 7)
      for (let row = 0; row < 3; row++) { // Rak, botol, dan toples.
        const y = top + 58 + row * 62; l.fillStyle = 'rgba(20,8,2,.85)'; l.fillRect(X + 40, y + 36, W - 80, 7)
        for (let x = X + 46; x < X + W - 60; x += 15 + r() * 9) { l.fillStyle = ['#b5231c', '#f1c232', '#2b7a4b', '#25669c', '#f3ead2', '#5d2a12'][Math.floor(r() * 6)]; const hh = 18 + r() * 17; l.globalAlpha = .6; const bw = 7 + r() * 6; l.beginPath(); l.roundRect(x, y + 36 - hh, bw, hh, 3); l.fill(); l.fillRect(x + bw * .3, y + 30 - hh, bw * .4, 8); l.fillStyle = 'rgba(255,255,255,.5)'; l.fillRect(x + 1.5, y + 40 - hh, 1.5, hh - 8); l.globalAlpha = 1 }
      }
      l.fillStyle = 'rgba(16,6,2,.92)'; l.fillRect(X + 26, 916, W - 52, 92); b.fillStyle = n === 1 ? '#a5362b' : '#2f6d86'; b.fillRect(X + 26, 916, W - 52, 92)
      l.beginPath(); l.arc(X + 170, 838, 24, 0, 7); l.fill(); l.fillRect(X + 134, 858, 74, 70)   // penjual
    }
    b.restore(); l.restore()
  }
  return [base, light]
}

/* ---------- langit dan gedung jauh: merah = gedung, hijau = jendela, biru = awan ---------- */
export function skyline() {
  const [c, g] = sheet(1024, 512), r = rng(13)
  const v = g.createLinearGradient(0, 0, 0, 512); v.addColorStop(0, '#000018'); v.addColorStop(1, '#0000a0'); g.fillStyle = v; g.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 90; i++) { const x = r() * 1024, y = r() * 330, s = 60 + r() * 150, d = g.createRadialGradient(x, y, 0, x, y, s); d.addColorStop(0, `rgba(0,0,${190 + r() * 60 | 0},${.05 + r() * .09})`); d.addColorStop(1, 'rgba(0,0,90,0)'); g.fillStyle = d; g.fillRect(x - s, y - s * .5, s * 2, s) }
  for (let layer = 0; layer < 2; layer++) for (let x = -20; x < 1024; x += 30 + r() * 46) {
    const near = Math.abs(x - 512) / 512, h = (layer ? 90 : 150) + r() * (layer ? 90 : 170) * (1 - near * .3), w = 26 + r() * 44, y = 512 - h
    g.fillStyle = layer ? '#ff0010' : '#900030'; g.fillRect(x, y, w, h)
    g.fillStyle = layer ? '#ffff10' : '#90c030'; for (let wy = y + 8; wy < 505; wy += 8) for (let wx = x + 4; wx < x + w - 4; wx += 6) if (r() > .72) g.fillRect(wx, wy, 3, 4)
  }
  return c
}
// Derau halus yang bisa diulang, untuk aspal dan riak air.
export function noise(size = 256) {
  const data = new Uint8Array(size * size * 4), r = rng(99), oct = [8, 16, 32, 64, 128].map(n => [n, Array.from({ length: n * n * 2 }, r)])
  const second = new Map(oct.map(([n, a]) => [n, a.slice(n * n)]))
  const at = (a, n, x, y) => { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), v = (i, j) => a[(j % n) * n + i % n]; return (v(X, Y) * (1 - sx) + v(X + 1, Y) * sx) * (1 - sy) + (v(X, Y + 1) * (1 - sx) + v(X + 1, Y + 1) * sx) * sy }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let lo = 0, hi = 0, f = .5, i = y * size + x
    oct.forEach(([n, a], k) => { lo += at(a, n, x / size * n, y / size * n) * f; hi += at(second.get(n), n, x / size * n, y / size * n) * (k > 1 ? .33 : 0); f *= .5 })
    data[i * 4] = lo * 255; data[i * 4 + 1] = hi * 255; data[i * 4 + 2] = r() * 255; data[i * 4 + 3] = 255
  }
  return data
}
