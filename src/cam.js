import { BONES } from './pose.js'
// Monitor kecil kiri bawah: gambar pemain, dicerminkan, dengan rangka tangannya.
export class CamView {
  constructor(canvas, video) { this.c = canvas.getContext('2d', { alpha: false }); this.canvas = canvas; this.video = video; canvas.width = 480; canvas.height = 360 }
  // flip: kamera ini sudah mencerminkan gambarnya; titik tangan yang masuk sudah dibalik.
  draw(hand, tone, flip = false) {
    const { c, canvas: { width: w, height: h }, video: v } = this
    if (!v.videoWidth) return
    const s = Math.max(w / v.videoWidth, h / v.videoHeight), vw = v.videoWidth * s, vh = v.videoHeight * s
    c.save(); c.translate(w, 0); c.scale(-1, 1); if (flip) { c.translate(w, 0); c.scale(-1, 1) } c.drawImage(v, (w - vw) / 2, (h - vh) / 2, vw, vh); if (flip) { c.translate(w, 0); c.scale(-1, 1) }
    c.fillStyle = 'rgba(3,8,43,.3)'; c.fillRect(0, 0, w, h)
    if (hand) {
      const at = p => [(w - vw) / 2 + p.x * vw, (h - vh) / 2 + p.y * vh]
      c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (const [a, b] of BONES) { c.moveTo(...at(hand[a])); c.lineTo(...at(hand[b])) }
      c.globalCompositeOperation = 'lighter'; c.strokeStyle = tone; c.globalAlpha = .35; c.lineWidth = 13; c.stroke(); c.globalAlpha = 1; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.stroke()
      c.globalCompositeOperation = 'source-over'; c.fillStyle = '#fff'
      for (const i of [8, 12]) { c.beginPath(); c.arc(...at(hand[i]), 8, 0, 7); c.fill() }
    }
    c.restore()
  }
  clear() { this.c.fillStyle = '#05070d'; this.c.fillRect(0, 0, this.canvas.width, this.canvas.height) }
}
