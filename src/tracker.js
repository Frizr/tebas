// Kamera dan pelacak. Setiap frame hanya hidup di memori: kamera, worker, lalu dibuang.
export class Tracker {
  constructor(video, { onHand, onEnd, onLight }) {
    Object.assign(this, { video, onHand, onEnd, onLight, busy: false, waiting: null, arrivals: [], stream: null, last: 1 })
    this.stats = { delegate: null, cost: [], age: [], frames: 0, skipped: 0 }
  }
  load() {
    return this.ready ??= new Promise((resolve, reject) => {
      this.worker = new Worker(new URL('./tracker.worker.js', import.meta.url), { type: 'module' })
      const fail = () => { clearTimeout(late); this.worker?.terminate(); this.worker = null; this.ready = null; reject({ name: 'Tracker' }) }
      const late = setTimeout(fail, 45000)
      this.worker.onerror = fail
      this.worker.onmessage = ({ data }) => {
        if (data.type === 'ready') { clearTimeout(late); this.stats.delegate = data.delegate; resolve() }
        else if (data.type === 'error') { console.warn('Pelacak:', data.message); fail() }
        else {
          this.busy = false
          if (!this.stream) return
          this.feed()
          const now = performance.now(), s = this.stats
          s.frames++; s.cost.push(data.cost); s.age.push(now - data.seen)
          if (s.cost.length > 600) { s.cost.shift(); s.age.shift() }
          this.onHand(data.hand, data.seen, now)
        }
      }
      this.worker.postMessage({ type: 'init' })
    })
  }
  async open() {
    if (!navigator.mediaDevices?.getUserMedia) throw { name: 'SecurityError' }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 }, facingMode: 'user' } })
    this.stream = stream
    stream.getVideoTracks()[0].addEventListener('ended', () => { if (this.stream === stream) this.onEnd() })
    this.video.srcObject = stream
    try { await this.video.play(); if (!this.stats.delegate) this.onLight(); await this.load() } catch (error) { this.close(); throw error }
    if (this.stream === stream) this.watch(stream)
  }
  watch(stream) {
    this.video.requestVideoFrameCallback((now, meta) => {
      if (this.stream !== stream) return
      this.watch(stream)
      const t = performance.now(), seen = meta.captureTime > t - 250 && meta.captureTime <= t ? meta.captureTime : now
      this.arrivals.push(t); if (this.arrivals.length > 40) this.arrivals.shift()
      // Simpan hanya frame terbaru. Begitu pelacak lega, frame itu langsung diproses, bukan menunggu frame berikutnya.
      if (this.waiting) this.stats.skipped++
      this.waiting = { seen }
      this.feed()
    })
  }
  feed() {
    if (this.busy || !this.waiting) return
    const { seen } = this.waiting; this.waiting = null; this.busy = true
    try {
      const frame = new VideoFrame(this.video)
      this.last = Math.max(this.last + 1, Math.round(performance.now()))
      this.worker.postMessage({ type: 'frame', frame, at: this.last, seen }, [frame])
    } catch { this.busy = false }
  }
  get camera() { return this.stream?.getVideoTracks()[0]?.label ?? '' }
  // Laju kamera sebenarnya. Webcam sering turun ke 15 fps saat ruangan gelap.
  get fps() { const a = this.arrivals; return a.length < 10 ? 0 : (a.length - 1) * 1000 / (a.at(-1) - a[0]) }
  close() {
    this.stream?.getTracks().forEach(t => t.stop())
    this.stream = null; this.busy = false; this.waiting = null; this.arrivals = []
    this.video.srcObject = null
  }
}
