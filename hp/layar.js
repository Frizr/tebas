import { World } from './dunia.js'
import { chant } from './kata.js'
import { Writer } from './lirik.js'
import { Tube } from './tayang.js'
import { Sfx } from './suara.js'
import { Room } from './bareng.js'
import { Clock, Pose, slerp, turn } from './gerak.js'
import { LEAD, LEVELS, Lights, Score, Tempo, along, chart, multiplier } from './nilai.js'
import { drawSword } from './pedang.js'
import { parseLrc } from '/src/lyric.js'
import { PLACES, SONGS, label } from './tempat.js'
import { CUTS, Stage } from '/src/stage.js'

const $ = id => document.getElementById(id), body = document.body, still = matchMedia('(prefers-reduced-motion:reduce)').matches
let saved = {}; try { saved = JSON.parse(localStorage.tebasHp ?? '{}') } catch {}
const prefs = { volume: .6, loud: 1, buzz: 1, thump: null, words: true, calm: false, fail: true, sync: 0, ...saved.prefs }, save = () => { try { localStorage.tebasHp = JSON.stringify({ ...saved, prefs }) } catch {} }, calm = () => still || prefs.calm
if (prefs.buzz > 1) prefs.buzz = 1 // setelan lama: 1,8 = kuat. Sekarang 1 = kuat
let frozen = -9e9 // kapan layar terakhir membeku
const pose = new Pose(), clock = new Clock(); let snap = false, base = null, scene = 'pintu', asked = null, ws, rtc, chan, seen = -1e9, set = 0, stage = 'cari', mix = 0, ages = [], gaps = [], total = 0
let code = await (await fetch('kode.json')).json(); const far = code.online ? await import('./jauh.js') : null; if (far) code = far.code() // versi online: tanpa server permainan
const online = !!far, guest = !!code.tamu, touch = matchMedia('(pointer:coarse)').matches; for (const [k, v] of Object.entries({ tamu: guest, online, sentuh: touch })) body.toggleAttribute(`data-${k}`, v)
if (touch) { $('tikus').querySelector('.aku').textContent = 'Play with your finger'; document.querySelector('#row h2 .aku').textContent = 'Cut the song'; $('tips').querySelector('.menu.m').innerHTML = '<b>Tap</b> to pick'; $('tips').querySelector('.song.m').innerHTML = '<b>Swipe</b> through each block' }
const qr = ({ rows }, n = rows.length) => `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><path fill="#03082b" d="${rows.map((r, y) => [...r].map((c, x) => c === '1' ? `M${x} ${y}h1v1h-1z` : '').join('')).join('')}"/></svg>`
if (!guest) $('qr').innerHTML = qr(code)

const direct = () => chan?.readyState === 'open'
const send = m => { const s = JSON.stringify(m); if (direct()) chan.send(s); else if (ws?.readyState === 1) ws.send(s) }
function onData(data) {
  const now = performance.now()
  if (typeof data === 'string') {
    const m = JSON.parse(data)
    if (m.type?.startsWith('r:')) return booted ? heard(m, now) : early.push(m)
    if (m.type === 'pong') clock.add(m.t, m.hp, now); else if (m.type === 'offer') answer(m); else if (m.type === 'tombol') { if (booted && m.id !== asked) { asked = m.id; press(m.key) } } else if (m.type === 'bisa') { shaky = m.getar; asks = m.tanya } else if (m.type === 'buka' && !mouse && (stage === 'cari' || stage === 'putus')) stage = 'buka'
    else if (m.type === 'hp' && !m.on && !direct()) seen = -1e9
    return
  }
  if (data.byteLength !== 48) return
  const [t, x, y, z, w, count] = new Float64Array(data); if (![t, x, y, z, w].every(Number.isFinite)) return
  if (now - seen > 1500 || pose.last && t < pose.last.t - 1000) { pose.reset(); clock.list = [] } // HP baru atau halaman dimuat ulang: jamnya lain
  if (seen > 0) { gaps.push(now - seen); if (gaps.length > 120) gaps.shift() }
  if (count !== set) { pose.reset(); snap = true; base = Math.asin(Math.max(-1, Math.min(1, turn([x, y, z, w], [0, 1, 0])[1]))) * 180 / Math.PI } // baru diluruskan: pedang pindah arah, bukan diayun
  if (count && mouse) useMouse(false) // HP baru tersambung: pedangnya pindah ke HP
  seen = now; total++; pose.add(t, [x, y, z, w]); set = count
  if (clock.list.length) { ages.push(now + clock.offset - t); if (ages.length > 120) ages.shift() }
}
function connect() {
  ws = far ? guest ? new far.Guest() : new far.Host({ phone: () => !direct() && !mouse }) : new WebSocket(`ws://${location.host}/`); ws.busy = () => room.live; ws.binaryType = 'arraybuffer'; ws.onmessage = e => onData(e.data)
  ws.onopen = () => { if (booted && guest && mouse) room.send({ type: 'r:nama', name: $('nama').value }) }
  ws.onclose = e => { if (e.code === 4000) return (stage = 'lain'); if (guest && booted) { room.list = []; if (room.live) toMenu(); hint(e.code === 4002 ? 'This room is full.' : e.code === 4001 ? 'The host closed the room.' : 'Lost the host. Trying again.', 'gagal', 0); if (e.code > 4000) return } setTimeout(connect, 1000) }
}
async function answer({ id, sdp }) {
  const pc = new RTCPeerConnection(code.ice)
  pc.ondatachannel = ({ channel: c }) => { c.binaryType = 'arraybuffer'; c.onmessage = e => onData(e.data); c.onopen = () => { const old = rtc, was = chan; if (online && was && old !== pc) { try { was.send('{"type":"ganti"}') } catch {} setTimeout(() => old.close(), 300) } else if (old !== pc) old?.close(); rtc = pc; chan = c }; c.onclose = () => { if (chan === c) chan = null } }
  try {
    await pc.setRemoteDescription({ type: 'offer', sdp }); await pc.setLocalDescription(await pc.createAnswer())
    await Promise.race([new Promise(r => { pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && r(); if (pc.iceGatheringState === 'complete') r() }), new Promise(r => setTimeout(r, online ? 2200 : 1000))])
    ws.send(JSON.stringify({ type: 'answer', id, sdp: pc.localDescription.sdp }))
  } catch { pc.close() }
}
let asks = false, shaky = true, booted = false; if (!guest) setInterval(() => { send({ type: 'ping', t: performance.now() }); if (booted) tellPhone() }, 200)
/* Main bareng. Ruangnya di server (ruang.js), papan urutannya di bareng.js; di sini hanya sambungannya ke permainan. */
const room = new Room({ guest, calm, first: () => { shout('You lead'); sound.lift() }, send: m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)) } }); room.open = guest; const early = []; connect()
setInterval(() => { room.ask(); if (room.live && scene === 'main' && game?.score && !game.how) room.mine(game.score.total, game.score.combo, game.score.accuracy) }, 250)
function heard(m, now) {
  if (m.type === 'r:jam') room.clock.add(m.t, m.s, now)
  else if (m.type === 'r:kamu') { room.id = m.id; hint('', '', 0) }
  else if (m.type === 'r:ruang') { room.open = true; room.link = m.link; $('kodeteman').innerHTML = qr(m); $('tautan').textContent = m.link; room.send({ type: 'r:nama', name: $('nama').value }); people() }
  else if (m.type === 'r:pemain') { const old = room.list.length; room.list = m.list; people(); room.draw(); if (!guest && m.list.length > old && old && scene !== 'main') { sound.ring(); hint(`${m.list.at(-1).name} is here.`, '', 3000) } }
  else if (m.type === 'r:nilai') { room.theirs(m); if (scene === 'hasil') standing() }
  else if (m.type === 'r:lagu') together(m)
  else if (m.type === 'r:mulai') begin(m)
  else if (m.type === 'r:jeda') { if (room.match?.n !== m.n) return; if (scene === 'main') pause(m.from); else if (game) game.from = m.from; const who = room.list.find(p => p.id === m.id); if (m.id !== room.id && who) hint(`${who.name} paused.`, '', 3000) }
  else if (m.type === 'r:selesai' && room.live) { if (['main', 'jeda', 'muat'].includes(scene)) toMenu(); else room.end() }
}
const people = () => { $('orang').replaceChildren(...room.list.map(p => Object.assign(document.createElement('li'), { textContent: p.id === room.id ? `${p.name} (you)` : p.name }))) }
if (!guest) $('ruang').append($('siapa')); $('nama').value = saved.name ?? ''; $('nama').onchange = () => { saved.name = $('nama').value = $('nama').value.trim().slice(0, 14); save(); room.send({ type: 'r:nama', name: saved.name }) }
$('nama').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { $('nama').blur(); if (guest && !inside) $('tikus').click() } }
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true } catch { /* ada browser yang menolak; pakai cara lama */ }
  const t = Object.assign(document.createElement('textarea'), { value: text }); body.append(t); t.select(); const done = document.execCommand('copy'); t.remove(); return done
}
$('salin').onclick = async () => { const done = await copy(code.link); hint(done ? `Copied. Send it to your phone, for example in a WhatsApp chat with yourself, and open it there.${online ? ' Same Wi-Fi as this computer.' : ''}` : code.link, '', done ? 9000 : 0) }
// Lagu dari tuan rumah. Semua memuat dulu, lalu mulai di saat yang sama.
async function together(m) {
  if (stage !== 'main' || !inside) return
  if (ac?.state !== 'running') { waiting = () => together(m); room.begin(m); game = null; show('muat'); sheet.go('main', 760); return }
  let i = songs.findIndex(s => s.file === m.song.file); if (i < 0) { const one = { ...m.song, sunyi: !m.song.bebas }; if (online && one.sunyi) hint(`You play ${one.name} without music. Use Add songs in the menu to hear it.`, '', 9000); sound.available.push(one); if (!await add(one)) return; i = songs.findIndex(s => s.file === m.song.file) }
  room.begin(m); if (await load(i, m.level) && room.match?.n === m.n) room.send({ type: 'r:siap', n: m.n })
}
// Waktu server menentukan kapan detik lagu `from` TERDENGAR, jadi jeda pengeras suara tiap laptop ikut dihitung.
function begin(m) { if (room.match?.n !== m.n || !game?.score || game.how) return; game.from = m.from; if (scene !== 'muat') sheet.go('main', 620); skip(); show('main'); sound.play(m.from - room.until(m.at) + .06 + sound.late); hud() }
function standing() { const r = room.rank, left = r.filter(p => !p.done).length, k = room.place; $('judul').textContent = r.length < 2 ? 'Score' : left ? `${['First', 'Second', 'Third'][k - 1] ?? `${k}th`} so far` : k === 1 ? 'You win' : `${r[0].name} wins` }

// HP selalu tahu apa yang bisa ditekan sekarang, jadi laptopnya tidak perlu disentuh.
function tellPhone() { const menu = body.hasAttribute('data-menu') && ready; send({ type: 'mode', at: writer.mode === 'ketuk' ? 'ketuk' : writer.open ? 'tulis' : menu ? 'menu' : scene === 'main' ? 'main' : 'tunggu', item: writer.mode === 'ketuk' ? 'Tap each line' : menu ? current[focus]?.name : '', back: menu && (page === 'jeda' || current.some(c => c.back)), buzz: prefs.buzz, thump: prefs.thump ?? !shaky }) }

// Semua bunyi ada di suara.js. Browser menahan suara sampai ada klik, kecuali dibuka lewat "Main Tebas.cmd".
const sound = new Sfx(); sound.volume = prefs.volume; sound.loud = prefs.loud; let ac, waiting = null
if (online) sound.tube = new Tube($('video'), on => hint(on ? `${touch ? 'Tap' : 'Click'} the video to start the song.` : '', on ? 'besar' : '', 0), () => later(0, () => { if (scene !== 'main') return; toMenu(); hint('YouTube stopped sending this song. Check the connection and try again, or use Add songs with your own file.', 'gagal', 12000) }))
async function wake() {
  sound.wake(); if (sound.ctx.state !== 'running') await sound.ctx.resume(); if (sound.ctx.state !== 'running') return
  if (!ac) { ac = sound.ctx; sound.setVolume(prefs.volume); await sound.list; if (!['main', 'muat'].includes(scene)) sound.under() }
  $('mute').hidden = true; const go = waiting; waiting = null; go?.()
}
for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake)

/* Menu: selembar kertas yang disayat, sama seperti versi kamera. Arah pedang menyorot pilihan, ayunan ke samping memilihnya. */
// Main tanpa HP: bilahnya menunjuk ke kursor (atau jari di layar sentuh). Tidak perlu menahan tombol; menggerakkannya sudah menebas.
let mouse = false, spot = [innerWidth / 2, innerHeight * .6]
function useMouse(on) { mouse = on; if (on && guest) { saved.name = $('nama').value.trim().slice(0, 14); save(); room.send({ type: 'r:nama', name: saved.name }) } world.wasLive = false; world.history = []; aim = null; body.toggleAttribute('data-mouse', on) }
for (const e of ['pointermove', 'pointerdown']) addEventListener(e, e => { spot = [e.clientX, e.clientY]; if (e.type === 'pointerdown' && e.pointerType === 'touch') { world.wasLive = false; world.history = [] } }) // jari yang baru turun di tempat lain bukan ayunan
$('henti').onclick = e => { e.stopPropagation(); pause() }
$('tikus').onclick = () => { if (booted && stage !== 'lain') useMouse(true) }
let game = null, songs = [], inside = false, page = 'utama', current = [], focus = 0, ready = false, cues = [], picked = 0
const later = (ms, run) => cues.push([performance.now() + ms, run]), feel = kind => send({ type: 'hit', kind })
const sheet = new Stage(); sheet.calm = calm
await sound.list
const RANK = s => { const k = SONGS.findIndex(a => a.file === s.file); return k < 0 ? 4.5 : k }
async function add(s) { const r = await fetch(`/peta/${s.file.replace('.mp3', '.json')}`); if (!r.ok) return null; const map = await r.json(), one = { ...s, map, tempo: new Tempo(map), lights: new Lights(map), words: parseLrc(online ? await far.read(s.file.replace('.mp3', '.lrc')) ?? '' : await (await fetch(`/lagu/${s.file.replace('.mp3', '.lrc')}`)).text()) }; songs = songs.filter(a => a.file !== s.file); songs.push(one); songs.sort((a, b) => RANK(a) - RANK(b)); return one }
if (online) for (const file of await far.names()) { const s = SONGS.find(s => s.file === file), blob = s && await far.read(file); if (blob) { sound.own[file] = URL.createObjectURL(blob); sound.available.push(s) } }
if (online) for (const s of SONGS) if (s.yt && !sound.available.some(a => a.file === s.file)) sound.available.push(s)
for (const s of await (await fetch('/lagu/tambahan.json')).json()) if (!sound.available.some(a => a.file === s.file)) sound.available.push(s)
for (const s of [...sound.available]) if (PLACES[s.place]) await add(s)
const wanted = () => SONGS.filter(s => s.cari && !songs.some(a => a.file === s.file)) // lagu pilihan pemain yang berkasnya belum ada
// Di halaman lagu dan level kertasnya terbuka lebar di kiri: tempat lagu yang disorot terlihat hidup di baliknya.
Object.assign(CUTS, { lagu: [.235, .5, -80, 3.1, .74], ruang: [.235, .5, -80, 3.1, .74], bebas: [.235, .5, -80, 3.1, .74], level: [.225, .5, -97, 3.1, .70] })
const next = (list, v) => list[(list.indexOf(v) + 1) % list.length], bestOf = (s, level) => saved.record?.[`${s.file} ${level}`] ?? 0
const BUZZ = { 0: 'Off', .6: 'Normal', 1: 'Strong' }
const shelf = free => songs.flatMap((s, i) => !!s.bebas === free ? [{ i, name: s.name, note: `${PLACES[s.place].name}. ${s.from}, ${Math.round(s.map.bpm)} beats a minute, ${Math.floor(s.map.end / 60)}:${String(Math.floor(s.map.end % 60)).padStart(2, '0')}.${s.words.length ? ' With lyrics.' : ''}${sound.far(s) ? ' Plays from YouTube.' : ''}`, set: () => { picked = i }, go: 'level' }] : [])
const mixed = () => songs.some(s => !s.bebas)
const home = () => songs[picked]?.bebas && (!online || mixed()) ? 'bebas' : 'lagu'
const PAGES = {
  utama: () => guest ? ({ title: 'Tebas', items: [
    { name: 'Ready', note: 'The host picks the song. It starts by itself.' },
    { name: 'How to play', note: 'Six short steps with your own sword.', run: () => lessons(toMenu) },
    { name: 'Settings', note: 'Sound and effects.', go: 'atur' }, ...(online ? [{ name: 'Add songs', note: 'Your own mp3 and lyric files. They stay in this browser.', flip: () => $('berkas').click() }] : [])] }) : ({ title: 'Tebas', items: [
    { name: 'Play', note: songs.length ? 'Pick a song, then a level.' : 'No songs yet. Put mp3 files in the lagu folder.', go: songs.length ? 'lagu' : null },
    { name: 'With friends', note: room.crowd ? `${room.list.length} players in your room.` : 'Send a link. Everyone cuts the same song.', go: 'ruang' },
    { name: 'How to play', note: 'Six short steps with your own sword.', run: () => lessons(toMenu) },
    ...(online ? [] : [{ name: 'Lyrics', note: songs.some(s => s.words.length) ? 'Your words, standing on the water.' : 'None yet. Paste them once and they move with the song.', go: 'lirik' }]),
    { name: 'Settings', note: 'Vibration, sound, effects.', go: 'atur' }] }),
  ruang: () => { if (!room.open) room.send({ type: 'r:buka' }); return { title: 'Friends', items: [
    { name: 'Copy link', value: room.copied ? 'Copied' : '', note: online ? 'They can be anywhere. Opens in any browser: mouse on a computer, finger on a phone.' : 'Friends on the same Wi-Fi open it in any browser and play with the mouse or a finger. Music comes out of this laptop.', flip: async () => { room.copied = await copy(room.link); if (!room.copied) hint(room.link, '', 0); current = PAGES.ruang().items; sheet.relabel(current) } },
    { name: 'Pick a song', note: 'It starts for everyone at once. Nobody drops out.', go: 'lagu' },
    { name: 'Close room', note: 'The link stops working.', run: () => { room.send({ type: 'r:tutup' }); room.end(); room.open = false; room.list = []; room.copied = false; people(); openMenu('utama', { back: true }) } },
    { name: 'Back', note: 'To the main menu. The room stays open.', go: 'utama', back: true }] } },
  lirik: () => ({ title: 'Lyrics', items: [
    ...songs.filter(s => !s.bebas).map(s => ({ s, name: s.name, value: s.words.length ? 'Added' : 'Empty', note: s.words.length ? `${s.words.length} lines. Open to change them.` : 'Paste the words or drop an .lrc file. Needs the laptop keyboard once.', open: async () => writer.show(s, await (await fetch(`/lagu/${s.file.replace('.mp3', '.lrc')}`)).text()) })),
    { name: 'Show', value: prefs.words ? 'On' : 'Off', note: 'Big words while you play. Songs without lyrics get short shouts made for this game.', flip: () => { prefs.words = !prefs.words } },
    { name: 'Back', note: 'To the main menu.', go: 'utama', back: true }] }),
  lagu: () => online ? ({ title: 'Songs', items: [...shelf(!mixed()), ...(mixed() ? [{ name: 'Free tracks', note: 'Five songs their makers gave away for anyone to use.', go: 'bebas' }] : []), { name: 'Add songs', note: 'Your own mp3 and lyric files. They stay in this browser.', flip: () => $('berkas').click() }, { name: 'Back', note: 'To the main menu.', go: 'utama', back: true }] }) : ({ title: 'Songs', items: [
    ...shelf(false), ...wanted().map(s => ({ place: s.place, name: s.name, value: 'Add file', note: `${PLACES[s.place].name} is ready. Drag your ${s.from} file onto this window and the blocks build themselves.`, flip: () => { if (navigator.userActivation?.isActive) $('berkas').click(); hint(`Add ${s.name}: on the laptop, drag your song file onto this window.`) } })),
    ...(songs.some(s => s.bebas) ? [{ name: 'Free tracks', note: 'Five songs their makers gave away for anyone to use.', go: 'bebas' }] : []),
    { name: 'Back', note: 'To the main menu.', go: 'utama', back: true }] }),
  bebas: () => ({ title: 'Free tracks', items: [...shelf(true), { name: 'Back', note: 'To your songs.', go: 'lagu', back: true }] }),
  level: () => ({ title: songs[picked].name, items: [
    ...Object.entries(LEVELS).map(([k, l]) => ({ name: l.name, value: bestOf(songs[picked], k) ? `Best ${bestOf(songs[picked], k).toLocaleString('en')}` : '', note: l.note, run: () => start(picked, k) })),
    { name: 'Back', note: 'Another song.', go: home(), back: true }] }),
  atur: () => ({ title: 'Settings', items: [
    ...(mouse ? [] : [{ name: 'Vibration', value: BUZZ[prefs.buzz] ?? 'Strong', note: 'How hard the phone shakes, and a test for it.', go: 'getar' }]),
    { name: 'Music', value: prefs.volume ? `${prefs.volume * 100}%` : 'Off', note: 'Song volume.', flip: () => { prefs.volume = next([0, .3, .6, 1], prefs.volume); sound.setVolume(prefs.volume) } },
    { name: 'Cuts', value: ['Off', 'Soft', 'Normal', 'Loud'][[0, .5, 1, 1.5].indexOf(prefs.loud)] ?? 'Normal', note: 'How loud your cuts are over the song.', flip: () => { prefs.loud = next([0, .5, 1, 1.5], prefs.loud); sound.setLoud(prefs.loud) } },
    { name: 'Losing', value: prefs.fail ? 'On' : 'Off', note: prefs.fail ? 'Mistakes drain your energy. Empty ends the song.' : 'Mistakes never end the song.', flip: () => { prefs.fail = !prefs.fail } },
    { name: 'Sync', value: prefs.sync ? `${prefs.sync} ms` : 'Auto', note: 'Leave on Auto. Bluetooth speaker? Raise it until blocks reach the line on the beat.', flip: () => { prefs.sync = next([0, 60, 120, 180, 240, 300], prefs.sync) } },
    { name: 'Effects', value: calm() ? 'Calm' : 'Full', note: still ? 'Calm, following your computer settings.' : 'Calm: no shaking, flashes or flying text.', flip: () => { prefs.calm = !prefs.calm } },
    { name: 'Back', note: 'To the main menu.', go: 'utama', back: true }] }),
  getar: () => ({ title: 'Vibration', items: [
    { name: 'Power', value: BUZZ[prefs.buzz] ?? 'Strong', note: shaky ? 'Every cut shakes the phone. A miss gives two short knocks.' : 'This phone does not vibrate. Speaker rumble works instead.', flip: () => { prefs.buzz = next([0, .6, 1], prefs.buzz); tellPhone() } },
    { name: 'Test', note: 'Shakes the phone for two seconds, and the phone tells you what to check if you feel nothing.', flip: () => send({ type: 'rasa' }) },
    { name: 'Rumble', value: prefs.thump ?? !shaky ? 'On' : 'Off', note: 'Deep knocks through the phone speaker. Turn the phone volume up; you feel them in your palm.', flip: () => { prefs.thump = !(prefs.thump ?? !shaky); tellPhone() } },
    { name: 'Back', note: 'To settings.', go: 'atur', back: true }] }),
  jeda: () => ({ title: 'Paused', items: [
    { name: 'Resume', note: game?.how ? 'Back to the lesson.' : room.live ? 'Starts again for everyone.' : 'Goes back a moment, then keeps going.', run: resume },
    ...(guest && !game?.how ? [] : [{ name: 'Restart', note: 'From the top.', run: () => game.how ? lessons(game.then) : start(game.i, game.level) }]),
    { name: 'Menu', note: 'Leave this song.', run: toMenu, back: true }] }),
  hasil: () => guest ? ({ title: '', items: [{ name: 'Menu', note: 'The host picks the next song.', run: toMenu }] }) : ({ title: '', items: [
    { name: 'Again', note: `${songs[game.i].name}, ${LEVELS[game.level].name}.`, run: () => start(game.i, game.level) },
    { name: 'Songs', note: 'Another song or level.', run: () => { game = null; $('result').hidden = true; show('menu'); openMenu(home(), { at: picked }) } }] })
}
function show(to) { scene = to; world.main = to === 'main' || to === 'muat'; body.toggleAttribute('data-low', false); told = null; body.dataset.scene = to; body.toggleAttribute('data-menu', ['menu', 'jeda', 'hasil'].includes(to)); body.toggleAttribute('data-how', to === 'main' && !!game?.how); $('menu').inert = !body.hasAttribute('data-menu'); body.toggleAttribute('data-hero', ['menu', 'jeda'].includes(to)) }
function openMenu(name, { enter = false, back = false, delay = 0, at = null } = {}) {
  const from = page; page = name; $('ruang').hidden = name !== 'ruang'; world.shift = +['lagu', 'bebas', 'level', 'ruang'].includes(name); const p = PAGES[name](); current = p.items; ready = armed = steered = false; quiet = held = null
  focus = Math.max(0, name === 'level' ? Object.keys(LEVELS).indexOf(saved.level ?? 'easy') : from === 'level' || at !== null ? current.findIndex(c => c.i === picked) : back ? current.findIndex(c => c.go === from) : 0)
  body.classList.toggle('calm', calm()); if (!enter) sheet.go(name)
  sheet.open(name, p.title, current, focus, { back, delay }); [...$('items').children].forEach((b, i) => { b.onpointerenter = () => ready && point(i); b.onclick = () => { point(i); choose() } }); point(focus, true)
  later(calm() ? 120 : delay * 1000 + 430, () => { ready = true })
}
let moved = 0 // kapan pilihan menu terakhir berpindah
function point(i, silent) {
  moved = performance.now()
  if (!current[i]) return
  if (silent || i !== focus) { focus = i; if (!silent) { sound.tick(); feel('tick'); sheet.pick(i) } if (['lagu', 'bebas'].includes(page)) preview(current[i]) }
  const a = $('about'); if (a.textContent !== current[i].note) { a.textContent = current[i].note; a.classList.remove('new'); void a.offsetWidth; a.classList.add('new') }
}
// Lagu yang disorot langsung terdengar, mulai sedikit sebelum drop-nya.
function preview(item) { const s = songs[item.i], place = s?.place ?? item.place; if (!place) return; later(200, () => { if (!['lagu', 'bebas'].includes(page) || current[focus] !== item) return; if (place !== world.place) { world.go(place); if (!calm()) world.jolt = .5 } if (!s || sound.far(s)) return; sound.tune(s.map); if (!ac) return; const k = sound.available.findIndex(a => a.file === s.file); if (sound.song !== k) { sound.pick(k); sound.audio.currentTime = Math.max(0, (s.map.drops[0] ?? 30) - 4) } }) }
// Lagu baru dari pemain. Berkasnya hanya sampai ke laptop ini.
const AUDIO = /\.(mp3|m4a|aac|flac|wav|ogg|opus|webm|mp4)$/i; let taking = false, hide = 0
function hint(text, kind = '', long = 7000) { const box = $('masuk'); clearTimeout(hide); box.textContent = text; box.className = kind; box.hidden = !text; if (long) hide = setTimeout(() => hint('', '', 0), long) }
async function bring(file) {
  if (online) return own([file])
  if (taking || scene === 'main' || scene === 'muat') return; taking = true; hint(`Listening to ${file.name.slice(0, 60)}. Building the blocks takes about half a minute.`, 'jalan', 0)
  try {
    const r = await fetch(`/lagu/baru?nama=${encodeURIComponent(file.name)}`, { method: 'PUT', body: file }), one = await r.json().catch(() => ({})); if (!r.ok) throw new Error(one.why ?? 'That did not work. Try another file.')
    if (!sound.available.some(a => a.file === one.file)) sound.available.push(one); sound.track = null; if (!await add(one)) throw new Error('The map did not come out right.')
    hint(`${one.name} is in. It lives in ${PLACES[one.place].name}.`); const i = songs.findIndex(s => s.file === one.file); if (scene === 'menu' && inside) { picked = i; openMenu('lagu', { at: i }) } else picked = 0
  } catch (e) { hint(e.message, 'gagal', 9000) } finally { taking = false }
}
// Versi online: petanya sudah ada, jadi cukup mencocokkan berkasnya. Lagu dan liriknya boleh dimasukkan sekaligus.
async function own(files) {
  if (taking || scene === 'main' || scene === 'muat') return; taking = true; const good = new Set(), why = []; hint('Reading your songs.', 'jalan', 0)
  try {
    for (const f of [...files].sort((a, b) => /\.lrc$/i.test(b.name) - /\.lrc$/i.test(a.name))) {
      const s = label(f.name).known ?? SONGS.find(s => s.long && s.file.replace('.mp3', '') === f.name.replace(/\.[a-z0-9]+$/i, '').toLowerCase()), name = f.name.slice(0, 40); if (!s) { why.push(`No blocks for ${name} yet.`); continue }
      if (/\.lrc$/i.test(f.name)) { if (f.size > 60000) continue; const text = await f.text(); if (!parseLrc(text).length) { why.push(`No timed lines in ${name}.`); continue } await far.save(s.file.replace('.mp3', '.lrc'), text); if (sound.own[s.file]) await add(s); good.add(s); continue }
      if (!AUDIO.test(f.name) || f.size > 60e6) { why.push(`Cannot use ${name}.`); continue } const long = await far.length(f); if (!(Math.abs(long - s.long) < 1.5)) { why.push(Number.isFinite(long) ? `${s.name}: this recording has another length, so the blocks would miss the beat.` : `Cannot read ${name}.`); continue }
      await far.save(s.file, f); if (sound.own[s.file]) URL.revokeObjectURL(sound.own[s.file]); sound.own[s.file] = URL.createObjectURL(f); sound.track = null; sound.available = sound.available.filter(a => a.file !== s.file || !a.sunyi); if (!sound.available.some(a => a.file === s.file)) sound.available.push(s); if (await add(s)) good.add(s)
    }
    const list = [...good].map(s => s.name.replace(/^\.+/, '')).join(', '); hint([list && `Added: ${list}.`, ...why].filter(Boolean).join(' ') || 'Nothing to add.', list ? '' : 'gagal', 9000); const i = songs.findIndex(s => good.has(SONGS.find(a => a.file === s.file)) && sound.own[s.file]); if (i >= 0 && scene === 'menu' && inside) { picked = i; openMenu('lagu', { at: i }) }
  } catch { hint('This browser would not keep the song. Private windows and full storage do that.', 'gagal', 9000) } finally { taking = false }
}
// Halaman /kirim di laptop pemain menyerahkan lagunya langsung ke tab ini.
const HOME = 'http://127.0.0.1:4196'
if (online && window.opener) { addEventListener('message', async e => { if (e.origin !== HOME || !Array.isArray(e.data?.tebas)) return; await own(e.data.tebas.filter(f => f instanceof File)); e.source.postMessage('selesai', HOME) }); setTimeout(() => window.opener.postMessage(SONGS.every(s => !s.long || sound.own[s.file]) ? 'selesai' : 'siap', HOME), 300) } // sudah terisi: jangan diisi lagi setiap dimuat ulang
$('berkas').multiple = online; $('berkas').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) online ? own(f) : bring(f[0]) }
function choose() {
  const item = current[focus]; if (!item || !ready || !body.hasAttribute('data-menu')) return
  if (item.flip) { item.flip(); save(); sound.strike(1.4); feel('cut'); current = PAGES[page]().items; sheet.relabel(current); sheet.shard(true); body.classList.toggle('calm', calm()); $('about').textContent = current[focus].note; return }
  if (item.open) { ready = false; hot = performance.now(); sound.slash(); sheet.shard(true); item.open(); return }
  if (!item.go && !item.run) { sound.no(); sheet.shard(true); return }
  ready = false; hot = performance.now(); sound.slash(); sound.chop(4, true); feel('cut'); sheet.leave(focus, { title: !!item.go && !item.back, back: item.back }); item.set?.()
  if (item.go) openMenu(item.go, { back: item.back }); else { sheet.clear(); $('about').textContent = ''; item.run() }
}
// Pedang sebagai penunjuk. Saat bergerak pelan, tinggi ujungnya menyorot. Ayunan cepat ke samping memilih sorotan sebelum ayunan itu.
let armed = false, quiet = null, aim = null, hot = -9e9
const span = () => Math.max(26, current.length * 4.2) // derajat dari pilihan teratas sampai terbawah
let steered = false, held = null, down = null, hintAt = -9e9
function floor(now, dip, speed) {
  const can = scene === 'main' || body.hasAttribute('data-menu') && ready || writer.open; if (dip > -30) down = null; if (!can || dip > -48 || speed > 1.6) { if (down?.at) down.at = null; $('floor').style.setProperty('--k', 0); return }
  down ??= { done: false }; down.at ??= now; const k = down.done ? 0 : Math.max(0, now - down.at - 180) / 620; $('floor').style.setProperty('--k', Math.min(1, k)); if (k >= 1) { down.done = true; $('floor').style.setProperty('--k', 0); press('back') }
}
function steer(now, q) {
  const d = turn(q, [0, 1, 0]), yaw = Math.atan2(d[0], -d[2]), pitch = Math.asin(Math.max(-1, Math.min(1, d[1]))) * 180 / Math.PI, old = aim, dt = old ? (now - old.now) / 1000 : 0
  base ??= pitch; if (!old || dt <= 0 || dt > .2) { aim = { now, yaw, pitch, vy: 0, vp: 0 }; return }
  const turned = Math.atan2(Math.sin(yaw - old.yaw), Math.cos(yaw - old.yaw)) * Math.hypot(d[0], d[2]), k = 1 - Math.exp(-dt / .022), vy = old.vy + (turned / dt - old.vy) * k, vp = old.vp + ((pitch - old.pitch) * Math.PI / 180 / dt - old.vp) * k, speed = Math.hypot(vy, vp)
  aim = { now, yaw, pitch, vy, vp }
  floor(now, pitch - base, speed)
  if (writer.mode === 'ketuk') { if (speed < 1.1) armed = true; else if (armed && speed > 4.2) { armed = false; writer.tap() } return }
  if (!body.hasAttribute('data-menu') || !ready) { quiet = null; armed = false; return }
  if (speed < 1.1) { if (!quiet || quiet.moved) quiet = { now, yaw }; if (now - quiet.now > 160) { armed = true; quiet.yaw = yaw } } else if (speed > 2 && quiet) quiet.moved = true
  // Pilihan awal menetap sampai ujungnya sengaja digerakkan, supaya ayunan biasa di layar jeda tidak memilih Restart.
  if (armed && !steered) { held ??= pitch; if (Math.abs(pitch - held) > 4.5) steered = true }
  if (speed < 1.3 && armed && steered) { const n = current.length, at = (base + span() / 2 - pitch) / span() * n; if (Math.abs(at - focus - .5) > .7) point(Math.max(0, Math.min(n - 1, Math.floor(at)))) }
  if (armed && Math.abs(vy) > 4.2 && Math.abs(vy) > Math.abs(vp) * 1.4 && quiet && Math.abs(yaw - quiet.yaw) > .22) { armed = false; quiet = null; choose() }
}
// Dari sambungan ke menu: tebasan pertama membuka kertasnya, lagu jatuh di drop, kata-kata masuk.
function enter() {
  inside = true; const to = game ? scene === 'hasil' ? 'hasil' : 'jeda' : 'utama'; show(to === 'utama' ? 'menu' : to); if (ac && to === 'utama') { sound.drop(calm() ? .1 : .42); sound.gateCut(); if (!calm()) later(330, () => sound.surge()) }
  sheet.go(to, calm() ? 0 : 900); openMenu(to, { enter: true, delay: calm() ? 0 : .32 })
}
function leaveMenu() { inside = false; ready = false; if (!game) show('pintu'); body.toggleAttribute('data-menu', false); body.toggleAttribute('data-hero', false); sheet.clear(); $('about').textContent = ''; sheet.go('pintu', 620) }
function toMenu() { if (room.live) { if (!guest) room.send({ type: 'r:selesai' }); room.end() } game = null; $('result').hidden = true; world.clearRolls(); world.hot = 0; world.words.clear(); sound.endPlay(); sound.tube?.close(); show('menu'); sound.under(); openMenu('utama', { back: true }) }

/* Permainan. */
async function start(i, level) {
  $('result').hidden = true; saved.level = level; save()
  if (ac?.state !== 'running') { waiting = () => start(i, level); game = null; show('muat'); sheet.go('main', 760); return }
  if (!saved.taught) { lessons(() => start(i, level)); return }
  if (!guest && room.crowd) { const { file, name, from, place, bebas, yt } = songs[i]; game = null; show('muat'); sheet.go('main', 760); room.send({ type: 'r:lagu', level, song: { file, name, from, place, bebas: !!bebas }, long: online && !!yt }); return }
  room.end(); if (await load(i, level)) { show('main'); sound.play(-2.4); hud() }
}
async function load(i, level) {
  $('result').hidden = true; world.clearRolls(); game = null; show('muat'); world.shift = 0; sheet.go('main', 760); const s = songs[i]; sound.audio.pause(); picked = i; world.go(s.place)
  try { await Promise.all([sound.ready(s.file), world.open(s.place)]) } catch (e) { if (e.message === 'batal') return false; toMenu(); if (sound.far(s)) hint(`YouTube did not play ${s.name}. Check the connection, or use Add songs with your own file.`, 'gagal', 9000); return false }
  game = { i, level, score: new Score(chart(s.map, level), { offset: saved.offset ?? 0 }), next: 0, end: s.map.end + 1.4, time: -2.4, song: s, dead: null }; world.life = 1; $('retak').replaceChildren()
  sound.tune(s.map); const card = { t: -1.6, end: 1.6, words: s.name.split(' ').map((text, k) => ({ t: -1.6 + k * .27, text })) }, sung = prefs.words ? s.words.length ? s.words : chant(s.map, PLACES[s.place]) : []
  world.words.load(sung[0]?.t < 1.6 ? sung : [card, ...sung]); hintAt = performance.now(); return true
}
function pause(from = null) {
  if (scene !== 'main' || game.dead) return; if (!game.how) { game.from = from ?? Math.max(-2, game.time - 2.4); sound.endPlay(); if (room.live && from === null) room.send({ type: 'r:jeda', n: room.match.n, from: game.from }) }
  world.clearRolls(); world.words.clear(); sound.ring(); show('jeda'); if (inside) openMenu('jeda')
}
function resume() {
  if (ac?.state !== 'running' && !game.how) { waiting = resume; show('muat'); sheet.go('main', 620); return }
  sheet.go('main', 620); if (game.how) { show('main'); teach(); return }
  if (room.live) { show('muat'); room.send({ type: 'r:lanjut', n: room.match.n }); return }
  skip(); show('main'); sound.play(game.from)
}
function skip() {
  const n = game.score.notes; game.next = n.findIndex(x => !x.done && x.t > game.from + 1); if (game.next < 0) game.next = n.length
  for (const x of n.slice(0, game.next)) x.done ??= 'skip' // yang sudah lewat saat jeda tidak dihitung meleset
}
// Tenaga habis: pita lagunya berhenti berputar, layar retak dari balok terakhir, pedang padam, lalu hasilnya.
function collapse(at) {
  if (game.dead || game.how) return; game.dead = { at: performance.now(), t: game.time }; sound.tapeStop(); feel('dead'); world.words.clear(); if (!calm()) { crack(...world.project(at[0], at[1], 0)); world.jolt = 1.4; world.hue.set('#ff3d8b') }
  const mine = game; later(1700, () => { if (game === mine && scene === 'main') finish(true) })
}
function crack(x, y) {
  const rnd = (a, b) => a + Math.random() * (b - a), rays = Array.from({ length: 11 }, (_, i) => { const a = i / 11 * 6.283 + rnd(-.2, .2), p = [[x, y]]; let r = 0, b = a; while (r < innerWidth) { r += rnd(60, 190); b += rnd(-.13, .13); p.push([x + Math.cos(b) * r, y + Math.sin(b) * r]) } return p })
  const d = [...rays, ...[1, 2, 4].map(k => rays.concat([rays[0]]).map(r => r[Math.min(k, r.length - 1)]))].map(p => `M${p.map(q => q.map(v => v.toFixed(0)).join(' ')).join('L')}`).join(''), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg')
  for (const c of ['gelap', 'terang']) { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); e.setAttribute('class', c); e.setAttribute('pathLength', 1); svg.append(e) } $('retak').replaceChildren(svg)
}
function finish(failed = false) {
  const s = game.score, key = `${songs[game.i].file} ${game.level}`, record = !failed && s.total > (saved.record?.[key] ?? 0), far = Math.round(Math.min(1, Math.max(0, game.time / game.song.map.end)) * 100); saved.record = { ...saved.record, ...(record && { [key]: s.total }) }; saved.offset = s.offset; save()
  world.clearRolls(); world.hot = 0; world.words.clear(); show('hasil'); sound.endPlay(); sound.tube?.close(); sound.under(); if (!failed) sound.boom(); later(calm() ? 0 : 500, () => $('retak').replaceChildren()); $('judul').textContent = failed ? 'Failed' : 'Score'; $('result').toggleAttribute('data-failed', failed); const { miss, ...hit } = s.count, cut = Object.values(hit).reduce((a, b) => a + b, 0)
  $('facts').replaceChildren(...[['Accuracy', `${Math.round(s.accuracy * 100)}%`], ['Best combo', s.best], ['Cut', `${cut}/${cut + miss}`], ['Level', LEVELS[game.level].name]].flatMap(([k, v]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })]))
  $('note').textContent = `${failed ? `Energy ran out at ${far}% of the song. ` : record ? 'New record. ' : `Your record: ${(saved.record[key] ?? 0).toLocaleString('en')}. `}${s.count.perfect} perfect, ${s.count.great} great, ${s.count.good} early or late, ${s.count.wrong} wrong way, ${s.count.miss} missed.`
  if (room.live) { room.mine(s.total, s.combo, s.accuracy, true); standing() }
  $('sum').textContent = s.total.toLocaleString('en'); $('result').hidden = false; openMenu('hasil', { delay: calm() ? 0 : .25 })
}
// Latihan: balok menunggu di garis sampai ditebas searah tandanya. Langkah terakhir memakai ketukan.
const COURSE = [
  { title: 'Cut right', text: 'Swing the phone the way the mark points.', put: [{ lane: 0, row: 0, dir: 0 }] },
  { title: 'Cut left', text: 'Same swing, the other way.', put: [{ lane: 0, row: 0, dir: 180 }] },
  { title: 'Cut down', text: 'Pink means up or down. Raise the tip, then chop.', put: [{ lane: 0, row: 0, dir: 270 }] },
  { title: 'Cut slanted', text: 'Orange means a slanted cut. Start top left.', put: [{ lane: 0, row: 0, dir: 315 }] },
  { title: 'One swing, three blocks', text: 'Go wide, straight through all of them.', put: [-1, 0, 1].map(lane => ({ lane, row: 0, dir: 0 })) },
  { title: 'On the beat', text: 'Cut each block when it reaches the bright line.', beat: [0, 180, 0, 180] }
]
function lessons(then) { $('result').hidden = true; world.clearRolls(); game = { how: true, lesson: 0, then, time: 0 }; show('main'); sheet.go('main', 760); later(calm() ? 100 : 500, teach) }
function teach() {
  if (!game?.how || scene !== 'main') return
  const l = COURSE[game.lesson]; world.clearRolls(); game.score = new Score(l.put ? l.put.map(n => ({ ...n, t: 0, wait: true })) : l.beat.map((dir, i) => ({ t: 2.4 + i * 1.3, lane: i % 2 ? -1 : 1, row: 0, dir }))); game.next = 0; game.zero = performance.now(); game.over = false; world.life = 1
  if (l.put) { for (const n of game.score.notes) world.roll(n); game.next = 9 }
}
function learned() {
  const c = game.score.count, good = c.perfect + c.great + c.good; if (game.over || game.score.notes.some(n => !n.done)) return
  game.over = true; const pass = COURSE[game.lesson].put || good >= 2; if (pass) sound.ring()
  later(calm() ? 200 : 620, () => { if (!game?.how || scene !== 'main') return; if (pass) game.lesson++; if (game.lesson < COURSE.length) return teach(); saved.taught = true; save(); game.then() })
}
// Tenaga: naik saat kena, turun saat salah. Di bawah seperempat, pinggir layar memerah.
function power() { const e = game.score.energy, low = prefs.fail && !room.live && e < .25, b = $('tenaga'); b.style.setProperty('--e', e.toFixed(3)); b.toggleAttribute('data-full', e >= .995); body.toggleAttribute('data-low', low && scene === 'main' && !game.how) }
function hud() { power(); const s = game.score, x = multiplier(s.combo), c = $('combo'), n = s.combo > 1 ? s.combo : 0; $('total').textContent = s.total.toLocaleString('en'); if (+c.dataset.n !== n) { c.dataset.n = n; c.replaceChildren(...(n ? [Object.assign(document.createElement('b'), { textContent: n }), Object.assign(document.createElement('span'), { textContent: x > 1 ? `×${x}` : 'combo' })] : [])); if (c.dataset.x < x && n) { sound.lift(); shout(`Times ${x}`) } c.dataset.x = x; if (n && !calm()) c.animate([{ transform: 'skewX(-9deg) scale(1.4)' }, { transform: 'skewX(-9deg)' }], { duration: 190, easing: 'cubic-bezier(.16,.9,.3,1)' }) } }
const shout = text => pop(text, [0, 1.95, -1.4], 'shout')
let popAt = 0
function pop(text, at, kind) {
  const e = $('pops').children[popAt++ % 6], [x, y] = world.project(...at); e.textContent = text; e.className = kind; e.style.left = `${Math.max(80, Math.min(innerWidth - 80, x))}px`; e.style.top = `${y - innerHeight * .09}px`; e.getAnimations().forEach(a => a.cancel())
  e.animate(calm() ? [{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }] : [{ opacity: 1, transform: 'translate(-50%,-50%) scale(1.7) rotate(-6deg)' }, { opacity: 1, transform: 'translate(-50%,-80%) scale(1) rotate(-3deg)', offset: .22 }, { opacity: 1, transform: 'translate(-50%,-110%) rotate(-3deg)', offset: .7 }, { opacity: 0, transform: 'translate(-50%,-150%) rotate(-3deg)' }], { duration: 620, easing: 'cubic-bezier(.16,.9,.3,1)' })
}
const judge = at => { if (prefs.fail && !room.live && game.score.energy <= 0) collapse(at) }
const NAMES = { perfect: 'Perfect', great: 'Great', good: 'Good', wrong: 'Wrong way', miss: 'Miss' }; let nagged = 0
const world = new World($('scene'), { calm: still, place: songs[0]?.place,
  // Boleh dipotong? Ayunan balik yang lewat jauh sebelum ketukan dibiarkan, supaya mengembalikan tangan tidak dihukum.
  accept: (note, v) => {
    if (scene !== 'main' || game.dead) return false; const right = along(note, v) >= .45; note.right = right || !!LEVELS[game.level]?.free
    if (game.how) { if (!right && performance.now() - nagged > 900 && !game.over) { nagged = performance.now(); pop('Other way', [note.lane * .5, 1.35, 0], 'wrong') } return right }
    return note.right || note.t - game.time < .1
  },
  onCut: ({ speed, x, at, note, v, tilt }) => {
    world.last = { v: v.map(n => +n.toFixed(2)), at: at.map(n => +n.toFixed(2)), dir: note.dir, when: performance.now() }
    const r = scene === 'main' ? game.score.hit(note, note.wait ? 0 : game.time, note.right) : null; if (!r) return
    feel(note.big ? 'big' : r.grade === 'wrong' ? 'wrong' : r.grade === 'perfect' ? 'perfect' : 'cut'); world.strike(note.big ? 2 : r.grade === 'perfect' ? 1 : r.grade === 'wrong' ? .3 : .6)
    sound.cut({ t: note.wait || game.how ? null : note.t, grade: r.grade, big: note.big, pan: x })
    pop(note.big ? 'Clean split' : note.wait ? 'Yes' : NAMES[r.grade], at, note.wait ? 'perfect' : r.grade); if (note.big) world.splitMoon(Math.atan(Math.tan(tilt))); if (game.how) learned(); else { hud(); judge(at) }
  },
  // Balok yang lewat saat layarnya membeku bukan kesalahan pemain.
  onMiss: (note, at) => { if (scene !== 'main' || game.dead) return; if (performance.now() - frozen < 600) { note.done ??= 'beku'; return } if (!game.score.miss(note)) return; pop(NAMES.miss, [at[0], .7, .2], 'miss'); sound.lost(); feel('miss'); if (!calm()) { world.jolt = Math.max(world.jolt, .5); world.hue.set('#ff3d8b') } if (game.how) learned(); else { hud(); judge([at[0], 1]) } },
  onSplash: ({ hard, x }) => sound.splash(hard, x) })
const writer = new Writer($('lirik'), { sound, clock: clockAt, saved: (s, w) => { s.words = w }, closed: played => { if (played) { sound.endPlay(); sound.under() } openMenu('lirik', { back: true }) } })
addEventListener('keydown', e => {
  if (writer.open) { if (e.key === 'Escape') writer.close(); else if (writer.mode === 'ketuk') { if (e.key === ' ') { e.preventDefault(); if (!e.repeat) writer.tap() } else if (e.key === 'Backspace') writer.undo() } return }
  if (e.repeat) return; const move = { ArrowDown: 1, ArrowUp: -1 }[e.key]
  if (scene === 'main') { if (e.key === 'Escape' || e.key === ' ') { e.preventDefault(); pause() } return }
  if (!body.hasAttribute('data-menu')) return
  if (move) { e.preventDefault(); point((focus + move + current.length) % current.length) } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose() }
  else if (e.key === 'Escape') back()
})
function back() { const i = page === 'jeda' ? 0 : current.findIndex(c => c.back); if (ready && i >= 0) { point(i); choose() } }
// Tombol di HP: ok, kembali, jeda. Menunjuk ke lantai sebentar sama dengan kembali atau jeda.
function press(key) {
  if (stage !== 'main') return
  if (writer.open) { if (key === 'ok') writer.tap(); else writer.mode === 'ketuk' ? writer.undo() : writer.close(); return }
  if (scene === 'main') { if (key !== 'ok') pause() } else if (body.hasAttribute('data-menu')) key === 'ok' ? choose() : back()
}
// Berkas lirik boleh dijatuhkan di mana saja; lagunya ditebak dari nama berkas, atau yang sedang disorot.
addEventListener('dragover', e => { e.preventDefault(); body.classList.toggle('seret', scene !== 'main' && [...e.dataTransfer.items].some(i => /^(audio|video)/.test(i.type))) })
addEventListener('dragleave', e => { if (!e.relatedTarget) body.classList.remove('seret') })
addEventListener('drop', async e => {
  e.preventDefault(); body.classList.remove('seret'); const f = e.dataTransfer.files[0]; if (online) return f && own(e.dataTransfer.files); if (f && AUDIO.test(f.name)) return bring(f)
  if (!f || f.size > 60000 || !/\.(lrc|txt)$/i.test(f.name) || scene === 'main' || !songs.length) return
  const flat = s => s.toLowerCase().replace(/[^a-z0-9]/g, ''), s = writer.open ? writer.song : songs.find(s => flat(f.name).includes(flat(s.file.replace('.mp3', '')))) ?? current[focus]?.s ?? songs[0]; ready = false; writer.show(s, await f.text())
})
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.audio.pause() } else if (scene !== 'main' && ac) sound.under() })

let told = null, liveStage = '', since = 0
function talk(now) {
  const live = mouse || now - seen < 1200
  if (stage !== 'lain') { if (live) stage = mouse || set ? 'main' : 'sama'; else if (stage === 'main' || stage === 'sama') { stage = 'putus'; pause() } else if (stage === 'putus' && now - since > 6000) stage = 'cari' }
  else pause()
  if (stage !== liveStage) {
    liveStage = stage; since = now; $('go').textContent = stage === 'buka' ? 'Now tap Start' : 'Tap Start'
    if (stage === 'main' && !inside) enter(); else if (['cari', 'buka'].includes(stage) && inside) leaveMenu()
    if (!inside && !calm()) sheet.crack(stage === 'sama' ? 1 : stage === 'buka' ? .5 : 0)
    body.toggleAttribute('data-away', inside && stage !== 'main'); if (!inside) body.toggleAttribute('data-hero', stage === 'sama'); body.dataset.on = +!['cari', 'buka'].includes(stage); body.dataset.live = +(stage === 'main')
  }
  const l = game?.how && scene === 'main' ? COURSE[game.lesson] : null
  const [a, b] = stage === 'sama' && asks ? ['Feel the phone shake?', 'Answer on the phone.'] : stage === 'sama' ? ['Point at this screen', 'Top edge of the phone toward the laptop. Then tap the phone.'] : stage === 'putus' ? ['Phone is gone', 'Unlock it and keep the page open. Or scan again.'] : stage === 'lain' ? ['Open in another tab', 'This game runs in one tab at a time.'] : stage !== 'main' ? []
    : room.live && scene === 'muat' && !waiting ? ['Waiting for everyone', 'It starts by itself.'] : waiting ? [touch ? 'Tap once' : 'Click the laptop once', 'The browser keeps music off until you do.'] : l ? [l.title, `${game.lesson + 1} of ${COURSE.length}. ${mouse ? touch ? l.text.replace('Swing the phone', 'Swipe').replace('Raise the tip, then chop.', 'Swipe down.') : l.text.replace('the phone', 'the mouse') : l.text}`] : []
  const key = `${a}|${b}`; if (key !== told) { told = key; $('say').replaceChildren(...(a ? [a, Object.assign(document.createElement('small'), { textContent: b })] : [])); if (a && !calm()) $('say').animate([{ transform: 'translateX(-70vw) skewX(38deg)' }, { transform: 'translateX(1.5vw) skewX(-9deg)', offset: .65 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.16,.9,.3,1)' }) }
  return live && (mouse || set > 0)
}
const middle = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : NaN
setInterval(() => { const a = middle(ages); $('data').hidden = !(a > 45); $('data').textContent = `Slow Wi-Fi: phone is ${Math.max(0, a).toFixed(0)} ms late` }, 500)
// Browser sesekali memberi satu bacaan jam suara yang meloncat. Loncatan sesaat diabaikan; yang menetap diikuti.
let tick = { zero: null, lean: 0, odd: 0 }, jumps = []
function clockAt(now) {
  if (sound.tubing) return sound.songAt(now) - prefs.sync / 1000 // jam videonya sudah diratakan di tayang.js
  const lean = sound.songAt(now) - prefs.sync / 1000 - now / 1000, away = lean - tick.lean
  if (tick.zero !== sound.zero) tick = { zero: sound.zero, lean, odd: 0 }
  else if (Math.abs(away) < .025) { tick.lean += away * .05; tick.odd = 0 } else { if (++tick.odd > 8) { tick.lean = lean; tick.odd = 0 } jumps.push([+(now / 1000 + tick.lean).toFixed(2), Math.round(away * 1000), tick.odd]); if (jumps.length > 60) jumps.shift() }
  return now / 1000 + tick.lean
}
const LATE = 1.3, DRAW = .012 // gambar yang dihitung sekarang baru terlihat kira-kira satu gambar kemudian
// Lampu panggung memakai peta lagu yang sedang terdengar, juga di menu.
function lamp(s, t) { const l = s.lights.at(t); world.lights = { count: s.tempo.at(t), step: s.tempo.beat, ...l } }
let menuAt = 0
function idle(now) {
  const s = ac && !sound.audio.paused && songs.find(s => s.file === sound.available[sound.song]?.file); if (!s) { world.lights = { count: now / 540, step: .54, kick: .18, snap: 0, snares: 0 }; world.hot = 0; return }
  const t = sound.audio.currentTime - sound.late; lamp(s, t); if (s.map.drops.some(d => menuAt < d && t >= d && t - menuAt < .3)) world.burst = 1; menuAt = t; world.hot = s.map.drops.some(d => t >= d && t < d + 30) ? 1 : 0
}
// Ayunan yang sudah pasti kena: bunyinya dijadwalkan sekarang supaya terdengar tepat di ketukan, dan motor HP disuruh mulai berputar.
let lead = .06
function foresee(t) {
  lead = Math.min(.13, sound.late + prefs.sync / 1000 + .035); for (const p of world.pieces) { const x = p.fly; if (!x || x.wait || x.done || x.soon) continue; const left = x.t - t; if (left > lead || left < -.03) continue
    if (world.coming(x, Math.max(45, left * 1000 + 25))) { x.soon = true; if (!game.how) sound.cut({ t: x.t, big: x.big, pan: x.lane * .5 }); feel('soon') } }
}
function play(now) {
  if (scene !== 'main' || !game) { world.song = null; idle(now); return }
  if (game.how && !game.score) return
  if (game.dead) { const k = Math.min(1, (now - game.dead.at) / 1000 / LATE), t = game.dead.t + LATE * (1 - (1 - k) ** 2.5) / 2.5; world.song = t; world.life = 1 - k; world.hot = 0; lamp(game.song, t); return }
  const t = game.time = game.how ? (now - game.zero) / 1000 : clockAt(now), n = game.score.notes; world.song = t + DRAW // gambar terkunci ke lagu; offset hanya untuk nilai. Kalau gambarnya ikut bergeser, pemain yang mengikuti gambar membuatnya melenceng terus
  while (game.next < n.length && n[game.next].t - LEAD < t) { const x = n[game.next++]; if (!x.done) world.roll(x) }
  if (game.how) { const c = t / .65, k = Math.exp(-(c - Math.floor(c)) * 4); world.lights = { count: c, step: .65, kick: k * .7, snap: 0, snares: 0 } } else lamp(game.song, t)
  foresee(t); world.life += ((prefs.fail && !room.live && !game.how && game.score.energy < .25 ? .62 : 1) - world.life) * .06
  if (game.how) return
  const drop = songs[game.i].map.drops.filter(d => d <= t).at(-1); world.hot = drop === undefined ? 0 : Math.floor((t - drop) / 8) % 2 ? .35 : 1
  $('bar').style.transform = `scaleX(${Math.max(0, Math.min(1, t / game.end))})`
  if (t > game.end) finish()
}

const paper = $('hero').getContext('2d'), stalls = []; let lastFrame = 0
let swung = false
function frame() {
  requestAnimationFrame(frame)
  const now = performance.now(); if (lastFrame && now - lastFrame > 60 && !document.hidden) { stalls.push([Math.round(now - lastFrame), scene, page, Math.round(now)]); if (stalls.length > 40) stalls.shift() }
  if (lastFrame && now - lastFrame > 220) frozen = now
  const took = Math.min(100, now - (lastFrame || now)); lastFrame = now
  const live = talk(now) && stage !== 'lain', turnY = calm() ? .3 : Math.sin(now / 1500) * .5, a = .16
  const idle = [Math.sin(a) * Math.cos(turnY), Math.sin(turnY) * Math.cos(a), 0, Math.cos(turnY) * Math.cos(a)], k = Math.hypot(...idle), rest = idle.map(v => v / k)
  if (cues.length) { const due = cues.filter(c => c[0] <= now); if (due.length) { cues = cues.filter(c => c[0] > now); for (const [, run] of due) run() } }
  world.calm = calm(); play(now); sound.beat(); world.bins = sound.bins
  const tips = scene === 'main' ? now - hintAt < 7000 && !game?.how ? 'song' : '' : body.hasAttribute('data-menu') && stage === 'main' && !writer.open ? 'menu' : ''; if (body.dataset.tips !== tips) body.dataset.tips = tips
  if (snap) { snap = false; world.wasLive = false; world.history = []; aim = null }
  const arrived = seen > 0 && now - seen < 1200, q = mouse ? world.under(...spot) : live || arrived ? pose.at(clock.list.length ? now + clock.offset : pose.last.t) : null
  mix = Math.max(0, Math.min(1, mix + (live ? 1 : -1) * (calm() ? 1 : took / 340)))
  const shown = q && live ? mix < 1 ? slerp(rest, q, mix) : q : rest
  if (live && mix === 1 && !mouse) steer(now, q); else aim = null
  if (body.hasAttribute('data-hero')) drawSword(paper, shown, { hot: now - hot < 160 ? 1 : 0 })
  world.render(shown, now, { live: live && mix === 1 })
  if (live) { const f = world.fast ?? 0; if (f > .4 && !swung) { swung = true; if (scene === 'main') sound.swish(f, world.blade.position.x) } else if (f < .15) swung = false }
}
const p95 = a => a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length * .95)] : NaN
show('pintu'); sound.quiet = guest && !online; if (!guest) sound.greet().then(ok => { if (ok) wake() })
window.uji = () => ({ mouse, video: sound.tubing ? sound.tube.facts() : null, room: { link: room.link, id: room.id, list: room.list, rank: room.rank, trip: room.clock.trip }, heard: scene === 'main' && !game?.how && sound.source ? sound.songAt(performance.now()) : null, stage, scene, page, focus, open: ready, armed, items: current.map(c => c.name), lesson: game?.how ? game.lesson : null, waiting: world.pieces.filter(p => p.fly?.wait).map(p => [p.fly.lane, p.fly.row, p.fly.dir]), told, set, total, direct: direct(), trip: clock.trip, age: { mid: middle(ages), p95: p95(ages) }, gap: { mid: middle(gaps), p95: p95(gaps) }, cuts: world.cuts, words: world.words.on, lines: world.words.lines.length, writer: writer.mode, ready: world.ready, pace: world.pace, ratio: world.ratio, q: world.q, pieces: world.pieces.length, calls: world.renderer.info.render.calls, link: code.link, sound: ac?.state, place: world.place, life: world.life, energy: game?.score?.energy, dead: !!game?.dead, late: sound.late, lead, songs: songs.map(s => s.name),
  jumps, stalls, last: world.last, game: game?.score && { time: game.time, total: game.score.total, combo: game.score.combo, count: game.score.count, offset: game.score.offset, end: game.end, missed: game.score.notes.filter(n => n.done === 'miss').map(n => [n.t, n.lane, n.row, n.dir]), left: game.score.notes.filter(n => !n.done).length, notes: game.score.notes.filter(n => !n.done && n.t > game.time - .3).slice(0, 6) } })
window.coba = (i, level, place) => { saved.taught = true; prefs.fail = false; if (place) songs[i].place = place; return start(i, level) }
window.kilat = () => world.splitMoon(.4)
window.bahan = () => world.renderer.info.programs.map(p => ({ k: p.cacheKey, name: p.type ?? p.name, src: p.cacheKey.split(',')[0].slice(0, 24) + '/' + p.cacheKey.split(',')[1]?.slice(0, 24) }))
window.dunia = () => world
window.kunci = level => { world.sharp(level); world.locked = true }
window.pasang = list => { world.clearRolls(); game.over = true; game.score = new Score(list.map(n => ({ ...n, t: 0, wait: true }))); game.next = 99; for (const n of game.score.notes) world.roll(n) }
window.kata = (i, text) => { songs[i].words = parseLrc(text) }
window.lompat = at => { game.score.notes.forEach(n => { if (n.t < at + .5) n.done ??= 'uji' }); world.clearRolls(); game.next = game.score.notes.findIndex(n => !n.done); if (game.next < 0) game.next = game.score.notes.length; sound.play(at) }
// Dunia lain disiapkan selama menunggu HP. Di menu hanya saat pemain diam, supaya pedangnya tidak tersendat.
world.busy = () => scene === 'menu' && inside && performance.now() - moved < 2500
booted = true; body.toggleAttribute('data-siap', true); $('tikus').classList.remove('dini'); if (window.dini) $('tikus').onclick(); for (const m of early) heard(m, performance.now()); frame(); world.prepare(Object.keys(PLACES).filter(id => [...songs, ...wanted()].some(s => s.place === id))).then(() => { window.siap = true })
