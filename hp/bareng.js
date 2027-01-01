// Main bareng, di sisi layar: jam bersama dan papan urutan. Skor tiap orang dihitung di layarnya sendiri.
import { Clock } from './gerak.js'
const $ = id => document.getElementById(id)
export class Room {
  constructor({ send, guest, calm, first }) { Object.assign(this, { send, guest, calm, first }); this.open = false; this.id = guest ? null : 0; this.list = []; this.clock = new Clock(); this.match = null; this.rows = new Map(); this.top = null }
  get crowd() { return this.open && this.list.length > 1 }
  get live() { return !!this.match }
  ask() { if (this.open) this.send({ type: 'r:jam', t: performance.now() }) }
  // Berapa detik lagi waktu server itu tiba.
  until(at) { return Number.isFinite(this.clock.offset) ? (at - this.clock.offset - performance.now()) / 1000 : .6 }
  begin(m) { this.match = { n: m.n, file: m.song.file, scores: new Map(this.list.map(p => [p.id, { total: 0, combo: 0, right: 1, done: false }])), held: false }; this.top = null; this.draw() }
  end() { this.match = null; this.draw() }
  mine(total, combo, right, done = false) { const m = this.match; if (!m) return; m.scores.set(this.id, { total, combo, right, done }); this.send({ type: 'r:nilai', n: m.n, total, combo, right, done }); this.draw() }
  theirs(x) { const m = this.match; if (!m || x.n !== m.n) return; m.scores.set(x.id, x); this.draw() }
  get rank() { const m = this.match; if (!m) return []; return this.list.map(p => ({ ...p, ...(m.scores.get(p.id) ?? { total: 0, combo: 0, right: 1, done: false }) })).sort((a, b) => b.total - a.total || a.id - b.id) }
  get place() { return this.rank.findIndex(p => p.id === this.id) + 1 }
  // Papan urutan. Barisnya meluncur saat posisinya bertukar.
  draw() {
    const box = $('papan'), on = this.live && this.list.length > 1; box.hidden = !on; if (!on) { box.replaceChildren(); this.rows.clear(); return }
    const rank = this.rank; for (const [id, e] of this.rows) if (!rank.some(p => p.id === id)) { e.remove(); this.rows.delete(id) }
    rank.forEach((p, i) => {
      let e = this.rows.get(p.id); if (!e) { e = document.createElement('li'); e.append(...['i', 'b', 'span', 'u'].map(t => document.createElement(t))); this.rows.set(p.id, e); box.append(e) }
      const [a, b, c, d] = e.children, put = (x, t) => { if (x.textContent !== t) x.textContent = t }
      put(a, String(i + 1)); put(b, p.id === this.id ? 'You' : p.name); put(c, p.total.toLocaleString('en')); put(d, p.done ? `${Math.round(p.right * 100)}%` : p.combo > 9 ? `${p.combo} in a row` : ''); e.style.setProperty('--i', i); e.toggleAttribute('data-me', p.id === this.id)
    })
    box.style.setProperty('--n', rank.length)
    const lead = rank[0].total > 0 && rank[0].total > (rank[1]?.total ?? 0) ? rank[0].id : this.top; if (lead !== this.top) { if (lead === this.id && this.top !== null) this.first(); this.top = lead }
  }
}
