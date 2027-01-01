// Membaca 21 titik tangan: dua jari sebagai bilah, tangan menutup sebagai OK, telapak terbuka untuk masuk.
// Titik: {x,y} 0..1 dalam gambar kamera yang belum dicerminkan. aspect = lebar/tinggi gambar.
const dist = (a, b, aspect) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))

export function palmSize(p, aspect) {
  // Dua ukuran, karena telapak yang miring memendekkan salah satunya.
  return Math.max(dist(p[0], p[9], aspect), dist(p[5], p[17], aspect) * 1.25, 1e-4)
}
const reach = (p, tip, joint, aspect) => dist(p[tip], p[0], aspect) / Math.max(1e-4, dist(p[joint], p[0], aspect))

export function isOpenPalm(p, aspect) {
  return [[8, 6], [12, 10], [16, 14], [20, 18]].every(([tip, joint]) => reach(p, tip, joint, aspect) > 1.12)
    && dist(p[4], p[8], aspect) / palmSize(p, aspect) > .5
}

// Seberapa terbuka telunjuk dan jari tengah: sekitar 1.35 saat lurus, di bawah 1 saat mengepal.
export const openness = (p, aspect) => (reach(p, 8, 6, aspect) + reach(p, 12, 10, aspect)) / 2

// Ujung bilah: di antara telunjuk dan jari tengah, lebih condong ke yang lebih lurus.
// Saat jari mengarah ke samping, pelacak sering mengira salah satunya tertekuk.
export function tip(p, aspect) {
  const k = { x: (p[5].x + p[9].x) / 2, y: (p[5].y + p[9].y) / 2 }, s = palmSize(p, aspect)
  const a = Math.exp(6 * dist(p[8], k, aspect) / s), b = Math.exp(6 * dist(p[12], k, aspect) / s), w = a / (a + b)
  return { x: p[8].x * w + p[12].x * (1 - w), y: p[8].y * w + p[12].y * (1 - w) }
}

// Menutup tangan = OK. Dua ambang supaya tidak bergetar, harus terbuka dulu, dan harus terbaca dua kali:
// jari yang sesaat mengarah ke kamera juga terlihat pendek.
export class Fist {
  constructor({ close = 1, open = 1.14, hold = 45 } = {}) { Object.assign(this, { close, open, hold }); this.reset() }
  reset() { this.armed = false; this.closed = false; this.since = 0; this.ratio = 1.35 }
  update(ratio, ms) {
    this.ratio = ratio
    if (ratio > this.open) { this.armed = true; this.closed = false; this.since = 0; return false }
    if (ratio >= this.close) { this.since = 0; return false }
    this.since ||= ms
    if (!this.armed || ms - this.since < this.hold && ms !== this.since || ms === this.since) return false
    this.armed = false; this.closed = true; return true
  }
  get amount() { return clamp((1.28 - this.ratio) / (1.28 - this.close)) }
}

// Menutup tangan menurunkan ujung jari, jadi kursor ikut bergeser. Pilihan dibekukan sejak jari MULAI menutup,
// dibanding bukaan jari beberapa saat terakhir.
export class Aim {
  constructor({ drop = .93, relax = 700 } = {}) { this.drop = drop; this.relax = relax; this.reset() }
  reset() { this.peak = 0; this.t = 0 }
  // true: kursor boleh memindahkan pilihan.
  free(ratio, ms) {
    // Puncak turun pelan, supaya tangan yang santai setengah terbuka tetap bisa memilih.
    this.peak = Math.max(ratio, ratio + (this.peak - ratio) * Math.exp(-Math.max(0, ms - this.t) / this.relax)); this.t = ms
    return ratio > this.peak * this.drop
  }
}

// Setengah lebar daerah gerak kursor di gambar kamera. Makin kecil, makin sedikit tangan perlu bergerak.
export const REACH = { dekat: .17, sedang: .25, lebar: .34 }
export function toScreen(point, reach = REACH.sedang) {
  // Dicerminkan: tangan ke kanan, kursor ke kanan.
  return { x: clamp(.5 + (.5 - point.x) / (2 * reach)), y: clamp(.5 + (point.y - .45) / (2 * reach)) }
}

// Bilah di bidang tebas (x -1.7..1.7, y -1..1). Diukur dalam panjang telapak dan berpusat di tempat tangan beristirahat,
// jadi duduk jauh, dekat, atau di pinggir kamera terasa sama. Pangkalnya buku jari, arahnya dua jari.
export const LENGTH = 1.15, REST = -.12
export class Sword {
  constructor() { this.reset() }
  reset() { this.home = null; this.size = 0; this.t = 0 }
  read(p, aspect, ms, gain = 1) {
    const kx = (p[5].x + p[9].x) / 2 * aspect, ky = (p[5].y + p[9].y) / 2, s = palmSize(p, aspect), dt = Math.min(200, ms - this.t); this.t = ms
    if (!this.home) { this.home = [kx, ky]; this.size = s }
    // Titik istirahat bergeser pelan. Tangan yang pindah jauh dan menetap menjadi pusat baru.
    const k = 1 - Math.exp(-dt / 3500); this.at = [kx, ky]; this.home[0] += (kx - this.home[0]) * k; this.home[1] += (ky - this.home[1]) * k
    this.size += (s - this.size) * (1 - Math.exp(-dt / (s > this.size ? 500 : 1800)))
    const e = tip(p, aspect), dx = -(e.x * aspect - kx) / this.size, dy = -(e.y - ky) / this.size, long = Math.hypot(dx, dy) || 1e-4
    const len = LENGTH * clamp(long / .92, .34, 1)
    return [-(kx - this.home[0]) / this.size * .8 * gain, REST - (ky - this.home[1]) / this.size * .8 * gain, dx / long * len, dy / long * len]
  }
}
// Titik bilah yang dinilai: ujung, tengah, dan pangkal.
export const edge = ([x, y, dx, dy]) => [1, .5, 0].map(k => ({ x: x + dx * k, y: y + dy * k }))

// Pilihan terdekat menempel; pindah hanya kalau kursor jelas lebih dekat ke pilihan lain.
export function nearest(rects, x, y, current = -1, stick = 26) {
  const away = r => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
  let best = -1, score = Infinity
  rects.forEach((r, i) => {
    const d = away(r) - (i === current ? stick : 0)
    if (d < score) { score = d; best = i }
  })
  return best
}

// Telapak terbuka yang ditahan diam = jeda atau kembali. Harus ditutup dulu sebelum bisa dipakai lagi,
// jadi tangan yang masih terbuka dari layar sebelumnya tidak menekan apa pun.
export class Palm {
  constructor({ need = 850, still = 1.6 } = {}) { Object.assign(this, { need, still }); this.reset() }
  reset() { this.armed = false; this.held = 0; this.off = 0; this.t = 0; this.at = null }
  update(p, aspect, ms) {
    const open = isOpenPalm(p, aspect), dt = Math.min(120, this.t ? ms - this.t : 0), s = palmSize(p, aspect), at = [(p[5].x + p[17].x) / 2 * aspect, (p[5].y + p[17].y) / 2]
    const speed = this.at && dt ? Math.hypot(at[0] - this.at[0], at[1] - this.at[1]) / s / dt * 1000 : 0; this.t = ms; this.at = at
    if (!open) { this.off += dt; if (this.off > 120) this.armed = true } else this.off = 0
    this.held = open && this.armed && speed < this.still ? this.held + dt : Math.max(0, this.held - dt * 3)
    if (this.held < this.need) return false
    this.armed = false; this.held = 0; return true
  }
  // Sepertiga detik pertama tidak ditampilkan, supaya tidak berkedip setiap tangan terbuka sebentar.
  get amount() { return clamp((this.held - 250) / (this.need - 250)) }
}

// Pindah ke kanan. Mengembalikan arah di gambar kamera (-1 atau 1), atau 0. Pemain diminta menggeser tangan ke KANAN-nya,
// jadi arah di gambar memberi tahu apakah kamera ini sudah mencerminkan gambarnya. Patokannya tempat tangan ditahan diam
// tepat sebelumnya, bukan lajunya: gerakan kembali ke tengah tidak bisa terbaca sebagai arah sebaliknya, dan sapuan yang
// buram atau hilang sesaat tetap terbaca begitu tangannya muncul lagi.
export class Swipe {
  constructor({ far = 1.2, stay = 90 } = {}) { Object.assign(this, { far, stay }); this.reset() }
  reset() { this.home = null; this.side = 0; this.since = 0 }
  update(p, aspect, ms) {
    const x = (p[0].x + p[9].x) / 2 * aspect; this.home ??= [x, palmSize(p, aspect)]
    const away = (x - this.home[0]) / this.home[1], side = Math.abs(away) < this.far ? 0 : Math.sign(away)
    if (side !== this.side) { this.side = side; this.since = ms }
    return side && ms - this.since >= this.stay ? side : 0
  }
}
