import test from 'node:test'
import assert from 'node:assert/strict'
import { parseLrc } from '../src/lyric.js'
test('lrc biasa: kata dibagi di dalam barisnya, berurutan', () => {
  const l = parseLrc('[ar:x]\n[00:10.00]aa bbbb cc\n[00:12.50]dd\n[00:14]\n')
  assert.equal(l.length, 2); assert.equal(l[0].t, 10); assert.deepEqual(l[0].words.map(w => w.text), ['aa', 'bbbb', 'cc'])
  assert.ok(l[0].words[0].t === 10 && l[0].words[1].t > 10 && l[0].words[2].t < 12.5); assert.equal(l[0].end, 12.5); assert.equal(l[1].end, 14)
})
test('offset, waktu ganda, dan waktu per kata', () => {
  const l = parseLrc('[offset:500]\n[00:20.00][01:00.00]aa bb\n[00:30.00]<00:30.00>cc <00:31.25>dd')
  assert.deepEqual(l.map(x => x.t), [19.5, 29.5, 59.5]); assert.equal(l[1].words[1].t, 30.75); assert.equal(l[2].words[0].t, 59.5)
})
test('berkas kosong atau tanpa waktu tidak menampilkan apa pun', () => { assert.deepEqual(parseLrc(''), []); assert.deepEqual(parseLrc('aa bb\ncc'), []) })
