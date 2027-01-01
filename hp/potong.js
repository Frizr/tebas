// Membelah benda cembung dengan satu bidang. Titik = [x, y, z, u, v].
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const norm = a => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n] }

// Benda = { side: segitiga kulit, cap: segitiga penampang lama, cut: segitiga penampang baru }.
// Balok bersisi miring di semua tepinya. Gambarnya: x 0 sampai .45 tanda tebas (depan), .45 sampai .9 muka polos, sisanya tepi menyala.
export function block(size, bevel = size * .11) {
  const h = size / 2, i = h - bevel, side = [], axes = [[0, 1, 2], [1, 2, 0], [2, 0, 1]]
  const at = (a, x, y, z) => { const p = [0, 0, 0]; p[a[0]] = x; p[a[1]] = y; p[a[2]] = z; return p }
  const add = (pts, uv) => { const [p, q, r] = pts, n = cross([0, 1, 2].map(k => q[k] - p[k]), [0, 1, 2].map(k => r[k] - p[k])), c = [0, 1, 2].map(k => pts.reduce((s, v) => s + v[k], 0)), l = pts.map((v, k) => [...v, ...uv[k]]); if (dot(n, c) < 0) l.reverse(); for (let k = 1; k + 1 < l.length; k++) side.push([l[0], l[k], l[k + 1]]) }
  for (const a of axes) for (const s of [1, -1]) {
    const front = a[2] === 2 && s === 1, u0 = front ? 0 : .45, pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    add(pts.map(([x, y]) => at(a, x * i, y * i, s * h)), pts.map(([x, y]) => { const p = at(a, x, y, 0); return front ? [u0 + (p[0] + 1) * .225, (p[1] + 1) / 2] : [u0 + (x + 1) * .225, (y + 1) / 2] }))
    for (const t of [1, -1]) add([at(a, s * h, t * i, -i), at(a, s * h, t * i, i), at(a, s * i, t * h, i), at(a, s * i, t * h, -i)], [[.92, 0], [.92, 1], [.98, 1], [.98, 0]])
  }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) add([[x * h, y * i, z * i], [x * i, y * h, z * i], [x * i, y * i, z * h]], [[.95, .4], [.95, .5], [.96, .45]])
  return { side, cap: [], cut: [] }
}

export function split(body, n, d) { // bidang: n·p = d. Hasil [sisi atas bidang, sisi bawah], atau null bila tidak terbelah.
  const up = { side: [], cap: [], cut: [] }, down = { side: [], cap: [], cut: [] }, rim = []
  for (const kind of ['side', 'cap', 'cut']) for (const tri of body[kind]) {
    const s = tri.map(p => dot(n, p) - d), to = kind === 'side' ? 'side' : 'cap'
    if (s.every(v => v >= 0)) { up[to].push(tri); continue }
    if (s.every(v => v <= 0)) { down[to].push(tri); continue }
    const a = [], b = []
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3
      if (s[i] >= 0) a.push(tri[i]); if (s[i] <= 0) b.push(tri[i])
      if (s[i] * s[j] < 0) { const m = lerp(tri[i], tri[j], s[i] / (s[i] - s[j])); a.push(m); b.push(m); rim.push(m) } else if (s[i] === 0) rim.push(tri[i])
    }
    for (const [list, out] of [[a, up], [b, down]]) for (let i = 1; i + 1 < list.length; i++) out[to].push([list[0], list[i], list[i + 1]])
  }
  if (rim.length < 3) return null
  const mid = [0, 1, 2].map(i => rim.reduce((s, p) => s + p[i], 0) / rim.length)
  const e1 = norm(cross(Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], n)), e2 = cross(n, e1)
  const ring = rim.map(p => { const q = [p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]]; return { x: dot(q, e1), y: dot(q, e2), p } }).sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x))
  const far = Math.max(...ring.map(q => Math.hypot(q.x, q.y))) || 1, at = q => [q.p[0], q.p[1], q.p[2], .5 + q.x / far / 2, .5 + q.y / far / 2], hub = [...mid, .5, .5]
  ring.forEach((q, i) => { const r = ring[(i + 1) % ring.length]; down.cut.push([hub, at(q), at(r)]); up.cut.push([hub, at(r), at(q)]) })
  return [up, down]
}
export const all = b => [...b.side, ...b.cap, ...b.cut]
export const volume = b => all(b).reduce((s, [p, q, r]) => s + dot(p, cross(q, r)) / 6, 0)
export function centre(b) {
  let v = 0; const c = [0, 0, 0]
  for (const [p, q, r] of all(b)) { const w = dot(p, cross(q, r)); v += w; for (let i = 0; i < 3; i++) c[i] += w * (p[i] + q[i] + r[i]) / 4 }
  return c.map(x => x / (v || 1))
}
