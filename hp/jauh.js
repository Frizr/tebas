// Versi online, di sisi layar. Tidak ada server permainan: ruang main bareng (ruang.js) berjalan di layar tuan rumah, dan teman tersambung langsung ke sana.
// Line meniru WebSocket, jadi layar.js tidak perlu tahu bedanya.
import qrcode from '/qrcode.mjs'
import { Hall, LEADIN } from './ruang.js'
export { length, names, read, save } from './simpan.js'
import { ICE, Post, gather, key, knock, wait } from './pos.js'
const keep = (name, make) => { try { return sessionStorage[name] ??= make() } catch { return make() } }, drop = name => { try { delete sessionStorage[name] } catch {} }
const card = link => { const q = qrcode(0, 'M'); q.addData(link); q.make(); const n = q.getModuleCount(); return { link, rows: Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => +q.isDark(y, x)).join('')) } }
export const invited = () => /^#([\w-]{8,24})$/.exec(location.hash)?.[1] ?? null
export const code = () => { const online = true, ice = ICE; if (invited()) return { online, ice, tamu: true, rows: [] }; return { online, ice, ...card(`${location.origin}/hp?k=${keep('tebasKunci', () => key(9))}`) } }
addEventListener('hashchange', () => location.reload())

// Satu teman, dari sisi mana pun. Lewat saluran langsung kalau terbuka; kalau tidak, pesannya dikumpulkan dan dititipkan lewat kotak pos.
class Peer {
  constructor(hear, gone) { Object.assign(this, { hear, gone }); this.list = []; this.n = this.got = this.beat = 0; this.seenBeat = null; this.alive = this.born = performance.now(); this.readyState = 0; this.bufferedAmount = 0; this.wrote = 0 }
  get direct() { return this.chan?.readyState === 'open' }
  wire(chan, open) { chan.onmessage = e => this.hear(e.data, this); chan.onopen = () => { this.chan = chan; for (const [, s] of this.list) chan.send(s); this.list = []; open() }; chan.onclose = () => { if (this.chan === chan) this.shut() } }
  send(s) { if (this.direct) return this.chan.send(s); const m = JSON.parse(s), same = m.type === 'r:nilai' ? `${m.type}${m.id}` : null; if (same) this.list = this.list.filter(x => x[2] !== same); this.list.push([++this.n, s, same]); if (this.list.length > 40) this.list.shift(); this.fresh = true }
  due(now) { return this.fresh || now - this.wrote > 4000 }
  box(now, more) { this.fresh = false; this.wrote = now; return JSON.stringify({ beat: ++this.beat, list: this.list.map(x => x.slice(0, 2)), ...more }) }
  read(text) { const v = JSON.parse(text); if (v.beat !== this.seenBeat) { this.seenBeat = v.beat; this.alive = performance.now() } for (const [n, s] of v.list) if (n > this.got) { this.got = n; this.hear(s, this) } return v }
  close(code = 1000) { if (this.readyState === 3) return; this.send(JSON.stringify({ type: 'tutup', code })); this.readyState = 2; setTimeout(() => this.shut(), 1500) }
  shut() { if (this.readyState === 3) return; this.readyState = 3; this.pc?.close(); this.gone(this) }
}

class Line {
  constructor() { this.readyState = 0; this.post = new Post() }
  emit(m) { queueMicrotask(() => this.onmessage?.({ data: JSON.stringify(m) })) }
  end(code) { if (this.readyState === 3) return; this.readyState = 3; this.onclose?.({ code }) }
}

// Layar tuan rumah, juga saat main sendiri. `phone()` memberi tahu apakah HP masih perlu ditunggu.
export class Host extends Line {
  constructor({ phone }) {
    super(); this.phone = phone; this.readyState = 1; this.peers = new Map(); this.seen = new Set(); this.hall = new Hall(); this.hall.lead = () => [...this.peers.values()].some(p => p.readyState === 1 && !p.direct) ? 3200 : LEADIN
    this.self = { readyState: 1, bufferedAmount: 0, send: s => this.emit(JSON.parse(s)) }; this.door = `p:${keep('tebasKunci', () => key(9))}`; this.since = performance.now()
    let old = null; try { old = sessionStorage.tebasRuang } catch {} if (old) this.hall.key = old
    setTimeout(() => { this.onopen?.(); if (old) this.open(); this.loop() }, 0); addEventListener('pagehide', () => { for (const p of this.peers.values()) p.pc.close() })
  }
  open() { this.hall.key ??= keep('tebasRuang', () => key(6)); this.hall.open(this.self); this.emit({ type: 'r:ruang', ...card(`${location.origin}/#${this.hall.key}`) }) }
  send(s) {
    const m = JSON.parse(s)
    if (m.type === 'answer') return this.post.swap({ set: { [`${this.door}:${m.id}:a`]: m.sdp } }).catch(() => {})
    if (m.type === 'r:buka') return this.open()
    if (m.type === 'r:tutup') { drop('tebasRuang'); return this.hall.close() }
    if (m.type?.startsWith('r:')) this.hall.hear(this.self, m)
  }
  async loop() {
    for (;;) {
      const now = performance.now(), room = this.hall.key && `r:${this.hall.key}`, phone = this.phone(), far = [...this.peers].filter(([, p]) => !p.direct && p.readyState < 2 || p.readyState === 2 && p.fresh), get = [], set = {}
      if (phone) get.push(`${this.door}:in`); if (room) get.push(`${room}:in`)
      const shift = performance.now() - (this.post.last ? performance.now() + this.post.clock.offset : 0) // jam tuan rumah dikurangi jam server
      for (const [id, p] of far.slice(0, 9)) { get.push(`${p.door}:${id}:u`); if (p.readyState && p.due(now)) set[`${p.door}:${id}:d`] = p.box(now, { shift }) }
      if (get.length) { const got = await this.post.swap({ set, get }).catch(() => null); if (got) await this.take(got, room) }
      for (const [id, p] of this.peers) { const t = performance.now(); if (p.readyState === 3 || !p.direct && t - (p.readyState ? p.alive : p.born) > (p.readyState ? 15000 : 30000)) { p.shut(); this.peers.delete(id) } }
      // Tetap jalan di tab belakang: pemain sering pindah ke WhatsApp untuk mengirim tautannya. Makin lama menunggu, makin jarang bertanya.
      const long = performance.now() - this.since; await wait(far.length ? this.hall.match ? 700 : 1100 : !get.length ? 1500 : long < 240000 ? 1400 : long < 1800000 ? 4000 : 15000)
    }
  }
  async take(got, room) {
    for (const [id, p] of this.peers) { const text = got[`${p.door}:${id}:u`]; if (!text || p.direct || p.readyState > 1) continue; if (!p.readyState) this.welcome(p); p.read(text) }
    for (const door of [this.door, room]) {
      if (!door) continue; const fresh = (got[`${door}:in`] ?? []).map(x => x[0]).filter(id => !this.seen.has(id)); if (!fresh.length) continue; this.since = performance.now()
      for (const id of fresh) this.seen.add(id); const offers = await this.post.swap({ get: fresh.slice(-10).map(id => `${door}:${id}:o`) }).catch(() => { for (const id of fresh) this.seen.delete(id); return {} })
      for (const id of fresh) { const sdp = offers[`${door}:${id}:o`]; if (!sdp) continue; if (door === this.door) { this.emit({ type: 'buka' }); this.emit({ type: 'offer', id, sdp }) } else this.meet(door, id, sdp).catch(() => {}) }
    }
  }
  async meet(door, id, sdp) {
    const pc = new RTCPeerConnection(ICE), p = new Peer((s, p) => this.hear(s, p), p => { this.hall.leave(p) }); Object.assign(p, { pc, door }); this.peers.set(id, p)
    pc.ondatachannel = ({ channel }) => p.wire(channel, () => { if (!p.readyState) this.welcome(p) }); pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && p.chan) p.shut() }
    await pc.setRemoteDescription({ type: 'offer', sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gather(pc); await this.post.swap({ set: { [`${door}:${id}:a`]: pc.localDescription.sdp } })
  }
  welcome(p) { p.readyState = 1; p.alive = performance.now(); p.count = 0; p.from = 0; if (!this.hall.key || !this.hall.join(p)) p.close(this.hall.key ? 4002 : 4001) }
  hear(s, p) { const now = performance.now(); if (now - p.from > 1000) { p.from = now; p.count = 0 } if (typeof s !== 'string' || s.length > 2048 || ++p.count > 60) return; let m; try { m = JSON.parse(s) } catch { return } if (m?.type === 'pergi') return p.shut(); if (m?.type?.startsWith?.('r:')) this.hall.hear(p, m) }
}

// Layar teman.
let failed = 0
export class Guest extends Line {
  constructor() { super(); this.go().catch(() => this.end(1006)) }
  async go() {
    const door = `r:${invited()}`, pc = new RTCPeerConnection(ICE), p = this.peer = new Peer(s => this.hear(s), () => this.end(this.code ?? 1006)); p.pc = pc
    const ready = () => { if (this.readyState) return; failed = 0; p.readyState = this.readyState = 1; p.alive = performance.now(); this.onopen?.() }
    p.wire(pc.createDataChannel('ruang'), ready); pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && p.chan) p.shut() }; addEventListener('pagehide', () => pc.close())
    const id = await knock(this.post, door, pc, { long: 25000 }); if (!id) { pc.close(); return this.end(++failed > 7 ? 4001 : 1006) }
    const since = performance.now(); while (!p.direct && performance.now() - since < (window.TEBAS_TITIP ?? 7000)) await wait(150)
    // Sambungan langsung tidak jadi: lewat kotak pos. Kalau salurannya menyusul terbuka, pindah sendiri.
    if (!p.direct) { p.relay = true; p.fresh = true }
    while (!p.direct && p.readyState < 3) {
      const now = performance.now(), got = await this.post.swap({ set: p.due(now) ? { [`${door}:${id}:u`]: p.box(now) } : {}, get: [`${door}:${id}:d`] }).catch(() => null), text = got?.[`${door}:${id}:d`]
      if (text) { ready(); const { shift } = p.read(text), l = this.post.last; if (Number.isFinite(shift)) this.onmessage?.({ data: JSON.stringify({ type: 'r:jam', t: l.t, s: l.s + shift }) }) }
      if (performance.now() - p.alive > 15000) return p.shut(); await wait(this.busy?.() ? 700 : 1100)
    }
  }
  hear(s) { const m = JSON.parse(s); if (m.type === 'tutup') { this.code = m.code; return this.peer.shut() } this.onmessage?.({ data: s }) }
  send(s) { const m = JSON.parse(s); if (m.type === 'r:jam' && !this.peer.direct) return; if (m.type.startsWith('r:')) this.peer.send(s) }
}
