// Webcam hanya memberi 15-30 posisi per detik, dan setiap posisi sudah terlambat. Layar butuh 60-144.
// Motion menyaring ukuran, menebak posisi saat ini dari kecepatannya, lalu melebur koreksi tanpa lompatan.
export class Motion {
  constructor(size, { still = 1.5, chase = 120, ahead = 160, blend = 36 } = {}) {
    Object.assign(this, { size, still, chase, ahead, blend })
    this.x = new Float64Array(size); this.v = new Float64Array(size); this.gap = new Float64Array(size); this.out = new Float64Array(size)
    this.reset()
  }
  reset() { this.t = 0; this.since = 0; this.live = false }
  // values: posisi terukur; at: kapan kamera mengambilnya; now: kapan hasilnya tiba.
  measure(values, at, now = at) {
    if (!this.live || at - this.t > 400) {
      for (let i = 0; i < this.size; i++) { this.x[i] = values[i]; this.v[i] = 0; this.gap[i] = 0 }
      this.t = at; this.since = now; this.live = true; return
    }
    const dt = (at - this.t) / 1000
    if (dt < .002) return
    const before = Float64Array.from(this.at(now))
    // Semua sumbu memakai kepekaan yang sama supaya arah gerakan tidak melengkung.
    let speed = 0
    for (let i = 0; i < this.size; i++) speed = Math.max(speed, Math.abs(values[i] - this.x[i]) / dt * .5 + Math.abs(this.v[i]) * .5)
    const a = 1 / (1 + 1 / (2 * Math.PI * (this.still + this.chase * speed) * dt)), b = a * a / (2 - a)
    for (let i = 0; i < this.size; i++) {
      const guess = this.x[i] + this.v[i] * dt, miss = values[i] - guess
      this.x[i] = guess + a * miss; this.v[i] += b * miss / dt
    }
    this.t = at; this.since = now
    this.gap.fill(0)
    const after = this.at(now)
    for (let i = 0; i < this.size; i++) this.gap[i] = before[i] - after[i]
  }
  at(now) {
    // Tebakan melandai, supaya tangan yang tiba-tiba hilang tidak melesat keluar layar.
    const h = this.ahead * (1 - Math.exp(-Math.max(0, now - this.t) / this.ahead)) / 1000, k = Math.exp(-Math.max(0, now - this.since) / this.blend)
    for (let i = 0; i < this.size; i++) this.out[i] = this.x[i] + this.v[i] * h + this.gap[i] * k
    return this.out
  }
}
