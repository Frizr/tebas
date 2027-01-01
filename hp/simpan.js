// Versi online: lagu dan lirik milik pemain disimpan di browser ini saja (IndexedDB). Tidak pernah diunggah, dan tidak dikirim ke teman.
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const shelf = async mode => { const o = indexedDB.open('tebas', 1); o.onupgradeneeded = () => o.result.createObjectStore('lagu'); return (await ask(o)).transaction('lagu', mode).objectStore('lagu') }
export const save = async (name, data) => ask((await shelf('readwrite')).put(data, name))
export const names = async () => { try { return await ask((await shelf('readonly')).getAllKeys()) } catch { return [] } }
export const read = async name => { try { return await ask((await shelf('readonly')).get(name)) ?? null } catch { return null } }
// Panjang lagu dalam detik. Rekaman lain dari judul yang sama ketukannya meleset dari baloknya, jadi panjangnya dicocokkan.
export const length = blob => new Promise(r => { const a = new Audio(), url = URL.createObjectURL(blob), end = v => { URL.revokeObjectURL(url); r(v) }; a.preload = 'metadata'; a.onloadedmetadata = () => end(a.duration); a.onerror = () => end(NaN); a.src = url; setTimeout(() => end(NaN), 8000) })
