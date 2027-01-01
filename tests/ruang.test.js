import test from 'node:test'
import assert from 'node:assert/strict'
import { Hall, LEADIN, MOST } from '../hp/ruang.js'
const sock = () => { const s = { readyState: 1, bufferedAmount: 0, got: [], closed: 0, send: m => s.got.push(JSON.parse(m)), close: c => { s.closed = c; s.readyState = 3 } }; s.last = t => s.got.filter(m => m.type === t).at(-1); return s }
const SONG = { file: 'watson.mp3', name: 'Watson', from: 'x', place: 'kota' }
const set = () => { let t = 1000; const h = new Hall(() => t), a = sock(), b = sock(); h.open(a); h.join(b); h.hear(b, { type: 'r:nama', name: '' }); return { h, a, b, tick: ms => { t += ms } } }

test('lagu mulai serentak hanya setelah semua siap', () => {
  const { h, a, b } = set(); h.hear(a, { type: 'r:lagu', song: SONG, level: 'easy' }); const { n } = b.last('r:lagu')
  h.hear(a, { type: 'r:siap', n }); assert.equal(b.last('r:mulai'), undefined); h.hear(b, { type: 'r:siap', n })
  assert.deepEqual(a.last('r:mulai'), { type: 'r:mulai', n, at: 1000 + LEADIN, from: -2.4 }); assert.deepEqual(a.last('r:mulai'), b.last('r:mulai'))
})
test('tamu tidak bisa memilih lagu atau mengakhiri', () => {
  const { h, a, b } = set(); h.hear(b, { type: 'r:lagu', song: SONG, level: 'easy' }); assert.equal(h.match, null)
  h.hear(a, { type: 'r:lagu', song: SONG, level: 'easy' }); h.hear(b, { type: 'r:selesai' }); assert.ok(h.match); h.hear(a, { type: 'r:selesai' }); assert.equal(h.match, null); assert.ok(b.last('r:selesai')); h.close()
})
test('nama berkas aneh ditolak, nama pemain dirapikan', () => {
  const { h, a, b } = set(); h.hear(a, { type: 'r:lagu', song: { ...SONG, file: '../x.mp3' }, level: 'easy' }); assert.equal(h.match, null)
  h.hear(b, { type: 'r:nama', name: '  <b>Budi yang namanya panjang ' }); assert.equal(a.last('r:pemain').list[1].name, 'bBudi yang nam'); h.hear(b, { type: 'r:nama', name: ' ' }); assert.equal(a.last('r:pemain').list[1].name, 'Player 2')
})
test('jeda dan lanjut berlaku untuk semua, dari detik yang sama', () => {
  const { h, a, b, tick } = set(); h.hear(a, { type: 'r:lagu', song: SONG, level: 'hard' }); const { n } = a.last('r:lagu'); for (const s of [a, b]) h.hear(s, { type: 'r:siap', n })
  h.hear(b, { type: 'r:jeda', n, from: 12.5 }); h.hear(a, { type: 'r:jeda', n, from: 12.6 }); assert.equal(a.got.filter(m => m.type === 'r:jeda').length, 1); assert.equal(a.last('r:jeda').from, 12.5)
  tick(500); h.hear(a, { type: 'r:lanjut', n }); h.hear(b, { type: 'r:lanjut', n }); assert.equal(b.got.filter(m => m.type === 'r:mulai').length, 2); assert.deepEqual(b.last('r:mulai'), { type: 'r:mulai', n, at: 1500 + LEADIN, from: 12.5 })
})
test('pemain yang keluar saat memuat tidak menahan yang lain; yang telat menyusul', () => {
  const { h, a, b } = set(), c = sock(); h.join(c); h.hear(c, { type: 'r:nama', name: 'C' }); h.hear(a, { type: 'r:lagu', song: SONG, level: 'easy' }); const { n } = a.last('r:lagu'); h.hear(a, { type: 'r:siap', n }); h.hear(b, { type: 'r:siap', n }); assert.equal(a.last('r:mulai'), undefined)
  h.leave(c); assert.ok(a.last('r:mulai')); const before = b.got.length; h.hear(b, { type: 'r:siap', n }); assert.equal(b.got.length, before + 1)
})
test('skor hanya ke pemain lain, angka rusak jadi nol', () => {
  const { h, a, b } = set(); h.hear(a, { type: 'r:lagu', song: SONG, level: 'easy' }); const { n } = a.last('r:lagu'); h.hear(b, { type: 'r:nilai', n, total: 'x', combo: 3, right: .5 }); assert.deepEqual(a.last('r:nilai'), { type: 'r:nilai', n, id: 1, total: 0, combo: 3, right: .5, done: false }); assert.equal(b.last('r:nilai'), undefined); h.close()
})
test('ruang penuh, dan menutup ruang memutus tamu serta mengganti kunci', () => {
  const { h, a, b } = set(), key = h.key; for (let i = 2; i < MOST; i++) assert.ok(h.join(sock())); assert.equal(h.join(sock()), null); h.close(); assert.equal(b.closed, 4001); assert.notEqual(h.open(a), key)
})
test('teman yang baru membuka tautan dan belum masuk tidak menahan lagunya', () => {
  const { h, a, b } = set(), c = sock(); h.join(c); assert.equal(a.last('r:pemain').list.length, 2); h.hear(a, { type: 'r:lagu', song: SONG, level: 'easy' }); const { n } = a.last('r:lagu'); for (const s of [a, b]) h.hear(s, { type: 'r:siap', n }); assert.ok(a.last('r:mulai'))
})
test('halaman tuan rumah dimuat ulang: lagunya berhenti, teman dan kuncinya tetap', () => {
  const { h, a, b } = set(), key = h.key, again = sock(); h.hear(a, { type: 'r:lagu', song: SONG, level: 'easy' }); h.host(again); h.leave(a); assert.ok(b.last('r:selesai')); assert.equal(h.key, key); assert.deepEqual(again.last('r:pemain').list.map(p => p.id).sort(), [0, 1])
})
