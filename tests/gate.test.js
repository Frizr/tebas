import test from 'node:test'
import assert from 'node:assert/strict'
import { gate, initialGate, cameraReason, HOLD_MS } from '../src/gate.js'
const run = (...events) => events.reduce(gate, initialGate)
const palm = (open, dt = 100) => ({ type: 'palm', open, dt })
const on = [{ type: 'start' }, { type: 'granted' }]
const held = Array(20).fill(palm(true))

test('tanpa kamera tidak ada jalan ke menu', () => {
  assert.equal(run(...held).state, 'tutup')
  assert.equal(run({ type: 'start' }, ...held).state, 'minta')
  assert.equal(run({ type: 'granted' }, ...held).state, 'tutup')
})
test('kamera ditolak kembali ke awal dengan alasan, lalu bisa dicoba lagi', () => {
  const s = run({ type: 'start' }, { type: 'failed', reason: 'ditolak' })
  assert.deepEqual(s, { state: 'tutup', hold: 0, error: 'ditolak' })
  assert.equal(gate(s, { type: 'start' }).error, null)
})
test('telapak harus ditahan sampai penuh', () => {
  const almost = run(...on, palm(true, HOLD_MS - 1))
  assert.equal(almost.state, 'cari')
  assert.equal(gate(almost, palm(true, 1)).state, 'masuk')
})
test('kamera nyala tanpa telapak terbuka tidak masuk', () => {
  assert.equal(run(...on, ...Array(50).fill(palm(false))).state, 'cari')
})
test('kedipan pelacakan mengurangi, tidak menghapus', () => {
  assert.equal(run(...on, palm(true, 600), palm(false, 33)).hold, 534)
  assert.equal(run(...on, palm(true, 100), palm(false, 500)).hold, 0)
})
test('kamera putus dari menu mengeluarkan pemain; keluar juga', () => {
  const inside = run(...on, ...held)
  assert.equal(inside.state, 'masuk')
  assert.equal(gate(inside, { type: 'failed', reason: 'putus' }).state, 'tutup')
  assert.deepEqual(gate(inside, { type: 'leave' }), initialGate)
})
test('setiap kegagalan kamera punya pesan', () => {
  const names = ['NotAllowedError', 'NotFoundError', 'NotReadableError', 'Ended', 'Tracker']
  assert.equal(new Set(names.map(cameraReason)).size, names.length)
  assert.ok(cameraReason(new Error('x')).length > 5)
})
test('kamera baru meminta satu sapuan sebelum masuk; kamera yang dikenal langsung masuk', () => {
  const fresh = run(...on, ...Array(20).fill({ type: 'palm', open: true, dt: 100, known: false }))
  assert.equal(fresh.state, 'arah'); assert.equal(gate(fresh, palm(true)).state, 'arah'); assert.equal(gate(fresh, { type: 'swipe' }).state, 'masuk')
  assert.equal(run(...on, { type: 'swipe' }).state, 'cari'); assert.equal(gate(fresh, { type: 'failed', reason: 'x' }).state, 'tutup')
})
