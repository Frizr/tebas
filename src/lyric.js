// Lirik berjalan: membaca berkas .lrc milik pemain, lalu menampilkannya sebagai kata-kata besar yang bergerak.
import { drawHand } from './paper.js'
import { OPEN, FIST, blendPose, swingPose } from './pose.js'

const clock = (m, s) => Number(m) * 60 + Number(s)
// Mendukung [mm:ss.xx] biasa, beberapa waktu dalam satu baris, [offset:ms], dan waktu per kata <mm:ss.xx>.
export function parseLrc(text) {
  const lines = [], shift = -(Number(/\[offset:\s*([+-]?\d+)\s*\]/i.exec(text)?.[1]) || 0) / 1000
  for (const row of text.split(/\r?\n/)) {
    const stamps = [...row.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)]; if (!stamps.length) continue
    const body = row.replace(/\[[^\]]*\]/g, '').trim(), first = clock(stamps[0][1], stamps[0][2].replace(':', '.'))
    for (const s of stamps) {
      const t = clock(s[1], s[2].replace(':', '.')) + shift, move = t - shift - first, words = []
      if (/<\d+:\d/.test(body)) { for (const m of body.matchAll(/<(\d+):(\d+(?:\.\d+)?)>\s*([^<]*)/g)) if (m[3].trim()) words.push({ t: clock(m[1], m[2]) + shift + move, text: m[3].trim() }) }
      else for (const w of body.split(/\s+/).filter(Boolean)) words.push({ t: null, text: w })
      lines.push({ t, words })
    }
  }
  lines.sort((a, b) => a.t - b.t)
  lines.forEach((l, i) => {
    const room = (lines[i + 1]?.t ?? l.t + 5) - l.t, plain = l.words.length && l.words[0].t === null
    l.end = Math.min(lines[i + 1]?.t ?? Infinity, l.t + Math.max(3, l.words.length * .7 + 2))
    if (!plain) return
    // Tanpa waktu per kata: dibagi menurut panjang kata, dalam tempo bernyanyi yang wajar.
    const weight = l.words.map(w => w.text.length + 2.5), all = weight.reduce((a, b) => a + b, 0), span = Math.min(room * .82, l.words.length * .46 + .2)
    let at = 0; l.words.forEach((w, k) => { w.t = l.t + at / all * span; at += weight[k] })
  })
  return lines.filter(l => l.words.length)
}

const KEYS = {
  slam: [{ opacity: 0, transform: 'scale(2.3) rotate(-7deg)' }, { opacity: 1, transform: 'scale(.94) rotate(1deg)', offset: .6 }, { transform: 'none' }],
  rise: [{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(105%) skewX(-18deg)' }, { clipPath: 'inset(-10% -10% -10% -10%)', transform: 'translateY(-7%)', offset: .7 }, { transform: 'none' }],
  drop: [{ opacity: 0, transform: 'translateY(-120%) rotate(9deg)' }, { opacity: 1, transform: 'translateY(8%) rotate(-2deg)', offset: .65 }, { transform: 'none' }],
  slide: [{ opacity: 0, transform: 'translateX(-90%) skewX(34deg)' }, { opacity: 1, transform: 'translateX(4%) skewX(-7deg)', offset: .65 }, { transform: 'none' }],
  open: [{ clipPath: 'polygon(0 52%,100% 46%,100% 46%,0 52%)', transform: 'scale(1.2)' }, { clipPath: 'polygon(0 -10%,100% -10%,100% 110%,0 110%)', transform: 'scale(.97)', offset: .7 }, { transform: 'none' }]
}
const ENTRY = Object.keys(KEYS), EASE = 'cubic-bezier(.16,.9,.3,1)'

export class Lyric {
  constructor(root) {
    this.root = root; this.lines = []; this.now = -1; this.calm = false
    this.hands = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = 420; c.className = 'claw'; return c })
  }
  load(lines) { this.lines = lines; this.clear() }
  clear() { this.now = -1; this.stage?.remove(); this.stage = null }
  // Dipanggil setiap gambar dengan detik lagu yang sedang terdengar.
  update(time, hot) {
    let i = -1; for (let k = 0; k < this.lines.length && this.lines[k].t <= time; k++) i = k
    if (i >= 0 && time > this.lines[i].end) i = -1
    if (i !== this.now) { this.leave(); this.now = i; if (i >= 0) this.enter(i, hot) }
    if (i < 0) return
    this.lines[i].words.forEach((w, k) => { if (time >= w.t && !this.words[k].on) this.hit(k) })
  }
  leave() {
    const s = this.stage; this.stage = null; if (!s) return
    if (this.calm) return s.remove()
    // Baris lama disayat jadi dua.
    const twin = s.cloneNode(true); twin.querySelectorAll('canvas').forEach(c => c.remove()); this.root.append(twin); const o = { duration: 240, easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'forwards' }
    s.style.clipPath = 'polygon(-20% -20%,120% -20%,120% 38%,-20% 62%)'; twin.style.clipPath = 'polygon(-20% 62%,120% 38%,120% 120%,-20% 120%)'
    for (const [e, d] of [[s, -1], [twin, 1]]) e.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${d * 9}%,${d * 26}%) rotate(${d * -3}deg)`, opacity: 0 }], o).finished.finally(() => e.remove())
  }
  enter(i, hot) {
    const words = this.lines[i].words, n = words.length, kind = n <= 2 ? 'solo' : ['stack', 'card', 'steps'][i % 3], s = this.stage = document.createElement('div')
    s.className = `verse ${kind}${hot ? ' hot' : ''}`
    // Tiga baris paling banyak; kata pendek menempel ke kata berikutnya.
    const rows = [], per = Math.ceil(words.reduce((a, w) => a + w.text.length + 1, 0) / Math.min(3, Math.max(1, Math.round(n / 2.2)))); let row = null, len = 0
    this.words = words.map((w, k) => {
      if (!row || len + w.text.length > per && len > per * .55 && rows.length < 3) { row = document.createElement('p'); rows.push(row); len = 0 } len += w.text.length + 1
      const e = document.createElement('span'); e.textContent = w.text; e.dataset.w = w.text; if (k === n - 1 || w.text.length > 6 && k % 2) e.className = 'full'; else if ((k + i) % 3 === 1) e.className = 'line'
      row.append(e, ' '); return e
    })
    if (kind === 'card' && !this.calm) { this.hands.forEach((c, k) => { const g = c.getContext('2d'); g.clearRect(0, 0, 420, 420); drawHand(g, swingPose(blendPose(OPEN, FIST, .12 + (i % 2) * .16), k ? -52 : 52), 210, 200, 108, { flat: '#03082b', arm: 2.6 }); c.className = `claw c${k}`; s.append(c); c.animate([{ transform: `translate(${k ? 60 : -60}%,20%) ${k ? 'scaleX(1)' : ''} rotate(${k ? 24 : -24}deg)` }, { transform: `translate(${k ? -6 : 6}%,0) rotate(${k ? -5 : 5}deg)`, offset: .7 }, { transform: 'none' }], { duration: 420, easing: EASE }) }) }
    s.append(...rows); this.root.append(s)
    // Setiap baris diperbesar sampai memenuhi lebarnya.
    const room = this.root.clientWidth * (kind === 'card' ? .74 : 1), high = this.root.clientHeight / rows.length
    for (const p of rows) { p.style.fontSize = '100px'; p.style.fontSize = `${Math.min(100 * room / Math.max(1, p.scrollWidth), high * (kind === 'card' ? .84 : 1.02))}px` }
    if (!this.calm) s.animate([{ transform: 'rotate(-3deg) scale(1.02)' }, { transform: 'rotate(-1deg) scale(1.05)' }], { duration: 5000, fill: 'forwards', easing: 'linear' })
  }
  hit(k) {
    const e = this.words[k]; e.on = true; e.classList.add('on'); if (this.calm) return
    e.animate(KEYS[ENTRY[(k * 2 + this.now) % ENTRY.length]], { duration: 260, easing: EASE })
  }
}
