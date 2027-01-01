import '@fontsource/bungee/latin-400.css'
import '@fontsource/oleo-script-swash-caps/latin-400.css'
import '@fontsource-variable/archivo/wdth.css'
import { gate, initialGate, cameraReason, HOLD_MS } from './gate.js'
import { Fist, Aim, Palm, Swipe, Sword, REACH, toScreen, tip, edge, nearest, isOpenPalm, openness } from './hand.js'
import { Motion } from './motion.js'
import { Judge, RULES, ease, multiplier } from './judge.js'
import { Tracker } from './tracker.js'
import { CamView } from './cam.js'
import { World, plane, hueOf, HIT_Z } from './world.js'
import { fonts } from './paint.js'
import { Stage } from './stage.js'
import { Lyric, parseLrc } from './lyric.js'
import { drawHand } from './paper.js'
import { OPEN, TWO, FIST, blendPose, swingPose, local } from './pose.js'
import { Sound } from './audio.js'
import inLove from './peta/in-love.json'

const $ = id => document.getElementById(id)
const body = document.body, video = $('video')
const still = matchMedia('(prefers-reduced-motion: reduce)')
const saved = (() => { try { return JSON.parse(localStorage.getItem('tebas') ?? '{}') } catch { return {} } })()
const prefs = { reach: saved.reach in REACH ? saved.reach : 'sedang', volume: [0, .3, .6, 1].includes(saved.volume) ? saved.volume : .6, calm: saved.calm === true, delay: Number.isFinite(saved.delay) ? Math.max(-.05, Math.min(.22, saved.delay)) : .04, tutor: saved.tutor === 2 ? 2 : 0, level: saved.level === 'normal' ? 'normal' : 'easy', flip: typeof saved.flip === 'boolean' ? saved.flip : null, cam: saved.cam ?? '', lyric: saved.lyric !== false, best: Number.isFinite(saved.best) ? saved.best : 0, bestEasy: Number.isFinite(saved.bestEasy) ? saved.bestEasy : 0 }
const calm = () => prefs.calm || still.matches
const save = () => { try { localStorage.setItem('tebas', JSON.stringify(prefs)) } catch { /* penyimpanan diblokir: pengaturan berlaku sampai halaman ditutup */ } }
// Kotak dirapatkan ke tengah: tebasan datang dari pergelangan, jadi lengan tidak perlu pindah jauh.
const MAP = { file: 'in-love.mp3', name: 'In Love With Myself', ...inLove, notes: inLove.notes.map(n => n.big ? n : { ...n, x: n.x * .44, y: n.y * .38 }) }
const EASY = ease(MAP.notes), chart = () => prefs.level === 'easy' ? EASY : MAP.notes, bestKey = () => prefs.level === 'easy' ? 'bestEasy' : 'best'
const GAIN = { dekat: 1.3, sedang: 1, lebar: .8 }

let now = initialGate, hand = null, seenAt = 0, lastHand = 0, mode = 'pintu', page = 'utama', focus = 0, ready = false
let cues = []   // urutan kejadian transisi: [waktu, aksi]
const later = (ms, run) => cues.push([performance.now() + ms, run])
// Angka halus ini dicocokkan dengan rekaman gerakan tangan pemain: tebakan jauh ke depan membuat bilah melesat melewati tangan.
const quick = { ahead: 45, blend: 18 }, finger = new Motion(2, quick), whole = new Motion(42, quick), saber = new Motion(4, quick), fist = new Fist(), aim = new Aim(), palm = new Palm(), swipe = new Swipe(), sword = new Sword()
const letGo = () => { fist.reset(); aim.reset(); palm.reset(); finger.reset(); whole.reset(); saber.reset() }
const sound = new Sound(); sound.volume = prefs.volume
await fonts()
const stage = new Stage(), lyric = new Lyric($('lyric')); stage.calm = calm
const world = (() => { try { return new World($('scene')) } catch (error) { $('step').textContent = "This browser can't show the game's graphics. Try the latest Chrome or Edge."; $('open').hidden = true; throw error } })()
const cam = new CamView($('view'), video); cam.clear()
const tracker = new Tracker(video, { onHand, onLight: () => { $('step').textContent = 'Camera is on. Getting hand tracking ready.' }, onEnd: () => send({ type: 'failed', reason: cameraReason('Ended') }) })
const setMode = m => { mode = m; body.dataset.mode = m; body.toggleAttribute('data-menu', ['menu', 'jeda', 'hasil'].includes(m)) }

/* ---------- gerbang ---------- */
const steps = {
  tutup: 'You play this with one hand, so the camera has to be on.',
  minta: 'Allow the camera in your browser.',
  cari: 'Raise one open hand and hold it. You are cutting the way in.',
  arah: 'Swipe to your right'
}
function send(event) {
  const before = now; now = gate(now, event)
  if (now === before) return
  if (now.state !== before.state) enter()
}
function enter() {
  const { state, error } = now
  body.dataset.state = state
  if (state !== 'masuk') $('step').textContent = error ?? steps[state] ?? ''
  body.toggleAttribute('data-error', !!error)
  $('camnote').textContent = state === 'tutup' ? 'Camera off' : state === 'minta' ? 'Waiting for permission' : 'Camera on'
  if (state === 'tutup') {
    tracker.close(); hand = null; lastHand = 0; cues = []; ready = false; game = null; letGo(); cam.clear(); sound.stop(); sound.under(); coach(null); lyric.clear()
    setMode('pintu'); stage.clear(); stage.go('pintu', 520); world.clearLane(); world.dark(); front = null; world.go('masuk', calm() ? 0 : .8); hero.on = 0
    $('result').hidden = true; $('menu').inert = true; $('login').inert = false; $('open').focus({ preventScroll: true })
  }
  if (state === 'arah') { swipe.reset(); sound.ring(880, .4, .12) }
  if (state === 'masuk') { $('login').inert = true; letGo(); connect() }
}
async function openCamera() {
  if (now.state !== 'tutup') return
  sound.wake(); send({ type: 'start' }); sound.under()
  try { await tracker.open(); send({ type: 'granted' }) } catch (error) { send({ type: 'failed', reason: cameraReason(error) }) }
}
$('open').addEventListener('click', openCamera)
// Lagu di layar masuk. Browser menahan suara sampai ada klik atau tombol; kalau ditahan, layar mengatakannya.
let muted = false
const quiet = on => { muted = on; body.toggleAttribute('data-quiet', on) }
function unmute() { removeEventListener('pointerdown', unmute); removeEventListener('keydown', unmute); quiet(false); sound.wake(); if (now.state === 'tutup') sound.under() }
addEventListener('pointerdown', unmute); addEventListener('keydown', unmute)
sound.greet().then(ok => { if (!ok && !sound.ctx && sound.available.length) quiet(true) })
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (mode === 'main') pause(); sound.hushed = !sound.audio.paused; sound.audio.pause() } else if (sound.hushed) { sound.hushed = false; sound.audio.play().catch(() => {}) }
})

// Dari kamera ke menu, satu gerakan tanpa potongan: sayatan yang dibuka telapak terbuka lebar, tangan pemain
// melompat keluar dari kotak kamera menjadi origami besar, kota menyala di baliknya, lalu kata menu menghantam masuk.
let front = null, keyed = null, closedAt = 0   // Kepalan yang bertahan melipat bilah; tebasan cepat yang sekejap tampak mengepal tidak.
function connect() {
  setMode('sambung'); $('menu').inert = false
  if (calm()) { sound.drop(.1); world.power(-110); world.go('menu', 0); stage.go('utama'); hero.jump(0); openMenu('utama'); return }
  sound.drop(.42); sound.gateCut(); stage.go('utama', 900); hero.jump(820)
  later(60, () => world.go('menu', 1.5)); later(330, () => { front = performance.now(); sound.surge(); world.bolt(1.2); world.kick = .6 })
  later(430, () => openMenu('utama', { enter: true }))
}

/* ---------- menu ---------- */
const next = (list, v) => list[(list.indexOf(v) + 1) % list.length]
const words = { dekat: 'Close', sedang: 'Normal', lebar: 'Wide' }
const canPlay = () => sound.available.some(s => s.file === MAP.file)
const pages = {
  utama: () => ({ title: 'Tebas', items: [
    { name: 'Play', note: canPlay() ? `${MAP.name}. ${prefs.level === 'easy' ? 'Easy' : 'Normal'}. Cut every box on the beat.` : 'in-love.mp3 is missing from the lagu folder.', run: canPlay() ? startGame : null },
    { name: 'How to play', note: 'Seven short steps, with your own hand.', run: () => startGame('how') },
    { name: 'Songs', note: 'Pick the menu music and check lyrics.', go: 'lagu' },
    { name: 'Settings', note: 'Level, direction, reach, music, lyrics, effects.', go: 'atur' },
    { name: 'Quit', note: 'Turn off the camera and leave.', run: () => send({ type: 'leave' }) }
  ] }),
  lagu: () => ({ title: 'Songs', items: [
    ...sound.available.map((s, i) => ({ name: s.name, value: sound.song === i && !sound.audio.paused ? 'On' : '', note: s.file === MAP.file ? `${s.from}. ${words_.length ? 'Lyrics found.' : 'No lyrics yet: put in-love.lrc in the lagu folder.'}` : `${s.from}. Menu music only.`, flip: () => sound.pick(i) })),
    { name: 'Back', note: sound.available.length ? 'To the main menu.' : 'No songs in the lagu folder yet.', go: 'utama', back: true }
  ] }),
  atur: () => ({ title: 'Settings', items: [
    { name: 'Reach', value: words[prefs.reach], note: 'Close: small moves are enough. Wide: calmer, bigger moves.', flip: () => { prefs.reach = next(Object.keys(REACH), prefs.reach); save() } },
    { name: 'Level', value: prefs.level === 'easy' ? 'Easy' : 'Normal', note: 'Easy: about one box a second, right, left and down only.', flip: () => { prefs.level = prefs.level === 'easy' ? 'normal' : 'easy'; save() } },
    { name: 'Direction', value: prefs.flip ? 'Flipped' : 'Normal', note: 'Select this if left and right feel swapped.', flip: () => { prefs.flip = !prefs.flip; letGo(); save() } },
    { name: 'Music', value: prefs.volume ? `${prefs.volume * 100}%` : 'Off', note: 'Song volume.', flip: () => { prefs.volume = next([0, .3, .6, 1], prefs.volume); sound.setVolume(prefs.volume); save() } },
    { name: 'Lyrics', value: prefs.lyric ? 'On' : 'Off', note: words_.length ? 'Big moving words while you play.' : 'Put in-love.lrc in the lagu folder to see lyrics.', flip: () => { prefs.lyric = !prefs.lyric; save() } },
    { name: 'Effects', value: calm() ? 'Calm' : 'Full', note: still.matches ? 'Calm, following your computer settings.' : 'Calm: no shaking, flashes or flying text.', flip: () => { prefs.calm = !prefs.calm; save() } },
    { name: 'Back', note: 'To the main menu.', go: 'utama', back: true }
  ] }),
  jeda: () => ({ title: 'Paused', items: [
    { name: 'Resume', note: 'Rewinds a moment, then keeps going.', run: resume },
    { name: 'Restart', note: 'From the top.', run: () => startGame(game?.how ? 'how' : undefined) },
    { name: 'Menu', note: 'Leave this song.', run: toMenu, back: true }
  ] }),
  hasil: () => ({ title: '', items: [
    { name: 'Again', note: 'Same song, from the top.', run: startGame },
    { name: 'Menu', note: 'Back to the main menu.', run: toMenu, back: true }
  ] })
}
let current = []
function openMenu(name, { enter = false, back = false, delay = 0 } = {}) {
  const start = name === 'utama' ? Math.max(0, ['', '', 'lagu', 'atur'].indexOf(page)) : 0
  setMode(['jeda', 'hasil'].includes(name) ? name : 'menu'); page = name; const p = pages[name](); current = p.items; focus = back ? start : 0; ready = false
  body.classList.toggle('calm', calm()); if (!enter) stage.go(name)
  stage.open(name, p.title, current, focus, { back, delay }); point(focus, true)
  if (enter && !calm()) $('where').animate([{ transform: 'translateX(40vw) skewX(-30deg)' }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.16,.9,.3,1)' })
  later(calm() ? 120 : delay * 1000 + 430, () => { ready = true })
}
function point(i, quiet) {
  if (i < 0 || !current[i]) return
  if (quiet || i !== focus) { if (!quiet) { sound.tick(); stage.pick(i) } focus = i }
  if ($('about').textContent !== current[i].note) { const a = $('about'); a.textContent = current[i].note; a.classList.remove('new'); void a.offsetWidth; a.classList.add('new') }
}
function choose() {
  const item = current[focus]
  if (!item || !ready || now.state !== 'masuk') return
  if (item.flip) { item.flip(); sound.strike(1.4); current = pages[page]().items; stage.relabel(current); stage.shard(true); body.classList.toggle('calm', calm()); $('about').textContent = current[focus].note; return }
  if (!item.go && !item.run) { sound.no(); stage.shard(true); return }
  // Halaman lama dan baru bergerak bersamaan. Tidak ada jeda kosong di antaranya.
  ready = false; sound.slash(); sound.chop(4, true); stage.leave(focus, { title: !!item.go && !item.back, back: item.back })
  if (item.go) openMenu(item.go, { back: item.back }); else { stage.clear(); $('about').textContent = ''; item.run() }
}
// Setelah kamera menyala, papan ketik tetap bisa dipakai sebagai jalan aksesibilitas. Mouse sengaja tidak.
addEventListener('keydown', e => {
  if (e.repeat && e.key === 'Enter') return e.preventDefault()
  if (now.state !== 'masuk') return
  if (mode === 'main') { if (e.key === 'Escape') pause(); return }
  if (!body.hasAttribute('data-menu')) return
  const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
  if (move) { keyed = true, point((focus + move + current.length) % current.length); e.preventDefault() }
  else if (e.key === 'Enter' || e.key === ' ') { choose(); e.preventDefault() }
  else if (e.key === 'Escape' && ready) { if (page === 'jeda') { ready = false; stage.clear(); resume() } else if (['lagu', 'atur'].includes(page)) openMenu('utama', { back: true }) }
})

/* ---------- permainan ---------- */
const COURSE = [
  { kind: 'two', title: 'Two fingers out', text: 'They are your blade. Fold the other fingers in.' },
  { kind: 'cut', d: 0, title: 'Cut right', text: 'Flick your wrist along the arrow.' },
  { kind: 'cut', d: 180, title: 'Cut left', text: 'Same flick, the other way.' },
  { kind: 'cut', d: 270, title: 'Cut down', text: 'From top to bottom.' },
  { kind: 'beat', d: 0, title: 'On the beat', text: 'Cut when the frame closes around the box.' },
  { kind: 'palm', title: 'Open your hand', text: 'Hold it still to pause. In a menu it means back.' },
  { kind: 'fist', title: 'Close your hand', text: 'That means OK, in every menu.' }
]
let game = null, words_ = []
fetch(`/lagu/${MAP.file.replace(/\.mp3$/, '.lrc')}`).then(r => r.ok && !/html/.test(r.headers.get('content-type')) ? r.text() : '').then(t => { words_ = parseLrc(t) }).catch(() => {})
async function startGame(how) {
  setMode('siap'); $('result').hidden = true; world.clearLane(); world.go('main', calm() ? 0 : .95); stage.go('main', 760); sound.audio.pause(); hint(''); tally(0, 0); sword.reset(); saber.reset(); lyric.clear()
  const mine = game = { judge: null, stage: 'muat', lesson: 0, from: -2.4, charge: 0, shown: 0, how: how === 'how' }
  if (!mine.how) try { await sound.ready(MAP.file) } catch { if (game === mine) { game = null; toMenu() } return }
  if (game !== mine || now.state !== 'masuk') return
  setMode('main'); lastHand = performance.now()
  if (mine.how || prefs.tutor !== 2) { game.stage = 'latih'; teach() } else countIn()
}
function coach(step) {
  $('coach').hidden = !step; body.toggleAttribute('data-coach', !!step); if (!step) return
  const h = $('lesson'); h.textContent = step.title; $('lessontext').textContent = step.text
  $('pips').replaceChildren(...COURSE.map((_, i) => Object.assign(document.createElement('li'), { className: i < game.lesson ? 'on' : i === game.lesson ? 'now' : '' })))
  if (calm()) return
  h.animate([{ transform: 'translateX(-70vw) skewX(38deg)' }, { transform: 'translateX(1.5vw) skewX(-9deg)', offset: .65 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.16,.9,.3,1)' })
  $('lessontext').animate([{ clipPath: 'polygon(1% 50%,1% 50%,1% 52%,0 52%)' }, { clipPath: 'polygon(1% 0,100% 5%,99% 100%,0 94%)' }], { duration: 300, delay: 160, fill: 'backwards', easing: 'cubic-bezier(.16,.9,.3,1)' })
}
function teach() {
  const s = COURSE[game.lesson]; coach(s); game.held = 0; fist.reset(); palm.reset(); palm.armed = s.kind === 'palm'
  const t = s.kind === 'beat' ? performance.now() / 1000 + 2.2 : 0
  game.judge = new Judge(s.kind === 'cut' || s.kind === 'beat' ? [{ d: s.d, x: 0, y: 0, t, wait: s.kind === 'cut' }] : [], { learn: false, rules: RULES.easy, offset: s.kind === 'beat' ? prefs.delay : 0 }); if (game.judge.notes[0]) game.judge.notes[0].id = 900 + (game.tries = (game.tries ?? 0) + 1)
}
function learned() {
  if (game?.stage !== 'latih') return
  game.stage = 'ganti'; sound.ring(880, .4, .12); $('pips').children[game.lesson]?.setAttribute('class', 'on')
  if (!calm()) $('lesson').animate([{ transform: 'none', color: '#d8ff2e' }, { transform: 'scale(1.12) rotate(-2deg)', color: '#d8ff2e', offset: .3 }, { transform: 'scale(1)', color: '#d8ff2e', offset: .6 }, { transform: 'translateX(80vw) skewX(-38deg)', color: '#d8ff2e' }], { duration: 640, easing: 'ease-in', fill: 'forwards' }).finished.then(a => later(20, () => a.cancel()))
  later(640, () => {
    if (game?.stage !== 'ganti') return
    if (++game.lesson < COURSE.length) { game.stage = 'latih'; teach(); return }
    coach(null); prefs.tutor = 2; save(); if (game.how) toMenu(); else countIn()
  })
}
function countIn() {
  game.stage = 'lagu'; game.judge = new Judge(chart(), { offset: prefs.delay, rules: RULES[prefs.level] }); hint(''); sound.play(game.from)
  // Kartu judul lagu memakai mesin yang sama dengan lirik.
  const card = { t: .5, end: 4.3, words: MAP.name.split(' ').map((text, i) => ({ t: .5 + i * .27, text })) }, sung = prefs.lyric ? words_ : []
  lyric.calm = calm(); lyric.load(sung[0]?.t < 4.3 ? sung : [card, ...sung])
}
function pause() {
  if (mode !== 'main' || !game || game.stage === 'muat') return
  if (game.stage === 'lagu') { game.from = Math.max(-1.5, sound.songAt(performance.now()) - 2.6); sound.endPlay() }
  world.clearLane(); hint(''); coach(null); lyric.clear(); world.go('menu', calm() ? 0 : .7); openMenu('jeda')
}
function resume() {
  if (!game) return toMenu()
  world.go('main', calm() ? 0 : .7); stage.go('main', 620); setMode('main'); lastHand = performance.now(); game.judge.last = []; game.judge.stroke = []; sword.reset(); saber.reset()
  if (game.stage === 'lagu') { sound.play(game.from); lyric.now = -1 } else { game.stage = 'latih'; teach() }
}
function toMenu() {
  game = null; sound.endPlay(); $('result').hidden = true; world.clearLane(); coach(null); hint(''); lyric.clear(); world.go('menu', calm() ? 0 : .8); sound.duck(true)
  if (sound.available.length) sound.audio.play().catch(() => {})
  openMenu('utama', { back: true })
}
function finish() {
  const j = game.judge, key = bestKey(), record = j.score > prefs[key]; prefs.delay = Math.round(j.offset * 1000) / 1000; if (record) prefs[key] = j.score; save()
  game.stage = 'selesai'; sound.endPlay(); world.clearLane(); hint(''); lyric.clear(); world.go('hasil', calm() ? 0 : 1)
  const pct = Math.round(j.accuracy * 100), big = j.notes.filter(n => n.big && n.done !== 'lewat').length
  $('facts').innerHTML = ''; for (const [k, v] of [['Accuracy', `${pct}%`], ['Best combo', j.best], ['Cut', `${j.notes.length - j.count.lewat}/${j.notes.length}`], ['Signs split', `${big}/2`]]) $('facts').append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v }))
  $('note').textContent = `${record ? 'New record. ' : `Your record: ${prefs[key].toLocaleString('en')}. `}${j.count.pas} perfect, ${j.count.bagus} great, ${j.count.kena} early or late, ${j.count.arah} wrong way, ${j.count.lewat} missed.`
  $('result').hidden = false; game.shown = 0; game.total = j.score; game.rollAt = performance.now() + (calm() ? -5000 : 500); openMenu('hasil', { delay: .25 }); sound.boom()
}
const hint = text => { const h = $('hint'); if (h.textContent !== text) { h.textContent = text; if (text && !calm()) h.animate([{ opacity: 0, transform: 'translateY(.6em)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.1,.9,.3,1)' }) } }
function tally(score, combo) {
  $('score').textContent = Math.round(score).toLocaleString('en'); const c = $('combo'), x = multiplier(combo), text = combo > 1 ? `${combo} combo${x > 1 ? ` ×${x}` : ''}` : ''
  if (c.textContent !== text) { c.textContent = text; c.dataset.x = x; if (text && !calm()) c.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 170, easing: 'cubic-bezier(.1,.8,.3,1)' }) }
}
function pop(at, text, color) {
  const p = world.place(at), e = Object.assign(document.createElement('div'), { className: 'pop', textContent: text }); e.style.color = color; body.append(e)
  const x = p.x - e.offsetWidth / 2, y = p.y - innerHeight * .13
  e.animate([{ transform: `translate(${x}px,${y + 16}px) scale(.6)`, opacity: 0 }, { transform: `translate(${x}px,${y}px) scale(1.1)`, opacity: 1, offset: .2 }, { transform: `translate(${x}px,${y - 10}px)`, opacity: 1, offset: .65 }, { transform: `translate(${x}px,${y - 34}px)`, opacity: 0 }], { duration: calm() ? 380 : 620 }).finished.finally(() => e.remove())
}
const css = v => `rgb(${v.x * 255 | 0},${v.y * 255 | 0},${v.z * 255 | 0})`
function react(e) {
  const { note, grade, angle } = e
  if (grade === 'lewat') { if (!note.big) sound.no(); if (note.big) hint(''); return }
  const good = grade !== 'arah'; world.chop(note, angle, good); sound.chop(e.combo, good)
  if (note.big) { sound.surge(); world.kick = 1; front = performance.now(); pop(plane(0, .3), `+${e.points}`, css(hueOf(45))); hint(e.calm > .75 ? 'Ice cold.' : ''); later(1600, () => hint('')); return }
  const late = e.err > 0
  pop(plane(note.x, note.y), good ? grade === 'pas' ? 'PERFECT' : grade === 'bagus' ? 'GREAT' : late ? 'LATE' : 'EARLY' : 'WRONG WAY', good ? grade === 'kena' ? '#c9f4ff' : css(hueOf(note.d)) : '#ff3d8b')
}
function swing(points, at, t) {
  if (!game?.judge || mode !== 'main') return
  if (game.stage === 'lagu') { for (const e of game.judge.swing(points, sound.songAt(at))) react(e); return }
  if (game.stage !== 'latih') return
  const s = COURSE[game.lesson], time = at / 1000; if (!game.judge.notes[0]) return
  // Latihan arah: kotaknya menunggu, jadi waktunya selalu tepat dan arah yang salah tidak membelahnya.
  if (s.kind === 'cut') game.judge.notes[0].t = time
  for (const e of game.judge.swing(points, time)) { react(s.kind === 'cut' ? { ...e, grade: 'pas' } : e); learned() }
  void t
}

/* ---------- tangan ---------- */
let costs = [], fresh = false
const longest = { hasil: 0, tangan: 0 }   // jeda terpanjang antar hasil pelacak, dan antar tangan terbaca
// Menahan telapak: jeda saat bermain, kembali dari halaman menu. Papan HOLD juga meminta diam, jadi di situ tidak dihitung.
const palmDoes = () => mode === 'main' ? game?.stage === 'lagu' ? body.hasAttribute('data-sign') ? '' : 'Pause' : game?.stage === 'latih' ? COURSE[game.lesson].kind === 'palm' ? 'Pause' : '' : '' : body.hasAttribute('data-menu') && ready && ['lagu', 'atur'].includes(page) ? 'Back' : ''
function onHand(found, at, t) {
  if (found && prefs.flip) found = found.map(p => ({ ...p, x: 1 - p.x }))
  const aspect = video.videoWidth / video.videoHeight || 4 / 3, dt = Math.min(120, seenAt ? t - seenAt : 0); if (seenAt) longest.hasil = Math.max(longest.hasil, Math.round(t - seenAt)); seenAt = t
  hand = found; fresh = true
  // Pelacak tersendat berarti gerakan terlambat: ringankan gang sampai pelacak lega.
  costs.push(tracker.stats.cost.at(-1)); if (costs.length === 40) { costs.sort((a, b) => a - b); if (costs[20] > 30) world.lighter(); costs = [] }
  if (found && lastHand) longest.tangan = Math.max(longest.tangan, Math.round(t - lastHand))
  if (!found) { if (t - lastHand > 300) letGo(); if (now.state === 'cari') send({ type: 'palm', open: false, dt }); return }
  lastHand = t
  const spot = toScreen(tip(found, aspect), REACH[prefs.reach]), ratio = openness(found, aspect), hit = fist.update(ratio, at), free = aim.free(ratio, at)
  finger.measure([spot.x, spot.y], at, t); whole.measure(found.flatMap(p => [p.x, p.y]), at, t)
  if (now.state === 'cari') return send({ type: 'palm', open: isOpenPalm(found, aspect), dt, known: prefs.flip !== null && prefs.cam === tracker.camera })
  if (now.state === 'arah') {
    // Titik di sini mungkin sudah dibalik oleh setelan kamera lama, jadi arah mentahnya dikembalikan dulu.
    const way = swipe.update(found, aspect, at) * (prefs.flip ? -1 : 1); if (!way) return
    prefs.flip = way > 0; prefs.cam = tracker.camera; save(); return send({ type: 'swipe' })
  }
  if (now.state !== 'masuk') return
  const does = palmDoes(), held = does ? palm.update(found, aspect, at) : (palm.held = 0, false)
  if (held && mode === 'main' && game.stage === 'lagu') { sound.gateCut(); return pause() }
  if (mode === 'main') {
    const b = sword.read(found, aspect, at, GAIN[prefs.reach]); saber.measure(b, at, t); swing(edge(b), at, t)
    if (game?.stage === 'latih') { const k = COURSE[game.lesson].kind; if (k === 'two' && (game.held = ratio > 1.18 && !isOpenPalm(found, aspect) ? game.held + dt : Math.max(0, game.held - dt)) > 900 || k === 'palm' && held || k === 'fist' && hit) learned() }
    return
  }
  if (!body.hasAttribute('data-menu') || !ready) return
  if (held) { ready = false; sound.slash(); stage.leave(focus, { back: true }); return openMenu('utama', { back: true }) }
  // Setelah tombol panah dipakai, tangan yang diam tidak menarik pilihan kembali.
  if (keyed === true) keyed = spot; if (keyed && Math.hypot(spot.x - keyed.x, spot.y - keyed.y) > .06) keyed = null
  if (free && !fist.closed && !keyed && !palm.amount) point(nearest(stage.rects, spot.x * innerWidth, spot.y * innerHeight, focus))
  if (hit) choose()
}

/* ---------- tangan origami ---------- */
// Tangan pemain sendiri, dilipat dari kertas. Di menu ia besar di kiri; saat bermain ia memegang bilah.
const hero = {
  g: $('hero').getContext('2d'), on: 0, x: 0, y: 0, unit: 60, from: null, k: 1, time: 1, spot: '',
  jump(ms) { const r = $('cam').getBoundingClientRect(); Object.assign(this, { x: r.left + r.width / 2, y: r.top + r.height / 2, unit: r.height * .25, on: 1, spot: '' }); this.move('menu', ms) },
  move(spot, ms) { if (this.spot === spot) return; this.spot = spot; this.from = [this.x, this.y, this.unit]; this.k = ms > 0 && !calm() ? 0 : 1; this.time = ms || 1 },
  draw(gap, present) {
    const spot = now.state !== 'masuk' ? '' : mode === 'main' ? 'main' : mode === 'hasil' ? 'hasil' : 'menu'; if (spot) this.move(spot, 520)
    const show = spot && spot !== 'hasil' && whole.live && present ? 1 : 0; this.on += (show - this.on) * (1 - Math.exp(-gap / 60)); const c = $('hero'); c.style.opacity = this.on < .02 ? 0 : this.on; if (this.on < .02 || !whole.live) return
    const t = performance.now(), aspect = video.videoWidth / video.videoHeight || 4 / 3, p = whole.at(t), pose = local(p, aspect), kx = (p[10] + p[18]) / 2, ky = (p[11] + p[19]) / 2; let to
    if (spot === 'main' && saber.live) { const b = saber.at(t), q = world.place(plane(b[0], b[1], HIT_Z + .28)), u = world.unitPx() * .35; to = [q.x, q.y, u] }
    else to = [innerWidth * (.235 + (.5 - kx) * .16), innerHeight * (.5 + (ky - .5) * .3), innerHeight * (page === 'utama' ? .27 : .23)]
    this.k = Math.min(1, this.k + gap / this.time); const k = this.k, e = k >= 1 ? 1 : 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; [this.x, this.y, this.unit] = to.map((v, i) => this.from[i] + (v - this.from[i]) * e)
    this.g.clearRect(0, 0, 760, 760); drawHand(this.g, pose, 380, 380, 145, spot === 'main' ? { blade: '#d8ff2e', arm: 1.1 } : { hot: fist.closed ? 1 : Math.max(0, fist.amount - .3) * .6, drop: [.1, .13, '#0a1a8f'] })
    c.style.transform = `translate(${this.x}px,${this.y}px) scale(${this.unit / 145})`
  }
}
// Peraga tutorial: tangan kertas yang mencontohkan gerakannya berulang-ulang.
function ghost(t) {
  if ($('coach').hidden || !game) return
  const s = COURSE[game.lesson]; if (!s) return
  const g = $('ghost').getContext('2d'), c = t % 1500 / 1500, k = c < .3 ? 0 : c < .52 ? (1 - Math.cos((c - .3) / .22 * Math.PI)) / 2 : 1, back = c > .86 ? (c - .86) / .14 : 0, m = k * (1 - back); let pose = TWO
  if (s.kind === 'two') pose = swingPose(TWO, Math.sin(t / 420) * 16); else if (s.kind === 'fist') pose = blendPose(TWO, FIST, m); else if (s.kind === 'palm') pose = blendPose(TWO, OPEN, m)
  else if (s.d === 270) pose = TWO.map(([x, y], i) => i > 4 && i < 13 && i % 4 !== 1 ? [x, y * (1 - m * 1.75)] : [x, y + m * .1]); else pose = swingPose(TWO, (s.d === 180 ? -1 : 1) * (m * 120 - 60))
  g.clearRect(0, 0, 520, 520); drawHand(g, pose, 260, 270, 118, { blade: '#d8ff2e', drop: [.09, .11, '#03082b'], arm: 1.2 })
}

/* ---------- gambar ---------- */
let last = performance.now(), skip = 0, steady = 7, tight = 0
const frames = [], drawn = []; let lastDraw = last
function frame(t) {
  requestAnimationFrame(frame)
  const ms = Math.min(100, t - last); last = t; frames.push(ms); if (frames.length > 600) frames.shift()
  for (const c of cues.filter(c => c[0] <= t)) { cues.splice(cues.indexOf(c), 1); c[1]() }
  const present = !!hand || t - lastHand < 250 && lastHand > 0, inMenu = body.hasAttribute('data-menu')
  body.toggleAttribute('data-hand', present && now.state !== 'tutup')
  const f = finger.live ? finger.at(t) : null
  if (f) $('cursor').style.transform = `translate(${f[0] * innerWidth}px,${f[1] * innerHeight}px)`
  $('cursor').style.setProperty('--c', 1 - fist.amount * .35); body.toggleAttribute('data-closed', fist.closed)

  // Layar 120-144 Hz menggambar gang setiap dua gambar. Jaraknya selalu sama, jadi tidak tersendat.
  steady += (ms - steady) * .02; const every = steady < 10 ? 2 : 1
  if (++skip < every) return
  skip = 0; const gap = Math.min(100, t - lastDraw); lastDraw = t; drawn.push(gap); if (drawn.length > 600) drawn.shift()
  tight = gap > 27 ? tight + 1 : Math.max(0, tight - .4); if (tight > 40) { tight = 0; world.lighter() }

  if (front !== null) { const k = (t - front) / 1500; world.power(k < 1 ? 14 - 124 * k ** 1.6 : -110); if (k >= 1) front = null }
  if (whole.live && hand) { const p = whole.at(t); world.lean(.5 - (p[10] + p[18]) / 2, .5 - (p[11] + p[19]) / 2) }
  if (now.state === 'cari' || now.state === 'arah') stage.crack(now.hold / HOLD_MS)
  let sign = false
  let hush = 1, charge = 0; if (mode !== 'main') world.mood = 0
  if (mode === 'main' && game?.judge) {
    const time = game.stage === 'lagu' ? sound.songAt(t) : 0, j = game.judge
    if (game.stage === 'lagu') {
      lyric.update(time, world.mood > 0)
      for (const e of j.pass(time - .02)) react(e)
      const big = j.notes.find(n => n.big && !n.done && n.t - time < 3.1 && n.t > time - .3)
      sign = !!big && big.t - time < 3.1 && big.t - time > -.1
      if (big) { charge = Math.min(1, j.stillness(time + .35) * Math.min(1, Math.max(0, (3 - (big.t - time)) / 1.6))); hush = 1 - charge * .88; if (big.t - time < 2.9) hint(big.t - time > .62 ? 'Hold still' : 'Cut!'); sound.duck(big.t - time < .06 || charge < .2) } else sound.duck(true)
      world.mood = MAP.drops.some(d => time > d && time < d + 34) ? 1 : 0
      world.lane(j.notes.slice(j.first, j.first + 16).filter(n => !n.done), time); $('line').style.setProperty('--k', Math.max(0, time / MAP.end))
      if (time > MAP.end) finish()
    } else if (game.stage === 'latih') {
      const s = COURSE[game.lesson], clockNow = t / 1000
      if (s.kind === 'beat') { if (j.pass(clockNow - .02).length) { hint('Almost. Again.'); later(900, () => hint('')); teach() } else world.lane(j.notes, clockNow - prefs.delay * 0) }
      else world.lane(j.notes.filter(n => !n.done).map(n => ({ ...n, t: 0 })), 0)
      if (t - lastHand > 1500) hint('Raise your hand'); else if ($('hint').textContent === 'Raise your hand') hint('')
    }
    game.charge += (charge - game.charge) * .12; game.shown += (j.score - game.shown) * .25; tally(j.score - game.shown < 1 ? j.score : game.shown, j.combo)
    if (saber.live && mode === 'main') { closedAt = fist.closed ? closedAt || t : 0; world.setBlade(saber.at(t), closedAt && t - closedAt > 160 ? 0 : present ? 1 : .15, game.charge, t) }; ghost(t)
    if (mode === 'main' && game.stage === 'lagu' && t - lastHand > 2600) pause()
  }
  if (mode === 'hasil' && game) { const k = Math.max(0, Math.min(1, (t - game.rollAt) / 1300)), v = Math.round(game.total * (1 - (1 - k) ** 3)); $('total').textContent = v.toLocaleString('en'); if (k < 1 && k > 0 && Math.floor(k * 22) !== game.tick) { game.tick = Math.floor(k * 22); sound.tick() } }

  // Sebelum kamera menyala, kertas masih tertutup rapat: gang tidak perlu digambar.
  if (warm && (now.state !== 'tutup' && now.state !== 'minta' || stage.cut[4] > .01)) world.draw(t, gap, { beat: calm() ? 0 : sound.beat() ?? 0, calm: calm(), hush, play: mode === 'main' || mode === 'siap' })
  hero.draw(gap, present)
  { const does = palmDoes(), k = does && present ? palm.amount : 0, e = $('hold'); body.toggleAttribute('data-hold', k > 0); if (k > 0) { if (e.dataset.word !== does) e.dataset.word = e.firstChild.textContent = does; e.style.setProperty('--k', k); e.style.transform = `translate(${Math.max(130, Math.min(innerWidth - 130, hero.x))}px,${Math.max(90, Math.min(innerHeight - 60, hero.y - hero.unit * 1.75))}px)` } }
  body.toggleAttribute('data-sign', sign)
  if (tracker.stream && fresh) { fresh = false; cam.draw(hand, fist.closed ? '#ff3d8b' : '#d8ff2e', prefs.flip === true) }
  if (now.state !== 'tutup' && now.state !== 'minta') {
    const slow = tracker.fps > 0 && tracker.fps < 21, note = !present ? 'Raise your hand' : now.state === 'arah' ? 'Swipe right' : inMenu ? ['lagu', 'atur'].includes(page) ? 'Fist = OK, open hand = back' : 'Close your hand = OK' : mode === 'main' && game?.stage === 'lagu' ? 'Open hand = pause' : slow ? `Dark room: camera at ${Math.round(tracker.fps)} fps` : 'Hand found'
    if ($('camnote').textContent !== note) $('camnote').textContent = note
  }
}
$('step').textContent = steps.tutup; setMode('pintu')
requestAnimationFrame(frame)
if (!still.matches) setInterval(() => { if (now.state !== 'masuk' && !calm() && Math.random() < .5) world.bolt(.55 + Math.random() * .5) }, 3400)
// Grafis dulu, lalu satu gambar di balik kertas biru, baru pelacak: semuanya selesai sebelum pemain menyentuh tombol.
let warm = false
world.warm().then(() => { warm = true; world.draw(performance.now(), 16, { beat: 0, calm: true, hush: 0 }); world.draw(performance.now(), 16, { beat: 0, calm: true, hush: 0 }) })
  .finally(() => tracker.load().catch(() => {}))   // Model disiapkan lebih awal; kegagalannya dilaporkan saat kamera dibuka.
// Angka untuk pengukuran dan pengujian: jalankan tebas() di console.
const sum = a => { const s = [...a].sort((x, y) => x - y), q = p => +(s[Math.floor((s.length - 1) * p)] ?? 0).toFixed(1); return { tengah: q(.5), p95: q(.95), p99: q(.99) } }
window.tebas = () => { const t = performance.now(), f = finger.live ? finger.at(t) : [0, 0]; return { state: now.state, hold: now.hold, mode, page, focus, ready, hand: !!hand, cursor: { x: f[0] * innerWidth, y: f[1] * innerHeight }, blade: saber.live ? [...saber.at(t)] : null, ratio: fist.ratio, closed: fist.closed, flip: prefs.flip, level: prefs.level, camera: tracker.camera, held: palm.held, frame: sum(frames), draw: sum(drawn), calls: world.calls, tris: world.tris, scale: world.scale, rects: stage.rects, lyrics: words_.length, verse: lyric.now, values: current.map(c => c.value),
  song: { at: sound.audio.currentTime, paused: sound.audio.paused, name: sound.available[sound.song]?.name },
  game: game && { how: game.how, kind: COURSE[game.lesson]?.kind, stage: game.stage, lesson: game.lesson, time: game.stage === 'lagu' ? sound.songAt(t) : 0, score: game.judge?.score, combo: game.judge?.combo, count: game.judge?.count, offset: game.judge?.offset, note: game.judge?.notes.find(n => !n.done), errors: game.judge?.errors },
  longest: { ...longest }, tracker: { delegate: tracker.stats.delegate, fps: tracker.fps, frames: tracker.stats.frames, skipped: tracker.stats.skipped, cost: sum(tracker.stats.cost), age: sum(tracker.stats.age) } } }
// Alat uji, hanya di server lokal: lompat ke detik tertentu, dan baca kotak berikutnya.
if (import.meta.env.DEV) Object.assign(window, { dunia: world, lirik: lyric, kata: t => { words_ = parseLrc(t); return words_.length }, lompat(at) { const j = game.judge; j.notes.forEach(n => { if (n.t < at + .4) n.done ??= 'uji' }); sound.play(at) }, berikut: () => { const time = game?.stage === 'lagu' ? sound.songAt(performance.now()) : performance.now() / 1000; return { time, kind: COURSE[game?.lesson]?.kind, home: sword.home, at: sword.at, size: sword.size, stage: game?.stage, notes: game?.judge?.notes.filter(n => !n.done).slice(0, 2) } } })
