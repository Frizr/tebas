import test from 'node:test'
import assert from 'node:assert/strict'
import { Motion } from '../src/motion.js'

const path = t => .5 + .16 * Math.sin(t / 1000 * 3.1) + .07 * Math.sin(t / 1000 * 7.3)
function run(fps, delay) {
  const m = new Motion(1), queue = [], shown = []; let next = 0, held = .5
  for (let t = 0; t < 8000; t += 1000 / 144) {
    while (next <= t) { queue.push([next, next + delay, path(next)]); next += 1000 / fps }
    while (queue.length && queue[0][1] <= t) { const [at, now, z] = queue.shift(); m.measure([z], at, now); held = z }
    if (t > 800) shown.push([t, m.at(t)[0], held])
  }
  return shown
}
test('tanpa lompatan di 15 fps: langkah antar gambar tidak pernah jauh dari gerakan asli', () => {
  const s = run(15, 45); let worst = 0
  for (let i = 1; i < s.length; i++) worst = Math.max(worst, Math.abs(s[i][1] - s[i - 1][1]))
  const fastest = (.16 * 3.1 + .07 * 7.3) / 144
  assert.ok(worst < fastest * 2.6, `${worst} vs ${fastest}`)
})
test('tebakan mengurangi jeda dibanding menampilkan posisi terakhir', () => {
  const s = run(30, 35); let guess = 0, raw = 0
  for (const [t, x, held] of s) { guess += (x - path(t)) ** 2; raw += (held - path(t)) ** 2 }
  assert.ok(guess < raw * .6, `${guess / raw}`)
})
test('tangan diam tidak bergetar', () => {
  const m = new Motion(1); let lo = 1, hi = 0
  for (let i = 0; i < 120; i++) { m.measure([.5 + (i % 2 ? .0025 : -.0025)], i * 33); if (i > 30) for (let k = 0; k < 33; k += 7) { const x = m.at(i * 33 + k)[0]; lo = Math.min(lo, x); hi = Math.max(hi, x) } }
  assert.ok(hi - lo < .005, String(hi - lo))
})
test('data berhenti: posisi melandai dan berhenti', () => {
  const m = new Motion(1); for (let i = 0; i < 20; i++) m.measure([i * .02], i * 33)
  const a = m.at(20 * 33 + 1000)[0], b = m.at(20 * 33 + 5000)[0]
  assert.ok(Math.abs(a - b) < .002); assert.ok(b < .38 + .11, String(b))
})
