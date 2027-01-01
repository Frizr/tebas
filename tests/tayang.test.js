import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Tube } from '../hp/tayang.js'
import { SONGS } from '../hp/tempat.js'

// Pemutar tiruan: videonya baru berjalan `slow` ms sesudah disuruh.
const set = (slow = 280) => {
  let now = 1000, due = []; const real = [performance.now, globalThis.setTimeout]; performance.now = () => now; globalThis.setTimeout = (f, ms) => { due.push([now + ms, f]) }
  const p = { state: 2, v: 0, go: null, stuck: false, playVideo() { p.go = now + slow }, pauseVideo() { p.state = 2; p.go = null }, seekTo(t) { p.v = t }, setVolume() {}, getPlayerState: () => p.state, getCurrentTime: () => p.v, getDuration: () => 200, loadVideoById(o) { p.again = (p.again ?? 0) + 1; p.v = o.startSeconds } }; let lost = 0
  const t = new Tube({ hidden: false }, () => {}, () => { lost++ }); t.player = p; t.shift = -.1
  const run = (ms, each) => { for (let i = 0; i < ms / 10; i++) { now += 10; for (const d of due.filter(d => d[0] <= now)) { due = due.filter(x => x !== d); d[1]() } if (p.go !== null && now >= p.go) { p.state = p.stuck ? 3 : 1; if (!p.stuck) p.v += .01 } const at = t.at(now); each?.(at) } return t.at(now) }
  return { t, p, run, lost: () => lost, now: () => now, end() { [performance.now, globalThis.setTimeout] = real } }
}
test('jam lagu menyatu dengan jam video tanpa mundur', () => {
  for (const slow of [120, 280, 700]) { const { t, p, run, now, end } = set(slow); t.play(-2.4, now()); let last = -9; const at = run(6000, v => { assert.ok(v >= last - 1e-9, 'mundur'); last = v }); assert.ok(t.rolled); assert.ok(Math.abs(at - (p.v - .1)) < .012, `${slow}: ${at - p.v + .1}`); end() }
})
test('video macet: baloknya menunggu, lalu lanjut', () => {
  const { t, p, run, now, end } = set(); t.play(-2.4, now()); const a = run(6000); p.stuck = true; const b = run(2000); assert.ok(b - a < .03, `jalan ${b - a}`); p.stuck = false; const c = run(2000); assert.ok(Math.abs(c - (p.v - .1)) < .03); end()
})
test('layar tersendat lama saat lagu mulai: tetap menyusul', () => { const { t, p, run, now, end } = set(); t.play(40, now()); const at = t.at; t.at = () => 0; run(4000); t.at = at; const v = run(6000); assert.ok(t.rolled && Math.abs(v - (p.v - .1)) < .05); end() })
test('YouTube berhenti di tengah: dicoba sekali lagi, lalu pemain diberi tahu', () => {
  const { t, p, run, now, lost, end } = set(); t.play(-1, now()); run(4000); p.stuck = true; run(5000); assert.equal(p.again, 1); assert.equal(lost(), 0); p.stuck = false; run(3000); assert.equal(lost(), 0)
  p.stuck = true; run(20000); assert.equal(p.again, 2); assert.equal(lost(), 1); end()
})
test('gambar yang sangat jarang tidak membuat balok mendahului lagu', () => {
  const { t, p, run, now, end } = set(); t.play(-1, now()); run(4000); const at = t.at, slow = () => { t.at = () => 0; run(600); t.at = at; return t.at(now()) - (p.v - .1) }
  for (let i = 0; i < 10; i++) { const k = p.v; p.go = now() + 200; const far = slow(); assert.ok(far < .25, `mendahului ${far}`); assert.ok(p.v > k) } end()
})
test('lanjut dari tengah lagu', () => { const { t, p, run, now, end } = set(); t.play(40, now()); const at = run(3000); assert.ok(at > 42.5 && Math.abs(at - (p.v - .1)) < .012); end() })
test('videonya habis lebih dulu: jamnya tetap jalan sampai hasil muncul', () => { const { t, p, run, now, end } = set(); t.play(-1, now()); const a = run(4000); p.go = null; p.state = 0; assert.ok(run(1500) - a > 1.4); end() })
test('lagu CC0 tidak pernah diputar dari YouTube', () => { for (const s of SONGS) { if (s.yt) { assert.ok(!s.bebas && s.long, s.file); assert.match(s.yt, /^[\w-]{11}$/); assert.ok(Math.abs(s.geser) < .5) } } })
test('server laptop melayani semua modul yang dipakai layar', () => {
  const read = f => readFileSync(new URL(`../hp/${f}`, import.meta.url), 'utf8'), server = read('server.mjs'), seen = new Set(), follow = f => { if (seen.has(f)) return; seen.add(f); for (const [, next] of read(f).matchAll(/^import\b[^'"]*from '\.\/([\w-]+\.js)'/gm)) follow(next) }
  follow('layar.js'); assert.ok(seen.has('tayang.js')); for (const f of seen) assert.ok(server.includes(`'/${f}': '${f}'`), `/${f} tidak dilayani`)
})
