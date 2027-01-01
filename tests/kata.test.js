import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { chant, timing, typed } from '../hp/kata.js'
import { PLACES, SONGS } from '../hp/tempat.js'

for (const { file, place } of SONGS.filter(s => existsSync(new URL(`../hp/peta/${s.file.replace('.mp3', '.json')}`, import.meta.url)))) { const name = file.replace('.mp3', ''); test(`${name}: seruan urut, tidak bertumpuk, dan ada satu tepat di tiap drop`, () => {
  const map = JSON.parse(readFileSync(new URL(`../hp/peta/${name}.json`, import.meta.url))), lines = chant(map, PLACES[place])
  assert.ok(lines.length > 8); lines.forEach((l, i) => { assert.ok(l.end > l.t); assert.equal(l.words[0].t, l.t); if (i) assert.ok(l.t >= lines[i - 1].end - 1e-9) })
  for (const d of map.drops) assert.ok(lines.some(l => l.t === d)); assert.ok(lines.at(-1).t < map.end)
  for (const l of lines) for (const w of l.words) assert.ok(Math.min(...map.beats.concat(map.drops).map(b => Math.abs(b - w.t))) < 1e-9, `${w.text} tidak di ketukan`)
}) }
test('kata terketik huruf demi huruf dan selesai sebelum kata berikutnya', () => {
  const [a, b] = timing([{ t: 1, text: 'quiet' }, { t: 1.2, text: 'water' }], 3), edges = [.2, .4, .6, .8, 1]
  assert.ok(a.t + a.long <= b.t); assert.equal(typed(a, .9, edges), 0); assert.equal(typed(a, 1.001, edges), .2); assert.equal(typed(a, 1 + a.long, edges), 1)
  let last = 0; for (let t = 1; t < 1.3; t += .005) { const v = typed(a, t, edges); assert.ok(v >= last); last = v }
})
