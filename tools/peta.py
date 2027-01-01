"""Menyusun peta kotak dari lagu lokal. Yang disimpan hanya waktu ketukan dan posisi kotak, bukan audio.
Pakai: python tools/peta.py   (butuh ffmpeg dan numpy)"""
import json, random, subprocess
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SR, HOP, N = 22050, 256, 1024
# drop: detik kasar; dicocokkan ke ketukan terdekat. every: jarak kotak (dalam ketukan) di bagian sepi/sedang/ramai.
SONGS = {
    'in-love': dict(bpm=110.98, drops=[44.0, 112.0], end=147.5, every=(2, 1, 1), seed=47),
}   # watson belum disertakan: ketukannya bergeser sampai 75 ms di sepertiga akhir, jadi perlu peta tempo sendiri.

def onset(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(ROOT / f'lagu/{name}.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4')
    f = np.lib.stride_tricks.sliding_window_view(x, N)[::HOP] * np.hanning(N)
    log = np.log1p(20 * np.abs(np.fft.rfft(f, axis=1))).astype('f4')
    flux = np.maximum(0, np.diff(log, axis=0))
    o = flux.sum(1) / flux.sum(1).std() + flux[:, 1:8].sum(1) / flux[:, 1:8].sum(1).std()
    # Bingkai i membandingkan jendela i dan i+1; serangan terjadi di sekitar tengah jendela kedua.
    return x, o, (np.arange(len(o)) * HOP + HOP + N / 2) / SR

def grid(o, t, bpm):
    # Haluskan tempo, lalu geser fase ke puncak serangan rata-rata.
    best = max(((abs((( o - o.mean()) * np.exp(-2j * np.pi * t * b / 60)).sum()), b) for b in np.arange(bpm - .3, bpm + .3, .005)))[1]
    beat = 60 / best
    phases = np.linspace(0, beat, 200, endpoint=False)
    k = np.arange(int(t[-1] / beat) - 1)
    start = phases[int(np.argmax([np.interp(p + k * beat, t, o).mean() for p in phases]))]
    # Luruskan sisa geseran: cocokkan garis lewat puncak serangan di enam potongan lagu.
    q = np.linspace(-.05, .05, 101); parts = np.array_split(k[8:], 6)
    off = [q[int(np.argmax([np.interp(start + s * beat + e, t, o).mean() for e in q]))] for s in parts]
    slope, base = np.polyfit([s.mean() for s in parts], off, 1)
    beat += slope; start += base
    return 60 / beat, beat, start

def choreograph(name, cfg):
    x, o, t = onset(name)
    bpm, beat, start = grid(o, t, cfg['bpm'])
    drops = [start + round((d - start) / beat) * beat for d in cfg['drops']]
    first = round((drops[0] - start) / beat)
    rng = random.Random(cfg['seed'])
    count = int((cfg['end'] - start) / beat)
    at = lambda n: start + n * beat
    rms = np.array([np.sqrt((x[int(max(0, at(b * 4 + first % 4)) * SR):int(at(b * 4 + first % 4 + 4) * SR)] ** 2).mean()) for b in range(-1, count // 4 + 1)])
    level = (rms / np.percentile(rms, 95)).clip(0, 1)
    strong = np.percentile(o, 90)
    notes, d, px, py, recent = [], 0, 0, 0, []
    def put(time, d, px, py):
        notes.append(dict(t=round(time, 3), x=px, y=py, d=d))
    def turn(d, px, py, soft):
        # Ayunan balik: arah berikutnya kira-kira berlawanan, dan kotaknya ada di tempat tangan sekarang.
        nd = (d + 180 + rng.choice([0, 0, 45, -45] if not soft else [0, 0, 0, 45, -45])) % 360
        ex, ey = px + np.cos(np.radians(d)) * .9, py + np.sin(np.radians(d)) * .7
        spots = [(a, b) for a in (-.95, 0, .95) for b in (-.42, .42)]
        spots.sort(key=lambda s: abs(s[0] + -np.cos(np.radians(nd)) * .7 - ex) + abs(s[1] - np.sin(np.radians(nd)) * .5 - ey) + rng.random() * .5 + .75 * recent.count(s))
        recent.append(spots[0]); del recent[:-3]
        return nd, *spots[0]
    n = 8
    while n < count:
        time = at(n)
        ahead = min((q - time for q in drops if q - time > -.01), default=99)
        if ahead < .05:
            notes.append(dict(t=round(time, 3), x=0, y=0, d=0, big=True)); d, px, py = 0, .95, 0; n += 2; continue
        if ahead < beat * 4.5: n += 1; continue          # diam menjelang drop
        bar = (n - first) // 4 - (-(first // 4)) + 1
        e = level[min(len(level) - 1, max(0, bar))]
        step = cfg['every'][0 if e < .6 else 1 if e < .8 else 2]
        pos = (n - first) % 4
        if pos % step == 0 and not (e < .8 and pos == 3):
            d, px, py = turn(d, px, py, e < .6); put(time, d, px, py)
            half = np.interp(time + beat / 2, t, o)
            if e >= .8 and beat / 2 >= .25 and half > strong * .8 and pos in (1, 3) and rng.random() < .5 and ahead > beat * 6:
                d, px, py = turn(d, px, py, True); put(time + beat / 2, d, px, py)
        n += 1
    err = [abs(t[i0 + np.argmax(o[i0:i1])] - m['t']) for m in notes if not m.get('big') for i0, i1 in [np.searchsorted(t, [m['t'] - .12, m['t'] + .12])]]
    print(f"{name}: {bpm:.2f} BPM, mulai {start:.3f}, drop {[round(float(q), 2) for q in drops]}, {len(notes)} kotak, selisih serangan tengah {np.median(err) * 1000:.0f} ms")
    # Pergeseran fase di awal, tengah, akhir: harus kecil kalau temponya tetap.
    for a, b in ((8, count // 3), (count // 3, 2 * count // 3), (2 * count // 3, count)):
        s = np.linspace(-.1, .1, 81); m = [np.interp(start + np.arange(a, b) * beat + q, t, o).mean() for q in s]
        print(f'  ketukan {a}-{b}: geser {s[int(np.argmax(m))] * 1000:+.0f} ms')
    (ROOT / f'src/peta/{name}.json').write_text(json.dumps(dict(bpm=round(bpm, 3), start=round(start, 3), drops=[round(q, 3) for q in drops], end=cfg['end'], notes=notes), separators=(',', ':')))

for name, cfg in SONGS.items():
    if (ROOT / f'lagu/{name}.mp3').exists(): choreograph(name, cfg)
