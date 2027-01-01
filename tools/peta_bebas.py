"""Peta ketukan untuk lagu yang temponya bergeser: ketukan dilacak satu per satu (pemrograman dinamis), bukan dari garis tetap.
Yang disimpan hanya waktu ketukan dan kerasnya, bukan audio. Pakai: python tools/peta_bebas.py watson 156.35"""
import json, sys
import numpy as np
import peta_inti as P
name, drop = sys.argv[1], float(sys.argv[2])
x, o, t = P.onset(name); fps = 1 / (t[1] - t[0])
k = np.hanning(7); e = np.convolve((o - o.mean()) / o.std(), k / k.sum(), 'same')
# Tempo umum dari korelasi diri, 80-160 ketukan per menit.
lags = np.arange(int(fps * 60 / 160), int(fps * 60 / 80)); ac = np.array([(e[:-l] * e[l:]).mean() for l in lags]); period = lags[int(np.argmax(ac * np.exp(-.5 * (np.log2(lags / (fps * .52)) / .6) ** 2)))]
score, back = e.copy(), np.full(len(e), -1); steps = np.arange(-int(period * 1.6), -int(period * .6)); cost = -120 * np.log(-steps / period) ** 2
for i in range(-steps[0], len(e)):
    c = score[i + steps] + cost; j = int(np.argmax(c)); score[i] = e[i] + c[j]; back[i] = i + steps[j]
i = len(e) - int(period * 1.6) + int(np.argmax(score[-int(period * 1.6):])); beats = []
while i >= 0: beats.append(i); i = back[i]
beats = np.array(beats[::-1]); 
def fine(i): # puncak parabola: lebih teliti daripada satu bingkai
    if not 0 < i < len(e) - 1: return t[i]
    a, b, c = e[i - 1:i + 2]; q = a - 2 * b + c; return t[i] + (np.clip(.5 * (a - c) / q, -.5, .5) if q < 0 else 0) / fps
bt = np.array([fine(i) for i in beats]); gap = np.diff(bt)
near = np.array([t[a + np.argmax(o[a:b])] - m for m in bt for a, b in [np.searchsorted(t, [m - .1, m + .1])] if b > a and o[a:b].max() > np.percentile(o, 85)])
bar = np.array([np.sqrt((x[int(max(0, m - 1) * P.SR):int((m + 1) * P.SR)] ** 2).mean()) for m in bt]); bar = bar / np.percentile(bar, 95)
end = min(len(x) / P.SR - 2.5, bt[-1]); d = bt[np.argmin(abs(bt - drop))]
print(f'{name}: {60 / np.median(gap):.1f} BPM, jarak ketukan {np.percentile(gap, 2):.3f}-{np.percentile(gap, 98):.3f} d, {len(bt)} ketukan, panjang {len(x) / P.SR:.1f} d, drop {d:.2f}')
print(f'  selisih ke serangan keras terdekat: tengah {np.median(abs(near)) * 1000:.0f} ms, p90 {np.percentile(abs(near), 90) * 1000:.0f} ms, geser {np.median(near) * 1000:+.0f} ms, dari {len(near)}')
notes, last = [], -9
for m, l in zip(bt, bar):
    if m < 4 or m > end or l < .18: continue
    if abs(m - d) < .01: notes.append(dict(t=round(float(m), 3), x=0, y=0, d=0, big=True)); continue
    if 0 < d - m < 2.4: continue
    notes.append(dict(t=round(float(m), 3), x=0, y=0, d=0))
(P.ROOT / f'hp/peta/{name}.json').write_text(json.dumps(dict(bpm=round(60 / float(np.median(gap)), 2), drops=[round(float(d), 3)], end=round(float(end), 2), notes=notes), separators=(',', ':')))
print(' ', len(notes), 'ketukan dipakai')
