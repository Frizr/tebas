"""Peta lagu: ketukan, hantaman yang benar-benar terdengar, kick dan snare untuk lampu, drop, bagian ramai, dan nada dasar.
Yang disimpan hanya waktu dan angka, bukan audio. Pakai: python tools/peta_lagu.py [nama ...]   (butuh ffmpeg dan numpy)
Periksa ketelitian alatnya dengan nada buatan: python tools/peta_lagu.py --kalibrasi"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SR, HOP, N = 22050, 64, 512
# Selisih tetap antara puncak pendeteksi dan awal bunyi, diukur dengan --kalibrasi.
BIAS = .0054
CFG = json.loads((ROOT / 'tools/lagu.json').read_text(encoding='utf8'))

def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(ROOT / f'lagu/{name}.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4')

def spectrum(x):
    w, out = np.hanning(N).astype('f4'), []
    f = np.lib.stride_tricks.sliding_window_view(x, N)[::HOP]
    for a in range(0, len(f), 8000): out.append(np.abs(np.fft.rfft(f[a:a + 8000] * w, axis=1)).astype('f4'))
    return np.concatenate(out)

def flux(mag, lo, hi, gap=4):
    log = np.log1p(30 * mag[:, lo:hi]); d = np.zeros(len(mag), 'f4'); d[gap:] = np.maximum(0, log[gap:] - log[:-gap]).sum(1); return d

def novelty(mag):
    parts = dict(low=flux(mag, 1, 5), mid=flux(mag, 5, 50), high=flux(mag, 50, 250)); return {k: v / (np.percentile(v, 97) + 1e-6) for k, v in parts.items()}

def times(n): return (np.arange(n) * HOP + N / 2 - 2 * HOP) / SR + BIAS

def peaks(v, least, near=.05):
    r = int(near * SR / HOP); pad = np.pad(v, r, mode='edge'); top = np.lib.stride_tricks.sliding_window_view(pad, 2 * r + 1).max(1)
    i = np.flatnonzero((v >= top) & (v > least)); return i[np.diff(i, prepend=-99) > r // 2]

def track(o, fps, want=None):
    """Lacak ketukan satu per satu; kalau temponya ternyata tetap, pakai garis lurusnya."""
    k = np.hanning(int(fps * .05) | 1); e = np.convolve((o - o.mean()) / o.std(), k / k.sum(), 'same'); step = max(1, int(fps / 86)); e = e[::step]; f = fps / step
    lags = np.arange(int(f * 60 / 185), int(f * 60 / min(84, (want or 99) * .9))); ac = np.array([(e[:-l] * e[l:]).mean() for l in lags]); mid = 60 / (want or 128)
    period = lags[int(np.argmax(ac * np.exp(-.5 * (np.log2(lags / (f * mid)) / (.03 if want else .5)) ** 2)))]
    score, back = e.copy(), np.full(len(e), -1); hop = np.arange(-int(period * 1.5), -int(period * .66)); cost = -120 * np.log(-hop / period) ** 2
    for i in range(-hop[0], len(e)): c = score[i + hop] + cost; j = int(np.argmax(c)); score[i] = e[i] + c[j]; back[i] = i + hop[j]
    i = len(e) - int(period * 1.6) + int(np.argmax(score[-int(period * 1.6):])); b = []
    while i >= 0: b.append(i); i = back[i]
    return np.array(b[::-1]) * step

def straight(bt, t, o, want=None):
    """Garis lurus lewat ketukan: coba semua tempo di dekatnya, ambil yang paling kena hantaman. None kalau lagunya memang bergeser."""
    beat = 60 / want if want else np.median(np.diff(bt)); m = bt[len(bt) // 2]; d, p = beat, 0.
    for wide, step, reach, k in ((.003 if want else .012, 1e-4 if want else 2e-4, beat / 2 if want else .07, 121 if want else 29), (5e-4, 1e-5, .012, 25)):
        best = (-1, d, p)
        for q in np.arange(d * (1 - wide), d * (1 + wide), step * d):
            n = np.arange(-int((m - bt[0]) / q), int((bt[-1] - m) / q)); ph = p + np.linspace(-reach, reach, k); v = np.interp((m + ph[:, None] + n * q).ravel(), t, o).reshape(k, -1).mean(1); j = int(np.argmax(v))
            if v[j] > best[0]: best = (v[j], q, ph[j])
        _, d, p = best
    n = np.arange(-int((m + p) / d), int((t[-1] - m - p) / d) + 1); g = m + p + n * d; g = g[g > .02]
    off = np.array([b - g[np.argmin(abs(g - b))] for b in bt]); return g if want or np.percentile(abs(off), 75) < .03 else None

def tone(x):
    """Nada dasar dan lima nada yang paling cocok, supaya bunyi tebasan senada dengan lagunya."""
    n = 8192; seg = np.lib.stride_tricks.sliding_window_view(x, n)[::n * 2] * np.hanning(n); m = np.abs(np.fft.rfft(seg, axis=1)).mean(0); f = np.fft.rfftfreq(n, 1 / SR); c = np.zeros(12)
    for i in np.flatnonzero((f > 110) & (f < 1800)): c[int(round(69 + 12 * np.log2(f[i] / 440))) % 12] += m[i]
    c = (c - c.mean()) / c.std(); major, minor = [0, 2, 4, 7, 9], [0, 3, 5, 7, 10]
    fit = [(c[[(r + s) % 12 for s in sc]].sum() + c[r] * .9 + c[(r + 7) % 12] * .4, r, sc) for r in range(12) for sc in (major, minor)]; _, r, sc = max(fit, key=lambda q: q[0]); return 60 + r if r < 8 else 48 + r, sc

def analyse(name, cfg):
    x = load(name); mag = spectrum(x); nov = novelty(mag); t = times(len(mag)); fps = SR / HOP; o = nov['low'] + nov['mid'] * .7 + nov['high'] * .8
    bt = t[np.minimum(track(o, fps, cfg.get('bpm')), len(t) - 1)]; grid = straight(bt, t, o, cfg['bpm'] if cfg.get('tetap') else None); steady = grid is not None and not cfg.get('bebas')
    P = {k: peaks(v, .35) for k, v in nov.items()}; allp = peaks(o, .5); pt, ps = t[allp], o[allp]
    beats = grid if steady else bt
    if not steady: # tiap ketukan ditarik ke hantaman terdekat; yang tidak punya mengikuti tetangganya
        snap = np.array([pt[j] if abs(pt[j := int(np.argmin(abs(pt - b) - .004 * np.minimum(ps, 5)))] - b) < .05 else np.nan for b in beats]); i = np.arange(len(beats)); good = ~np.isnan(snap); off = np.interp(i, i[good], (snap - beats)[good]); beats = beats + off
    beat = float(np.median(np.diff(beats))); power = np.sqrt((mag[:, 1:5] ** 2).sum(1)) ; full = np.sqrt((mag ** 2).sum(1))
    each = lambda v: np.array([v[a:max(a + 1, b)].mean() for a, b in zip(np.searchsorted(t, beats), np.searchsorted(t, np.append(beats[1:], beats[-1] + beat)))])
    low, loud = each(power), each(full); low, loud = low / np.percentile(low, 92), loud / np.percentile(loud, 92)
    end = float(min(cfg.get('end', 1e9), len(x) / SR - 1.2, beats[-1]))
    # Ketukan pertama tiap birama: di sanalah bas dan keseluruhan lagu paling sering berubah.
    jump = np.abs(np.diff(np.log(loud + .05), prepend=0)) + np.abs(np.diff(np.log(low + .05), prepend=0)) + np.interp(beats, t, nov['low']) * .25; phase = int(np.argmax([jump[p::4].mean() for p in range(4)]))
    if 'drop' in cfg: drops = [float(beats[np.argmin(abs(beats - d))]) for d in cfg['drop']]; phase = int(np.argmin(abs(beats - drops[0]))) % 4
    else:
        n = 16; gain = np.array([np.mean(low[i:i + n]) + .6 * np.mean(loud[i:i + n]) - 1.2 * np.mean(low[max(0, i - 6):i]) - .6 * np.mean(loud[max(0, i - 6):i]) if 24 <= i < len(beats) - n and i % 4 == phase else -9 for i in range(len(beats))]); drops = []
        for i in np.argsort(-gain):
            if gain[i] < cfg.get('beda', .45) or len(drops) == 3: break
            if beats[i] < end - 15 and all(abs(beats[i] - d) > 28 for d in drops): drops.append(float(beats[i]))
        drops.sort(); print('   calon drop', [(round(float(beats[i]), 1), round(float(gain[i]), 2)) for i in np.argsort(-gain)[:6]])
    # Balok hanya boleh di hantaman yang terdengar, di ketukan atau di tengahnya. Waktunya memakai waktu hantaman itu sendiri.
    notes, slots = [], sorted([(b, 1) for b in beats] + [(a + (b - a) / 2, 0) for a, b in zip(beats, beats[1:])])
    for s, on in slots:
        if not 3.2 < s < end: continue
        big = next((d for d in drops if abs(s - d) < .01), None)
        i = int(np.searchsorted(beats, s + .001)) - 1; near = np.flatnonzero(abs(pt - s) < (.045 if on else .035))
        if big is None and (not len(near) or any(0 < d - s < 4.5 * beat for d in drops)): continue
        j = near[np.argmax(ps[near] - abs(pt[near] - s) * 20)] if len(near) else None
        hit = s if j is None else float(pt[j]); w = 1. if j is None else float(ps[j])
        if steady and not cfg.get('ikut'): hit = s + np.clip(hit - s, -.012, .012) * .6 # produksi elektronik: garisnya lebih teliti daripada satu pengukuran
        if big is None and w < (.9 if on else 1.3): continue
        n = dict(t=round(hit, 3), w=round(min(9, w + (.8 if on else 0) + (1.2 if (i - phase) % 4 == 0 and on else .5 if (i - phase) % 2 == 0 and on else 0)), 2))
        if not on: n['o'] = 1
        if big is not None: n['big'] = True
        if notes and n['t'] - notes[-1]['t'] < .1: continue
        notes.append(n)
    kick = [round(float(q), 3) for q in t[peaks(nov['low'], .62, .09)] if q < end + 2]; snare = [round(float(q), 3) for q in t[peaks(nov['high'] * .7 + nov['mid'] * .5, .8, .12)] if q < end + 2]
    root, steps = (cfg['nada'], cfg['tangga']) if 'nada' in cfg else tone(x)
    d = np.array([np.min(abs(pt - n['t'])) * 1000 for n in notes]); print(f"{name}: {60 / beat:.2f} BPM {'tetap' if steady else 'bergeser'}, {len(beats)} ketukan, birama {phase}, drop {[round(q, 2) for q in drops]}, akhir {end:.1f}/{len(x) / SR:.1f}, nada {root} {steps}")
    print(f"   {len(notes)} tempat balok; jarak ke hantaman: tengah {np.median(d):.1f} ms, p90 {np.percentile(d, 90):.1f}, >20 ms: {(d > 20).sum()}; kick {len(kick)}, snare {len(snare)}; ramai/10 dtk {[round(float(loud[(beats >= a) & (beats < a + 10)].mean()), 2) for a in range(0, int(end), 10)]}")
    out = dict(bpm=round(60 / beat, 3), beats=[round(float(b), 3) for b in beats if b < end + 6], first=phase, drops=[n['t'] for n in notes if n.get('big')], end=round(end, 2), loud=[round(float(v), 2) for v in np.clip(loud, 0, 1.3)], root=root, steps=steps, kick=kick, snare=snare, notes=notes)
    (ROOT / f'hp/peta/{name}.json').write_text(json.dumps(out, separators=(',', ':')))

def take(src, name):
    """Lagu yang diseret pemain: disamakan kerasnya dengan lagu lain, disimpan di lagu/, lalu dipetakan."""
    only = ['-protocol_whitelist', 'file', '-i', src, '-vn', '-map_metadata', '-1']
    log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *only, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf8', errors='replace').stderr
    heard = [float(v) for v in re.findall(r'^\s+I:\s+(-?[\d.]+) LUFS', log, re.M)]; long = re.search(r'Duration: (\d+):(\d+):([\d.]+)', log)
    if not heard or not long: raise SystemExit('BUKAN LAGU')
    sec = int(long[1]) * 3600 + int(long[2]) * 60 + float(long[3])
    if not 30 <= sec <= 900: raise SystemExit('PANJANG')
    out = ROOT / f'lagu/{name}.mp3'; part = out.with_suffix('.baru')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *only, '-af', f'volume={max(-12, min(12, -10.8 - heard[-1])):.2f}dB,alimiter=limit=0.89:level=false', '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', '2', '-f', 'mp3', str(part)], check=True); part.replace(out)
    analyse(name, CFG.get(name, {}))

def calibrate():
    rng = np.random.default_rng(1)
    for kind in ('kick', 'snare', 'kick+klik'):
        for bed in (.003, .05):
            n = SR * 40; x = rng.standard_normal(n).astype('f4') * bed; T = np.arange(1, 39, .5) + rng.random(76) * .01
            for a in T:
                i = int(a * SR); u = np.arange(int(.2 * SR)) / SR; body = np.sin(2 * np.pi * (50 * u + 4 * (1 - np.exp(-u * 35)))) * np.exp(-u * 14); hiss = rng.standard_normal(len(u))
                x[i:i + len(u)] += .7 * {'kick': body, 'snare': hiss * np.exp(-u * 25) * .5, 'kick+klik': body + hiss * np.exp(-u * 300) * .4}[kind]
            nov = novelty(spectrum(x)); o = nov['low'] + nov['mid'] * .7 + nov['high'] * .8; t = times(len(o)); d = [(t[k][np.argmax(o[k])] - a) * 1000 for a in T for k in [(t > a - .06) & (t < a + .06)]]
            print(f'{kind:10} alas {bed}: geser {np.median(d):+.1f} ms, sebar {np.std(d):.1f} ms')

if __name__ == '__main__':
    if '--kalibrasi' in sys.argv: calibrate()
    elif sys.argv[1:2] == ['--masuk']: take(sys.argv[2], sys.argv[3])
    else:
        for name in sys.argv[1:] or CFG:
            if (ROOT / f'lagu/{name}.mp3').exists(): analyse(name, CFG.get(name, {}))
