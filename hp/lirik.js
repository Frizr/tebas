// Memasukkan lirik milik pemain: tempel atau jatuhkan berkasnya. Yang sudah punya waktu langsung disimpan;
// yang belum, diberi waktu sambil mendengarkan lagunya: ketuk HP, ayun, atau Space tiap satu baris mulai.
import { parseLrc } from '/src/lyric.js'

const LATE = .14 // orang menekan sedikit sesudah mendengar
export const timed = text => /\[\d+:\d+/.test(text)
export const rowsOf = text => text.split(/\r?\n/).map(l => l.replace(/\[[^\]]*\]/g, '').trim()).filter(Boolean)
export const toLrc = (rows, marks) => rows.map((r, i) => { const t = Math.max(0, marks[i] - LATE), m = Math.floor(t / 60); return `[${String(m).padStart(2, '0')}:${(t - m * 60).toFixed(2).padStart(5, '0')}]${r}` }).join('\n') + '\n'

export class Writer {
  // host: { sound, clock(now), saved(song, words), closed() }
  constructor(root, host) {
    this.root = root; this.host = host; this.mode = null; const $ = q => root.querySelector(q)
    this.el = { title: $('h2'), text: $('textarea'), help: $('#tolong'), go: $('#simpan'), shut: $('#tutup'), write: $('#ketik'), beat: $('#ketuk'), was: $('#tadi'), now: $('#kini'), next: $('#nanti'), left: $('#sisa') }
    this.el.text.oninput = () => this.look(); this.el.go.onclick = () => this.go(); this.el.shut.onclick = () => this.close()
  }
  get open() { return this.mode !== null }
  show(song, text = '') { this.song = song; this.mode = 'tulis'; this.root.hidden = false; this.el.write.hidden = false; this.el.beat.hidden = true; this.el.title.textContent = song.name; this.el.text.value = text; this.look(); this.el.text.focus() }
  look() {
    const t = this.el.text.value, n = rowsOf(t).length, has = timed(t); this.el.go.disabled = !n; this.el.go.textContent = has ? 'Save' : 'Time it by ear'
    this.el.help.textContent = !n ? 'Paste the words here, or drop an .lrc file on this window. They stay in the lagu folder on this laptop.' : has ? `${n} lines with times. Ready to save.` : `${n} lines, no times yet. The song plays once; tap the phone when each line starts.`
  }
  async go() {
    const text = this.el.text.value; if (timed(text)) return this.save(text)
    this.rows = rowsOf(text); this.marks = []; this.mode = 'ketuk'; this.el.write.hidden = true; this.el.beat.hidden = false; this.draw(); this.el.text.blur()
    try { await this.host.sound.ready(this.song.file); if (this.mode === 'ketuk') this.host.sound.play(-1) } catch { this.close() }
  }
  draw() { const i = this.marks.length; this.el.was.textContent = this.rows[i - 1] ?? ''; this.el.now.textContent = this.rows[i] ?? ''; this.el.next.textContent = this.rows[i + 1] ?? ''; this.el.left.textContent = `${i} of ${this.rows.length}` }
  tap() {
    if (this.mode !== 'ketuk') return; const t = this.host.clock(performance.now()); if (t < 0 || t - (this.marks.at(-1) ?? -1) < .25) return
    this.marks.push(t); this.draw(); if (this.marks.length === this.rows.length) this.save(toLrc(this.rows, this.marks))
  }
  undo() { if (this.mode !== 'ketuk') return; if (!this.marks.length) return this.close(); this.marks.pop(); this.draw(); this.host.sound.play(Math.max(-1, (this.marks.at(-1) ?? 0) - 1)) }
  async save(text) {
    const r = await fetch(`/lagu/${this.song.file.replace('.mp3', '.lrc')}`, { method: 'PUT', body: text }).catch(() => null); if (!r?.ok) { this.mode = 'tulis'; this.el.write.hidden = false; this.el.beat.hidden = true; this.el.text.value = text; this.look(); this.el.help.textContent = 'Could not save. Is the game server still running?'; return }
    this.host.saved(this.song, parseLrc(text)); this.close()
  }
  close() { const was = this.mode; this.mode = null; this.root.hidden = true; if (was) this.host.closed(was === 'ketuk') }
}
