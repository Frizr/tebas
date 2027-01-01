// Tangan origami: 21 titik menjadi lipatan kertas bersudut. Dipakai tangan pemain, peraga tutorial, dan siluet lirik.
const FINGERS = [[17, 18, 19, 20], [13, 14, 15, 16], [9, 10, 11, 12], [5, 6, 7, 8]], WIDE = [.105, .118, .125, .122]
const PALM = [1, 2, 5, 9, 13, 17, 0]

function strip(points, widths) {
  // Sisi kiri dan kanan sebuah jari, dengan sendi menyiku seperti kertas dilipat.
  const n = points.length, left = [], right = []
  for (let i = 0; i < n; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = widths[i]
    left.push([points[i][0] + dy / l * w, points[i][1] - dx / l * w]); right.push([points[i][0] - dy / l * w, points[i][1] + dx / l * w])
  }
  return [left, right]
}
// pose: titik dalam panjang telapak; unit: piksel per telapak.
export function drawHand(g, pose, cx, cy, unit, { light = '#ffffff', mid = '#bfeeff', dark = '#4fb8ff', ink = '#03082b', blade = null, hot = 0, flat = null, arm = 1.5, drop = null } = {}) {
  const P = pose.map(([x, y]) => [cx + x * unit, cy + y * unit]), shapes = []
  const add = (pts, tone) => shapes.push([pts, flat ?? tone])
  const [wx, wy] = P[0], mx = (P[5][0] + P[17][0]) / 2, my = (P[5][1] + P[17][1]) / 2, al = Math.hypot(wx - mx, wy - my) || 1, ax = (wx - mx) / al, ay = (wy - my) / al, w = unit * .27
  if (arm) { const e = [wx + ax * unit * arm, wy + ay * unit * arm]; add([[wx - ay * w, wy + ax * w], [wx + ax * unit * .05, wy + ay * unit * .05], e, [e[0] - ay * w * 1.35, e[1] + ax * w * 1.35]], dark); add([[wx + ay * w, wy - ax * w], [wx + ax * unit * .05, wy + ay * unit * .05], e, [e[0] + ay * w * 1.35, e[1] - ax * w * 1.35]], mid) }
  const c = PALM.reduce((s, i) => [s[0] + P[i][0] / PALM.length, s[1] + P[i][1] / PALM.length], [0, 0])
  const rim = [[wx - ay * w, wy + ax * w], P[1], P[2], P[5], P[9], P[13], P[17], [wx + ay * w, wy - ax * w]].map(([x, y]) => { const dx = x - c[0], dy = y - c[1], l = Math.hypot(dx, dy) || 1; return [x + dx / l * unit * .11, y + dy / l * unit * .11] })
  const tones = [mid, light, mid, light, mid, light, dark, mid]
  rim.forEach((p, i) => add([c, p, rim[(i + 1) % rim.length]], tones[i]))
  FINGERS.forEach((f, k) => {
    const pts = f.map(i => P[i]), r = WIDE[k] * unit, on = blade && k > 1, a = pts[2], b = pts[3], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, end = [b[0] + (b[0] - a[0]) / l * r * 1.1, b[1] + (b[1] - a[1]) / l * r * 1.1]
    const [L, R] = strip(pts, [r * 1.1, r, r * .94, r * .7]), A = on ? '#ffffff' : light, B = on ? blade : mid
    for (let i = 0; i < 3; i++) { add([pts[i], pts[i + 1], L[i + 1], L[i]], i % 2 ? B : A); add([pts[i], pts[i + 1], R[i + 1], R[i]], i % 2 ? dark : B) }
    add([L[3], end, pts[3]], A); add([R[3], end, pts[3]], B)
  })
  const th = [1, 2, 3, 4].map(i => P[i]), r = unit * .13, [L, R] = strip(th, [r * 1.2, r * 1.15, r, r * .72])
  for (let i = 0; i < 3; i++) { add([th[i], th[i + 1], L[i + 1], L[i]], i % 2 ? mid : light); add([th[i], th[i + 1], R[i + 1], R[i]], i % 2 ? dark : mid) }
  add([L[3], [th[3][0] + (th[3][0] - th[2][0]) * .3, th[3][1] + (th[3][1] - th[2][1]) * .3], R[3]], light)
  const path = pts => { g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath() }
  g.lineJoin = 'miter'; g.miterLimit = 2.5
  if (drop) { g.save(); g.translate(unit * drop[0], unit * drop[1]); g.fillStyle = g.strokeStyle = drop[2]; g.lineWidth = unit * .07; for (const [p] of shapes) { g.beginPath(); path(p); g.fill(); g.stroke() } g.restore() }
  if (!flat) { g.strokeStyle = ink; g.lineWidth = unit * .085; g.beginPath(); for (const [p] of shapes) path(p); g.stroke() }
  for (const [p, tone] of shapes) { g.beginPath(); path(p); g.fillStyle = tone; g.fill(); g.strokeStyle = tone; g.lineWidth = 1; g.stroke() }
  if (hot > .01 && !flat) { g.globalAlpha = hot * .8; g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#d8ff2e'; g.fillRect(cx - unit * 3, cy - unit * 3, unit * 6, unit * 6); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 }
}
