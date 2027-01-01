// Kotak pos untuk versi online. Dua perangkat menitipkan perkenalan (WebRTC) di sini, lalu bicara langsung tanpa server.
// Kalau jaringannya melarang sambungan langsung, pesan ruang main bareng (nama, skor, mulai, jeda) lewat sini juga. Semua isi terhapus sendiri.
import { getCache } from '@vercel/functions'
const KEY = /^[pr]:[\w-]{8,24}(:[\w-]{6,12})?:[a-z]{1,2}$/, LIFE = 120, MOST = 12, BIG = 20000
const no = code => new Response(null, { status: code })
export async function POST(request) {
  const r = Date.now(), site = request.headers.get('sec-fetch-site'); if (site && site !== 'same-origin') return no(403)
  const text = await request.text(); if (text.length > 8 * BIG) return no(413)
  let m; try { m = JSON.parse(text) } catch { return no(400) }
  const put = Object.entries(m?.set ?? {}), add = Object.entries(m?.add ?? {}), get = Array.isArray(m?.get) ? m.get : []
  if (put.length > MOST || add.length > 1 || get.length > MOST || ![...put, ...add].every(([k]) => KEY.test(k)) || !get.every(k => typeof k === 'string' && KEY.test(k)) || put.some(([, v]) => typeof v !== 'string' || v.length > BIG) || add.some(([, v]) => !/^[\w-]{6,12}$/.test(v))) return no(400)
  const box = getCache({ namespace: 'tebas' })
  await Promise.all(put.map(([k, v]) => box.set(k, v, { ttl: LIFE })))
  // Daftar tamu di pintu: nomor acak dan waktunya. Dua tamu di saat yang sama bisa saling menimpa, jadi tamu mengetuk lagi sampai dijawab.
  for (const [k, id] of add) { const old = (await box.get(k)) ?? []; await box.set(k, [...old.filter(x => x[0] !== id && r - x[1] < 40000), [id, r]].slice(-16), { ttl: LIFE }) }
  const got = Object.fromEntries(await Promise.all(get.map(async k => [k, (await box.get(k)) ?? null])))
  return Response.json({ r, got, s: Date.now() }, { headers: { 'Cache-Control': 'no-store' } })
}
