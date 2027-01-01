// Hitungan arah pedang, dipakai HP dan laptop. Kuaternion = [x, y, z, w].
// Badan pedang memakai sumbu HP: x ke kanan layar HP, y ke ujung atas HP (arah bilah), z keluar dari layar HP.
export const mul = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
  aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
  aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz]
export const conj = ([x, y, z, w]) => [-x, -y, -z, w]
export const turn = (q, [x, y, z]) => mul(mul(q, [x, y, z, 0]), conj(q)).slice(0, 3)
const about = (axis, a) => { const q = [0, 0, 0, Math.cos(a / 2)]; q[axis] = Math.sin(a / 2); return q }
export const unit = q => { const n = Math.hypot(...q) || 1; return q.map(v => v / n) }

// deviceorientation (derajat) menjadi arah HP di bumi: x timur, y utara, z atas. Urutannya Z-X-Y menurut spesifikasi W3C.
export const fromEvent = (alpha, beta, gamma) => { const r = Math.PI / 180; return mul(mul(about(2, alpha * r), about(0, beta * r)), about(1, gamma * r)) }

// Ke mana HP menghadap saat diketuk. HP rebah: ujung atasnya. HP tegak: punggungnya, karena layarnya menghadap pemain.
export function heading(q) {
  const tip = turn(q, [0, 1, 0]), f = Math.hypot(tip[0], tip[1]) > .5 ? tip : turn(q, [0, 0, -Math.sign(tip[2]) || -1])
  return Math.atan2(-f[0], f[1])
}
// Hanya putaran mendatar yang disamakan. Atas dan bawah selalu dari gravitasi, jadi tidak pernah melenceng.
const FLOOR = about(0, -Math.PI / 2)
export const toScreen = (q, yaw) => unit(mul(FLOOR, mul(about(2, -yaw), q)))

export function slerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1
  if (d < 0) { d = -d; s = -1 }
  if (d > .9995) return unit(a.map((v, i) => v + (s * b[i] - v) * t))
  const o = Math.acos(d), k = Math.sin(o), p = Math.sin((1 - t) * o) / k, q = s * Math.sin(t * o) / k
  return a.map((v, i) => v * p + b[i] * q)
}
export const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])))

// Jam HP dan jam laptop berbeda. Selisihnya diambil dari bolak-balik tercepat belakangan ini.
export class Clock {
  constructor() { this.list = [] }
  add(sent, phone, back) { this.list.push([back - sent, phone - (sent + back) / 2]); if (this.list.length > 40) this.list.shift() }
  get best() { return this.list.reduce((m, v) => v[0] < m[0] ? v : m, this.list[0] ?? [NaN, NaN]) }
  get trip() { return this.best[0] }
  get offset() { return this.best[1] }
}

// Arah pedang saat ini. Data terbaru sudah berumur beberapa milidetik, jadi putarannya diteruskan selama umur itu.
// Lajunya ikut diteruskan sebagian (bend), supaya awal dan akhir ayunan tidak tertinggal.
export class Pose {
  constructor({ cap = 45, lead = 8, bend = .6 } = {}) { Object.assign(this, { cap, lead, bend }); this.reset() }
  reset() { this.last = null; this.rate = [0, 0, 0]; this.gain = [0, 0, 0]; this.gap = 0 }
  add(t, q) {
    const old = this.last
    if (old && t <= old.t) return false // datang terlambat: sudah ada yang lebih baru
    this.last = { t, q }
    if (!old || t - old.t > 120) { this.rate = [0, 0, 0]; this.gain = [0, 0, 0]; this.gap = 0; return true }
    let d = mul(q, conj(old.q)); if (d[3] < 0) d = d.map(v => -v)
    const s = Math.hypot(d[0], d[1], d[2]), gap = t - old.t, k = s > 1e-6 ? 2 * Math.atan2(s, d[3]) / s / gap : 0, rate = [d[0] * k, d[1] * k, d[2] * k]
    this.gain = this.gap ? rate.map((v, i) => (v - this.rate[i]) / ((gap + this.gap) / 2)) : [0, 0, 0]
    this.rate = rate; this.gap = gap; return true
  }
  get speed() { return Math.hypot(...this.rate) * 1000 } // radian per detik
  at(t) {
    if (!this.last) return null
    const ahead = Math.max(0, Math.min(this.cap, t + this.lead - this.last.t)), slow = this.speed
    // Gerakan kecil tidak diteruskan, supaya pedang yang diam tidak bergetar.
    const k = Math.min(1, Math.max(0, (slow - .3) / 1.2)); if (!k || !ahead) return this.last.q
    let w = this.rate.map((v, i) => v + this.gain[i] * this.bend * (this.gap + ahead) / 2)
    if (w[0] * this.rate[0] + w[1] * this.rate[1] + w[2] * this.rate[2] < 0) w = [0, 0, 0] // sedang berhenti, bukan berbalik
    const r = Math.hypot(...w), a = Math.min(r * ahead * k, 1.2); if (a < 1e-5) return this.last.q
    const s = Math.sin(a / 2) / r
    return unit(mul([w[0] * s, w[1] * s, w[2] * s, Math.cos(a / 2)], this.last.q))
  }
}
// Arah bilah dari dua sudut (radian): kiri positif, lalu angkat. Dipakai mode mouse, yang tidak punya sensor.
export const aimed = (yaw, up) => unit(mul(about(1, yaw), about(0, up - Math.PI / 2)))
