// Pedang kertas di menu: HP dan bilahnya dilipat dari bidang rata, dan arahnya selalu arah HP pemain.
import { turn } from './gerak.js'
const INK = '#03082b', LIGHT = [-.45, .62, .64], TONE = ['#1f56ff', '#4fb8ff', '#bfeeff', '#ffffff'], T = .95, C = Math.cos(T), S = Math.sin(T)
const faces = [], quad = (a, b, c, d, kind) => faces.push({ p: [a, b, c, d], kind })
{ // HP: balok pipih; ujung atasnya pangkal bilah
  const w = .115, a = -.24, b = .2, z = .026, c = .03, ring = [[-w, a + c], [-w + c, a], [w - c, a], [w, a + c], [w, b - c], [w - c, b], [-w + c, b], [-w, b - c]]
  faces.push({ p: ring.map(([x, y]) => [x, y, z]), kind: 'layar' }, { p: [...ring].reverse().map(([x, y]) => [x, y, -z]), kind: 'hp' })
  ring.forEach((p, i) => { const q = ring[(i + 1) % 8]; quad([...p, -z], [...q, -z], [...q, z], [...p, z], 'hp') })
  faces.push({ p: [[0, .12, z + .002], [-.07, .0, z + .002], [.07, .0, z + .002]], kind: 'panah' })
  const sect = [[.2, .062], [.86, .055], [1.06, .04], [1.24, 0]], at = ([y, r]) => [[r, y, 0], [0, y, r * .42], [-r, y, 0], [0, y, -r * .42]]
  for (let i = 0; i < 3; i++) { const A = at(sect[i]), B = at(sect[i + 1]); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; quad(A[n], A[k], B[k], B[n], 'bilah') } }
}
export function drawSword(g, q, { hot = 0 } = {}) {
  const W = g.canvas.width, F = W * 1.18
  // Dilihat dari belakang atas, supaya pedang yang menunjuk ke layar tetap terbaca panjang.
  const see = p => { const [x, y, z] = turn(q, p); return [x, y * C - z * S, y * S + z * C] }
  const put = ([x, y, z]) => { const k = F / (2.35 - z); return [W * .47 + x * k, W * .66 - y * k] }
  const list = faces.map(f => { const v = f.p.map(see), a = v[0], b = v[1], c = v[2], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], h = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]], l = Math.hypot(...n) || 1, s = v.map(put)
    let area = 0; s.forEach((p, i) => { const r = s[(i + 1) % s.length]; area += p[0] * r[1] - r[0] * p[1] })
    return { f, s, area, z: v.reduce((m, p) => m + p[2], 0) / v.length + (f.kind === 'panah' ? .05 : 0), light: (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / l } }).filter(k => k.area < 0).sort((a, b) => a.z - b.z)
  const path = s => { g.beginPath(); s.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath() }
  g.clearRect(0, 0, W, W); g.lineJoin = 'miter'; g.miterLimit = 3
  g.save(); g.translate(W * .03, W * .034); g.fillStyle = g.strokeStyle = '#0a1a8f'; g.lineWidth = W * .022; for (const k of list) { path(k.s); g.fill(); g.stroke() } g.restore()
  g.strokeStyle = INK; g.lineWidth = W * .026; for (const k of list) { path(k.s); g.stroke() }
  for (const k of list) { const t = Math.max(0, Math.min(3, Math.floor((k.light + .2) * 2.6))); path(k.s); g.fillStyle = k.f.kind === 'panah' ? '#d8ff2e' : k.f.kind === 'layar' ? '#1238ff' : hot > .5 && k.f.kind === 'bilah' ? '#d8ff2e' : k.f.kind === 'hp' ? TONE[Math.min(2, t)] : TONE[Math.max(1, t)]; g.fill(); g.strokeStyle = g.fillStyle; g.lineWidth = 1.2; g.stroke() }
}
