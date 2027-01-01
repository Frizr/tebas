// Versi online: dua perangkat berkenalan lewat kotak pos (api/pos.js), lalu tersambung langsung dengan WebRTC. Dipakai layar dan HP.
import { Clock } from './gerak.js'
export const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] }
export const key = n => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
export const wait = ms => new Promise(r => setTimeout(r, ms))
export class Post {
  constructor() { this.clock = new Clock() }
  async swap(ask) {
    const t = performance.now(), res = await fetch('/api/pos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ask), signal: AbortSignal.timeout(8000) }); if (!res.ok) throw new Error(`pos ${res.status}`)
    const m = await res.json(), now = performance.now(); this.clock.add(t, (m.r + m.s) / 2, now); this.last = { t, s: (m.r + m.s) / 2, now }; return m.got
  }
}
// Kumpulkan semua alamat dulu, supaya cukup satu kali titip.
export const gather = (pc, ms = 2200) => Promise.race([new Promise(r => { const look = () => pc.iceGatheringState === 'complete' && r(); pc.addEventListener('icegatheringstatechange', look); look() }), wait(ms)])
// Mengetuk pintu: titip tawaran, tunggu jawaban. `stop` menghentikan penantian. Mengembalikan nomor tamu, atau null kalau tidak dijawab.
export async function knock(post, door, pc, { long = 20000, stop = () => false } = {}) {
  const id = key(6), at = `${door}:${id}`; await pc.setLocalDescription(await pc.createOffer()); await gather(pc)
  const set = { [`${at}:o`]: pc.localDescription.sdp }, add = { [`${door}:in`]: id }, since = performance.now(); let n = 0
  while (performance.now() - since < long && !stop()) {
    const got = await post.swap(n++ % 6 ? { get: [`${at}:a`] } : { set, add, get: [`${at}:a`] }).catch(() => null)
    const sdp = got?.[`${at}:a`]; if (sdp) { await pc.setRemoteDescription({ type: 'answer', sdp }); return id }
    await wait(800)
  }
  return null
}
