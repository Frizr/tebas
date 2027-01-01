// Panggung kertas: satu lembar biru yang disayat. Sayatan membuka, berputar, dan melebar; tidak ada layar yang diganti mendadak.
const $ = id => document.getElementById(id)
const OUT = 'cubic-bezier(.12,.9,.2,1)', IN = 'cubic-bezier(.7,0,.9,.35)'
// Letak sayatan per halaman: pusat (lebar, tinggi layar), sudut, panjang dan lebar (tinggi layar).
export const CUTS = {
  pintu: [.52, .46, -56, 1.5, 0], utama: [.485, .5, -68, 1.7, .30], how: [.5, .5, -68, 1.7, .30], lagu: [.40, .44, -34, 2.1, .34], atur: [.43, .52, -100, 1.9, .24],
  level: [.47, .48, -84, 1.9, .27], jeda: [.47, .5, -52, 2, .52], hasil: [.565, .5, -112, 1.9, .34], main: [.5, .5, -60, 9, 5]
}
const LAYERS = [['p4', 0], ['p3', .012], ['p2', .034], ['p1', .052]]   // dari bawah ke atas: tepi kertas yang bertingkat
const rand = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }

export class Stage {
  constructor() { this.page = 'pintu'; this.cut = CUTS.pintu; this.calm = () => false; this.items = []; this.focus = -1; this.busy = null; this.lay(CUTS.pintu); addEventListener('resize', () => { this.lay(this.cut); this.measure(); this.shard(true) }) }
  lens([cx, cy, a, len, wide], grow) {
    const w = innerWidth, h = innerHeight, r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), x = cx * w, y = cy * h, L = len * h / 2 + (wide ? grow * h * 2.4 : 0), W = wide * h / 2 + (wide > .001 ? grow * h : 0)
    // Bentuk luka: runcing di dua ujung, perutnya tidak simetris.
    const at = (u, v) => `${(x + u * c - v * s).toFixed(1)}px ${(y + u * s + v * c).toFixed(1)}px`, first = at(-L, 0)
    return `polygon(evenodd,0px 0px,${w}px 0px,${w}px ${h}px,0px ${h}px,0px 0px,${first},${at(-L * .34, -W * .86)},${at(L * .22, -W)},${at(L, 0)},${at(L * .3, W * .72)},${at(-L * .26, W)},${first},0px 0px)`
  }
  lay(cut) { this.cut = cut; for (const [id, grow] of LAYERS) $(id).style.clipPath = this.lens(cut, grow) }
  // Selama telapak ditahan, sayatan membuka sedikit demi sedikit.
  crack(k) { const c = [...CUTS.pintu]; c[4] = k * .085; c[3] = .25 + k * 1.25; this.lay(c) }
  go(page, ms = 620) {
    const to = CUTS[page] ?? CUTS.utama, from = this.cut; this.page = page; $('papers').hidden = false; document.body.dataset.page = page
    if (this.calm()) { this.lay(to); $('papers').hidden = page === 'main'; return }
    const over = to.map((v, i) => v + (v - from[i]) * (i === 2 ? .12 : i === 4 && to[4] < 1 ? .3 : 0))
    LAYERS.forEach(([id, grow], i) => {
      const e = $(id), a = getComputedStyle(e).clipPath; e.getAnimations().forEach(n => n.id === 'cut' && n.cancel()); e.style.clipPath = this.lens(to, grow)
      e.animate([{ clipPath: a, easing: 'cubic-bezier(.5,0,.15,1)' }, { clipPath: this.lens(over, grow), offset: .68, easing: 'ease-out' }, { clipPath: this.lens(to, grow) }], { id: 'cut', duration: ms, delay: (page === 'main' ? 3 - i : i) * 38, fill: 'backwards' })
    })
    this.cut = to; clearTimeout(this.hide); if (page === 'main') this.hide = setTimeout(() => { if (this.page === 'main') $('papers').hidden = true }, ms + 200)
  }
  /* ---------- daftar pilihan ---------- */
  // from: 'maju' (kata yang dipilih menjadi judul) atau 'mundur' (judul kembali ke tempatnya).
  open(page, title, items, focus, { back = false, delay = 0 } = {}) {
    const list = $('items'), was = $('where')
    this.items = items; list.replaceChildren(...items.map((it, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.style.cssText = `--r:${((rand(i, items.length) - .5) * 7).toFixed(1)}deg;--x:${(rand(i, 3 + items.length) * 9 - 2).toFixed(1)}vw;--s:${(.86 + rand(i, 7) * .26).toFixed(2)};--fit:${((it.value === undefined ? 74 : 54) / it.name.length).toFixed(2)}vw`
      const w = document.createElement('span'); w.className = 'word'; w.append(...[...it.name].map(ch => { const l = document.createElement('i'); l.textContent = ch === ' ' ? ' ' : ch; return l })); b.append(w)
      const v = document.createElement('em'); v.textContent = it.value ?? ''; b.append(v); b.setAttribute('aria-label', [it.name, it.value].filter(Boolean).join(', ')); return b
    }))
    list.style.setProperty('--n', items.length); this.focus = -1; this.measure()
    if (was.textContent !== title) { was.textContent = title }
    was.hidden = !title
    // Nilai setelan menyusul setelah katanya mendarat.
    if (!this.calm()) [...list.children].forEach((b, i) => b.lastChild.animate([{ opacity: 0, transform: 'translateX(-1.4vw)' }, { opacity: 1, transform: 'none' }], { duration: 170, delay: delay * 1000 + 400 + i * 46, easing: OUT, fill: 'backwards' }))
    if (!this.calm()) [...list.children].forEach((b, i) => b.firstChild.animate([{ opacity: 0, transform: `translate(${back ? -46 : 60}vw,${(i - 1.5) * -5}vh) skewX(${back ? 38 : -38}deg) scale(1.25)` }, { opacity: 1, transform: `translate(${back ? 2 : -2}vw,0) skewX(${back ? -9 : 9}deg)`, offset: .62 }, { opacity: 1, transform: 'none' }], { duration: 430, delay: delay * 1000 + 110 + i * 46, easing: OUT, fill: 'backwards', composite: 'add' }))
    this.pick(focus, true); this.shard(true, delay * 1000 + 200)
  }
  relabel(items) { this.items = items; [...$('items').children].forEach((b, i) => { const v = b.lastChild; if (v.textContent !== (items[i].value ?? '')) { v.textContent = items[i].value ?? ''; b.setAttribute('aria-label', `${items[i].name}, ${v.textContent}`); if (!this.calm()) v.animate([{ transform: 'translateY(-90%) rotate(-12deg)', opacity: 0 }, { transform: 'translateY(9%) rotate(2deg)', opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 240, easing: OUT }) } }) }
  measure() { this.rects = [...$('items').children].map(b => { const r = b.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom } }) }
  pick(i, quiet) {
    const all = [...$('items').children]; this.focus = i
    all.forEach((b, k) => { k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); b.style.setProperty('--away', k === i ? 0 : Math.sign(k - i) / Math.abs(k - i)) })
    if (quiet) return
    this.shard(false)
    if (!this.calm()) [...all[i].firstChild.children].forEach((l, k) => l.animate([{ transform: 'none' }, { transform: `translateY(${k % 2 ? 16 : -20}%) rotate(${k % 2 ? 7 : -8}deg)`, offset: .35 }, { transform: 'none' }], { duration: 230, delay: k * 13, easing: OUT }))
  }
  slab(i, wide = 1, grow = 0) {
    const b = $('items').children[i], v = b.lastChild, r = this.rects[i], w = b.firstChild.offsetWidth * 1.24 + (b.lastChild.textContent ? b.lastChild.offsetWidth + innerWidth * .05 : 0), h = Math.max(Math.min((r.bottom - r.top) * .5, b.firstChild.offsetHeight * .78), v.textContent ? v.offsetHeight * .95 : 0) * wide + grow, y = (r.top + r.bottom) / 2, x = parseFloat(getComputedStyle(b).paddingLeft) + r.left, t = Math.tan((parseFloat(b.style.getPropertyValue('--r')) || 0) * Math.PI / 180), e = innerWidth * .05
    if (v.textContent) b.style.setProperty('--drop', `${((v.offsetLeft + v.offsetWidth / 2 + e + r.left - x) * t).toFixed(1)}px`) // nilainya ikut miring bersama bilahnya
    const p = (u, v) => `${u.toFixed(1)}px ${(y + v + (u - x) * t).toFixed(1)}px`
    return `polygon(${p(x - e * 1.5 - grow, h * .5)},${p(x - e * .5, -h * 1.06)},${p(x + w + e * .5, -h * .84)},${p(x + w + e * 1.9 + grow, h * .1)},${p(x + w + e * .2, h * .96)})`
  }
  // Sorotan melesat: menipis menjadi garis tebasan dari pilihan lama ke yang baru, lalu membuka lagi.
  shard(still, delay = 0) {
    if (this.focus < 0 || !this.rects?.[this.focus]) return
    for (const [id, grow, lag] of [['s2', innerHeight * .012, 34], ['s1', 0, 0]]) {
      const e = $(id), a = getComputedStyle(e).clipPath, to = this.slab(this.focus, 1, grow); e.getAnimations().forEach(n => n.cancel()); e.style.clipPath = to; if (this.calm()) continue
      if (still) { e.animate([{ clipPath: this.slab(this.focus, .02), opacity: 0 }, { clipPath: this.slab(this.focus, .04), opacity: 1, offset: .3 }, { clipPath: this.slab(this.focus, 1.22, grow), offset: .7 }, { clipPath: to }], { duration: 330, delay: delay + lag, easing: OUT, fill: 'backwards' }); continue }
      const A = a.match(/-?[\d.]+px/g)?.map(parseFloat), B = to.match(/-?[\d.]+px/g).map(parseFloat); let mid = to
      if (A?.length === B.length) { const cy = q => q.filter((_, i) => i % 2).reduce((s, v) => s + v, 0) / 5, ya = cy(A), yb = cy(B), lx = Math.min(A[0], B[0]), rx = Math.max(A[6], B[6]), d = Math.sign(yb - ya) || 1, th = innerHeight * .012, y0 = d > 0 ? ya : yb, y1 = d > 0 ? yb : ya; mid = `polygon(${lx}px ${y1}px,${lx + 60}px ${y1 - th}px,${rx - 60}px ${y0 - th}px,${rx + 40}px ${y0}px,${(lx + rx) / 2}px ${(y0 + y1) / 2 + th}px)` }
      e.animate([{ clipPath: a.startsWith('polygon') ? a : to, easing: IN }, { clipPath: mid, offset: .34, easing: OUT }, { clipPath: this.slab(this.focus, 1.2, grow), offset: .72 }, { clipPath: to }], { duration: 250, delay: lag, fill: 'backwards' })
    }
  }
  // Pilihan ditebas: kata terpilih terbang ke tempat judul, sisanya terlempar. Halaman baru masuk di saat yang sama.
  leave(i, { title = false, back = false } = {}) {
    const all = [...$('items').children], ghosts = $('ghosts'); if (this.calm()) return
    all.forEach((b, k) => {
      const w = b.firstChild, c = w.cloneNode(true), s = getComputedStyle(w); c.className = 'word ghost'; c.style.cssText = `left:${b.getBoundingClientRect().left + parseFloat(getComputedStyle(b).paddingLeft)}px;top:${(this.rects[k].top + this.rects[k].bottom) / 2 - w.offsetHeight / 2}px;font-size:${s.fontSize};transform:${s.transform};color:${s.color}`; ghosts.append(c); const base = s.transform === 'none' ? '' : s.transform
      if (k !== i) c.animate([{ transform: base, opacity: 1 }, { transform: `translate(${back ? 60 : -52}vw,${(k - i) * 12}vh) ${base} skewX(${back ? -40 : 40}deg)`, opacity: 0 }], { duration: 270, delay: Math.abs(k - i) * 22, easing: IN, fill: 'both' }).finished.finally(() => c.remove())
      else if (title) { const t = $('where').getBoundingClientRect(), size = parseFloat(getComputedStyle($('where')).fontSize) / parseFloat(s.fontSize);
        c.style.transform = 'none'; c.style.transformOrigin = '0 0'; const q = c.getBoundingClientRect(), ww = c.offsetWidth * size, x = innerWidth * .955 - ww - q.left, y = t.top - q.top
        c.animate([{ transform: `scale(1.24)`, color: '#d8ff2e' }, { transform: `translate(${x * .3}px,${y * .12}px) scale(1.5) rotate(-5deg)`, color: '#d8ff2e', offset: .35, easing: 'cubic-bezier(.6,0,.2,1)' }, { transform: `translate(${x}px,${y}px) scale(${size})`, color: '#fff' }], { duration: 520, easing: OUT, fill: 'both' }).finished.finally(() => c.remove()); $('where').animate([{ opacity: 0 }, { opacity: 0, offset: .97 }, { opacity: 1 }], { duration: 520 }) }
      else { // Dibelah dua.
        const d = c.cloneNode(true); ghosts.append(d); c.style.clipPath = 'polygon(-20% -20%,120% -20%,120% 34%,-20% 66%)'; d.style.clipPath = 'polygon(-20% 66%,120% 34%,120% 130%,-20% 130%)'
        for (const [e, v] of [[c, -1], [d, 1]]) e.animate([{ transform: base }, { transform: `translate(${v * 1.5}vw,${v * 1.2}vh) ${base}`, offset: .3, easing: IN }, { transform: `translate(${v * 14}vw,${v * 30}vh) ${base} rotate(${v * 14}deg)`, opacity: 0 }], { duration: 480, easing: OUT, fill: 'both' }).finished.finally(() => e.remove()) }
    })
    for (const id of ['s1', 's2']) { const e = $(id); e.getAnimations().forEach(n => n.cancel()); e.animate([{ clipPath: getComputedStyle(e).clipPath }, { clipPath: this.slab(i, .03, 0), offset: .5 }, { clipPath: this.slab(i, 0, 0), opacity: 0 }], { duration: 190, easing: OUT, fill: 'forwards' }) }
    // Garis tebasan melintas selebar layar.
    const y = (this.rects[i].top + this.rects[i].bottom) / 2, line = $('slashline'); line.style.top = `${y}px`; line.animate([{ transform: 'rotate(-9deg) scaleX(0)', opacity: 1 }, { transform: 'rotate(-9deg) scaleX(1)', opacity: 1, offset: .4 }, { transform: 'rotate(-9deg) scale(1,0)', opacity: 1 }], { duration: 300, easing: OUT })
  }
  clear() { $('items').replaceChildren(); this.items = []; this.rects = []; this.focus = -1; $('where').textContent = ''; for (const id of ['s1', 's2']) { $(id).getAnimations().forEach(n => n.cancel()); $(id).style.clipPath = 'polygon(0 0,0 0,0 0,0 0,0 0)' } }
}
