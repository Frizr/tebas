// Robot: kursor menuju awal ayunan, lalu lurus menembus balok searah tandanya, tepat di ketukannya.
export const robot = (p, skip = 0) => p.evaluate(skip => {
  const go = (x, y) => dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y })), w = dunia(); let n = 0, at = [innerWidth / 2, innerHeight * .6], stroke = null; const seen = new Set()
  const loop = () => {
    requestAnimationFrame(loop); const s = uji(), g = s.game; if (!g || s.scene !== 'main') { stroke = null; return }
    const still = s.waiting.map(([lane, row, dir]) => ({ lane, row, dir })); if (still.length) window.tunda = (window.tunda ?? .5) < -.1 ? .5 : (window.tunda ?? .5) - .016
    const t = still.length ? g.time + window.tunda : g.notes[0]?.t, set = still.length ? still : g.notes.filter(x => x.t === t)
    if (!set.length) return; const left = t - g.time, x = set.reduce((a, v) => a + v.lane, 0) / set.length * .52, y = set[0].big ? 1.05 : 1.06 + set.reduce((a, v) => a + v.row, 0) / set.length * .19, big = set.length > 2 ? 420 : 250
    if (s.lesson === null && left > .09 && !seen.has(t)) { seen.add(t); n++ } if (skip && n % skip === 0) return
    const c = w.project(x, y, -.14), a = set[0].dir * Math.PI / 180, k = Math.max(-1, Math.min(1, -left / .09)), to = [c[0] + Math.cos(a) * big * k, c[1] - Math.sin(a) * big * k]
    at = left > .09 ? [at[0] + (to[0] - at[0]) * .35, at[1] + (to[1] - at[1]) * .35] : to; go(...at)
  }; loop()
}, skip)
