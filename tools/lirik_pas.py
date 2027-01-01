"""Mencocokkan teks lirik dengan kata yang terdengar, lalu menulis lagu/<nama>.lrc berwaktu per kata.
Pakai: python tools/lirik_pas.py <folder model> <nama> [uji]   (uji: hanya laporan, tidak menulis)
Laporan hanya berisi angka, bukan liriknya."""
import json, re, subprocess, sys
from bisect import bisect
from difflib import SequenceMatcher
from pathlib import Path
from statistics import median
ROOT = Path(__file__).resolve().parent.parent; heard_dir, name = Path(sys.argv[1]), sys.argv[2]
CJK = re.compile(r'[\u3400-\u9fff]')
def flat(s): return re.sub(r"[^a-z0-9\u3400-\u9fff]", '', s.lower().replace('’', "'"))
def near(a, b): return 1.0 if a == b else SequenceMatcher(None, a, b).ratio()
# Pengenalnya sering memulai kata sejak hening sebelumnya. Kata yang kepanjangan dimulai di dekat akhirnya.
def load(lang):
    f = heard_dir / f'{name}-{lang}.json'; out = json.loads(f.read_text(encoding='utf8')) if f.exists() else []
    for w in out:
        if w['end'] - w['t'] > .8: w['t'] = w['end'] - .5
    return out
# Kata Cina dipisah per huruf untuk dicocokkan, tapi ditampilkan per kata (pemenggalan dari Node).
def phrases(line):
    js = "const s=new Intl.Segmenter('zh',{granularity:'word'});process.stdout.write(JSON.stringify(process.argv[1].split(/\\s+/).flatMap(p=>[...s.segment(p)].filter(x=>x.isWordLike).map(x=>x.segment))))"
    return json.loads(subprocess.run(['node', '-e', js, line], capture_output=True, encoding='utf8').stdout)
lines = [l for l in (ROOT / f'lagu/{name}.txt').read_text(encoding='utf8').split('\n') if l.strip()]
# Baris terakhir yang diulang sampai lagunya habis (tools/lagu.json: "ulang": [detik mulai, ketukan per putaran, [ketukan tiap kata]]). Waktunya dari ketukan, bukan dari pendengaran.
again = json.loads((ROOT / 'tools/lagu.json').read_text(encoding='utf8')).get(name, {}).get('ulang'); tail = lines.pop() if again else None
units = []  # [baris, kata ke-, teks untuk dicocokkan, cina?]
shown = [phrases(l) if CJK.search(l) else l.split() for l in lines]
for i, ws in enumerate(shown):
    for k, w in enumerate(ws):
        if CJK.search(w): units += [[i, k, c, True] for c in w]
        elif flat(w): units.append([i, k, flat(w), False])
time = [None] * len(units); ends = [None] * len(units)
# Pencocokan urutan: kata yang mirip dipasangkan, sisanya dilewati, urutannya tidak pernah tertukar.
def pair(want, heard):
    n, m = len(want), len(heard); S = [[0.0] * (m + 1) for _ in range(n + 1)]; B = [[0] * (m + 1) for _ in range(n + 1)]; GAP = -.28
    for i in range(1, n + 1): S[i][0] = i * GAP; B[i][0] = 1
    for j in range(1, m + 1): S[0][j] = j * GAP * .5; B[0][j] = 2
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            r = near(want[i - 1], heard[j - 1]['f']); a = S[i - 1][j - 1] + (r * 1.6 - .6 if r > .55 else -.9); b = S[i - 1][j] + GAP; c = S[i][j - 1] + GAP * .5
            S[i][j], B[i][j] = max((a, 0), (b, 1), (c, 2), key=lambda x: x[0])
    i, j, out = n, m, []
    while i and j:
        if B[i][j] == 0: out.append((i - 1, j - 1)) if near(want[i - 1], heard[j - 1]['f']) > .55 else None; i -= 1; j -= 1
        elif B[i][j] == 1: i -= 1
        else: j -= 1
    return out[::-1]
for cn, lang in ((False, 'en'), (True, 'yue')):
    idx = [u for u, x in enumerate(units) if x[3] == cn]
    if not idx: continue
    heard = []
    for w in load(lang):
        f = flat(w['w'])
        if not f or bool(CJK.search(f)) != cn: continue
        if cn: heard += [{'f': c, 't': w['t'] + (w['end'] - w['t']) * q / len(f), 'end': w['t'] + (w['end'] - w['t']) * (q + 1) / len(f)} for q, c in enumerate(f)]
        else: heard.append({'f': f, 't': w['t'], 'end': w['end']})
    for a, b in pair([units[u][2] for u in idx], heard): time[idx[a]] = heard[b]['t']; ends[idx[a]] = heard[b]['end']
    print(name, lang, 'dicari', len(idx), 'terdengar', len(heard), 'cocok', sum(time[u] is not None for u in idx))
per = {}
for u, x in enumerate(units): per.setdefault(x[0], []).append(u)
# Waktu yang sudah dipastikan lewat cara lain ({"baris": [detik tiap huruf atau kata]}) mengalahkan pendengaran. Kata tetangga yang melanggar urutannya dibuang.
sure = heard_dir / f'{name}-pasti.json'
for i, ts in (json.loads(sure.read_text(encoding='utf8')) if sure.exists() else {}).items():
    us = per[int(i)]; assert len(us) == len(ts), (i, len(us), len(ts))
    for u, t in zip(us, ts): time[u] = t
    for u in range(len(units)):
        if time[u] is not None and (u < us[0] and time[u] >= ts[0] or u > us[-1] and time[u] <= ts[-1]): time[u] = None
size = [len(x[2]) + 1.5 for x in units]
# Kata yang cocok tapi jauh dari teman sebarisnya berarti salah orang: kelompok terbesar yang rapat yang dipakai.
for us in per.values():
    groups = []
    for u in (u for u in us if time[u] is not None):
        if groups and time[u] - time[groups[-1][-1]] < 2.2 + .5 * (u - groups[-1][-1]): groups[-1].append(u)
        else: groups.append([u])
    best = max(groups, key=len, default=[])
    for g in groups:
        if len(g) < len(best):
            for u in g: time[u] = ends[u] = None
# Baris kembar (reff) yang tidak terdengar meniru jarak dari kembarannya terhadap baris tetangganya.
key = {i: ' '.join(units[u][2] for u in us) for i, us in per.items()}; guessed = []
full = lambda i: time[per[i][0]] is not None
for i in per:
    if any(time[u] is not None for u in per[i]): continue
    for j in per:
        for side in (-1, 1):
            a, b = i + side, j + side
            if j != i and key[j] == key[i] and full(j) and a in per and b in per and key[a] == key[b] and full(a) and full(b) and time[per[i][0]] is None:
                shift = time[per[a][0]] - time[per[b][0]]; guessed.append(i)
                for u, v in zip(per[i], per[j]): time[u] = time[v] + shift if time[v] is not None else None
lost = [i for i, us in per.items() if all(time[u] is None for u in us)]
# Sisanya diisi di antara kata yang diketahui, sebanding dengan panjang katanya. Di awal atau akhir baris dengan laju bernyanyi biasa.
known = [u for u in range(len(units)) if time[u] is not None]; rate = .075
for a, b in zip([None] + known, known + [None]):
    gap = range((a + 1) if a is not None else 0, b if b is not None else len(units))
    for i in dict.fromkeys(units[u][0] for u in gap):
        us = [u for u in gap if units[u][0] == i]; tied_a = a is not None and units[a][0] == i; tied_b = b is not None and units[b][0] == i
        if tied_a and tied_b:
            span = time[b] - time[a]; total = size[a] + sum(size[u] for u in us); at = time[a] + span * size[a] / total
            for u in us: time[u] = at; at += span * size[u] / total
        elif tied_b:
            at = time[b]
            for u in reversed(us): at -= min(.45, size[u] * rate); time[u] = at
        elif tied_a:
            at = time[a] + min(.45, size[a] * rate)
            for u in us: time[u] = at; at += min(.45, size[u] * rate)
# Baris yang hilang seluruhnya: dibagi rata di celah antara baris sebelum dan sesudahnya.
k = 0
while k < len(lost):
    run = [lost[k]]
    while k + 1 < len(lost) and lost[k + 1] == run[-1] + 1: k += 1; run.append(lost[k])
    k += 1; before, after = run[0] - 1, run[-1] + 1; a = (time[per[before][-1]] + .5) if before in per else 0; b = time[per[after][0]] if after in per else a + 3 * len(run)
    every = [u for i in run for u in per[i]]; step = min((b - a) / (sum(size[u] for u in every) + 1), .075); at = a
    for u in every: time[u] = at; at += size[u] * step
for u in range(1, len(units)): time[u] = max(time[u], time[u - 1] + .02)
# Baris kembar selalu berjarak genap ketukan di lagunya. Waktunya disamakan lewat nilai tengah semua kembarannya, dihitung dalam ketukan.
beats = json.loads((ROOT / f'hp/peta/{name}.json').read_text(encoding='utf8'))['beats']
def count(t): k = min(max(bisect(beats, t) - 1, 0), len(beats) - 2); return k + (t - beats[k]) / (beats[k + 1] - beats[k])
def second(c): k = min(max(int(c), 0), len(beats) - 2); return beats[k] + (c - k) * (beats[k + 1] - beats[k])
same = {}
for i in per: same.setdefault(key[i], []).append(i)
moved = []
for group in same.values():
    if len(group) < 2: continue
    C = {i: [count(time[u]) for u in per[i]] for i in group}; off = {}
    for i in group: d = median(b - a for a, b in zip(C[group[0]], C[i])); off[i] = round(d) if abs(d - round(d)) < .36 else None
    good = [i for i in group if off[i] is not None]
    for w in range(len(per[group[0]])):
        mid = median(C[i][w] - off[i] for i in good)
        for i in good: new = second(mid + off[i]); moved.append(abs(new - time[per[i][w]])); time[per[i][w]] = new
if moved: print('kata kembar', len(moved), 'digeser rata-rata', round(sum(moved) / len(moved), 3), 'terjauh', round(max(moved), 2))
for u in range(1, len(units)): time[u] = max(time[u], time[u - 1] + .02)
first = {i: time[us[0]] for i, us in per.items()}
print('hilang', lost, 'ditiru dari kembarannya', guessed)
print('mulai', [(i, round(t, 2), len(per[i])) for i, t in first.items()])
twins = [(i, j, round(first[j] - first[i], 2)) for i in per for j in per if j > i and key[i] == key[j]]
print('baris kembar [baris, baris, jarak]', twins)
stamp = lambda t: f'{int(t // 60):02d}:{t % 60:05.2f}'
if len(sys.argv) < 4:
    # Baris panjang dipecah di jeda napas atau tanda baca, supaya hurufnya tetap besar di panggung.
    def parts(row):
        wide = sum(len(w) * (2 if CJK.search(w) else 1) + 1 for _, w in row)
        if wide <= 25 or len(row) < 4: return [row]
        run, best = 0, None
        for k in range(1, len(row)):
            run += len(row[k - 1][1]) * (2 if CJK.search(row[k - 1][1]) else 1) + 1
            if not .28 < run / wide < .74: continue
            rank = row[k][0] - row[k - 1][0] - len(row[k - 1][1]) * .06 + (.5 if row[k - 1][1][-1] in ',?.;!' else 0) - abs(run / wide - .5) * .8
            if best is None or rank > best[0]: best = (rank, k)
        return [row] if best is None else parts(row[:best[1]]) + parts(row[best[1]:])
    out = []
    for i, ws in enumerate(shown):
        if i not in per: continue
        at, row = {}, []
        for u in per[i]: at.setdefault(units[u][1], time[u])
        for k, w in enumerate(ws):
            if k in at: row.append((at[k], w))
            elif row: row[-1] = (row[-1][0], f'{row[-1][1]} {w}')
        out += [f'[{stamp(r[0][0])}]' + ' '.join(f'<{stamp(t)}>{w}' for t, w in r) for r in parts(row)]
    if again:
        end = json.loads((ROOT / f'hp/peta/{name}.json').read_text(encoding='utf8'))['end']; words = tail.split(); c = round(count(again[0])); spots = again[2]
        while c + again[1] <= len(beats) and second(c) < end - 6:
            row = [(second(c + spots[min(k, len(spots) - 1)]), w) for k, w in enumerate(words)]; out += [f'[{stamp(r[0][0])}]' + ' '.join(f'<{stamp(t)}>{w}' for t, w in r) for r in parts(row)]; c += again[1]
    f = ROOT / f'lagu/{name}.lrc'
    if f.exists(): f.replace(f.with_suffix('.lrc.lama'))
    f.write_text('\n'.join(out) + '\n', encoding='utf8'); print('ditulis', f.name, len(out), 'baris')
