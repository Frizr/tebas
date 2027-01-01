// Ruang main bareng. Berjalan di server laptop, atau di layar tuan rumah pada versi online. Hanya mengantar pesan kecil antar pemain: nama, skor, mulai, jeda. Tidak ada yang disimpan.
// Tuan rumah (nomor 0) memilih lagu. Semua memuat lagunya dulu, lalu server memberi satu waktu mulai yang sama.
export const MOST = 8, PATIENCE = 15000, LONG = 45000, LEADIN = 700
const name = (v, id) => String(v ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 14) || (id ? `Player ${id + 1}` : 'Host')
const num = v => Number.isFinite(v) ? v : 0

export class Hall {
  constructor(now = () => performance.now()) { this.now = now; this.key = null; this.players = new Map(); this.match = null; this.n = 0; this.lead = () => LEADIN }
  send(ws, m) { if (ws?.readyState === 1 && ws.bufferedAmount < 1e6) ws.send(JSON.stringify(m)) }
  all(m, except) { for (const p of this.players.values()) if (p.id !== except) this.send(p.ws, m) }
  roster() { this.all({ type: 'r:pemain', list: [...this.players.values()].filter(p => p.in).map(p => ({ id: p.id, name: p.name })) }) }
  open(ws) { this.key ??= btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(6)))).replace(/\+/g, '-').replace(/\//g, '_'); this.host(ws); return this.key }
  // Halaman tuan rumah dimuat ulang: ruangnya tetap, lagunya berhenti.
  host(ws) { const old = this.players.get(0); if (old?.ws === ws) return; this.players.set(0, { id: 0, name: old?.name ?? 'Host', ws, in: true }); if (old) this.end(); this.roster() }
  join(ws) {
    let id = 1; while (this.players.has(id)) id++; if (id >= MOST) return null
    const p = { id, name: name('', id), ws, in: false }; this.players.set(id, p); this.send(ws, { type: 'r:kamu', id }); return p // baru dihitung setelah menekan Join
  }
  leave(ws) { const p = [...this.players.values()].find(p => p.ws === ws); if (!p) return; if (!p.id) { this.end(); p.ws = null; return } this.players.delete(p.id); this.match?.wait.delete(p.id); this.roster(); this.check() }
  close() { this.end(); this.key = null; for (const p of this.players.values()) if (p.id) p.ws.close(4001, 'ruang ditutup'); this.players.clear() }
  end() { if (!this.match) return; clearTimeout(this.match.late); this.match = null; this.all({ type: 'r:selesai' }) }
  check() { const m = this.match; if (!m || m.at || m.wait.size) return; this.go(-2.4) }
  go(from) { const m = this.match; clearTimeout(m.late); m.held = false; m.from = from; m.at = this.now() + this.lead(); this.all({ type: 'r:mulai', n: m.n, at: m.at, from }) }
  hear(ws, m) {
    const p = [...this.players.values()].find(p => p.ws === ws); if (!p || typeof m?.type !== 'string') return
    const on = this.match && m.n === this.match.n
    switch (m.type) {
      case 'r:jam': return this.send(ws, { type: 'r:jam', t: num(m.t), s: this.now() })
      case 'r:nama': p.name = name(m.name, p.id); p.in = true; return this.roster()
      case 'r:lagu': {
        if (p.id || !/^[\w-]+\.mp3$/.test(m.song?.file ?? '') || !['easy', 'normal', 'hard'].includes(m.level)) return
        clearTimeout(this.match?.late); const match = this.match = { n: ++this.n, wait: new Set([...this.players.values()].filter(q => q.ws && q.in).map(q => q.id)), at: 0, held: false }
        match.late = setTimeout(() => { if (this.match === match && !match.at) { match.wait.clear(); this.check() } }, m.long === true ? LONG : PATIENCE) // yang lambat menyusul sendiri; lagu dari YouTube bisa didahului iklan, jadi ditunggu lebih lama
        const { file, name: title, from, place, bebas } = m.song; return this.all({ type: 'r:lagu', n: match.n, level: m.level, song: { file, name: String(title).slice(0, 80), from: String(from).slice(0, 80), place: String(place).slice(0, 20), bebas: !!bebas } })
      }
      case 'r:siap': if (!on) return; if (this.match.at) { if (!this.match.held) this.send(ws, { type: 'r:mulai', n: this.match.n, at: this.match.at, from: this.match.from }); return } this.match.wait.delete(p.id); return this.check()
      case 'r:jeda': if (!on || !this.match.at || this.match.held) return; this.match.held = true; this.match.from = num(m.from); return this.all({ type: 'r:jeda', n: m.n, from: this.match.from, id: p.id })
      case 'r:lanjut': if (on && this.match.held) this.go(this.match.from); return
      case 'r:selesai': if (!p.id) this.end(); return
      case 'r:nilai': if (on) this.all({ type: 'r:nilai', n: m.n, id: p.id, total: num(m.total), combo: num(m.combo), right: num(m.right), done: !!m.done }, p.id)
    }
  }
}
