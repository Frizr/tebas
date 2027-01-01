"""Mengambil teks lirik yang ditempel pemain di obrolan Claude Code, membersihkannya, dan menyimpannya di lagu/<nama>.txt.
Isinya tidak dicetak ke layar. Pakai: python tools/ambil_lirik.py <berkas percakapan .jsonl>"""
import json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent; KEY = {'hong-kong': 'posted in hong kong', 'one-more-time': 'one more time', 'hey-jude': 'hey jude', 'do-i-wanna-know': 'do i wanna know'}
text = ''
for row in open(sys.argv[1], encoding='utf8'):
    try: d = json.loads(row)
    except ValueError: continue
    if d.get('type') != 'user': continue
    c = d.get('message', {}).get('content', ''); c = c if isinstance(c, str) else '\n'.join(p.get('text', '') for p in c if isinstance(p, dict) and p.get('type') == 'text')
    if '<pasted_content' in c and '[Verse 1' in c: text = c
blocks = re.findall(r'<pasted_content[^>]*>(.*?)</pasted_content', text, re.S); print('blok', len(blocks)); done = set()
for b in blocks:
    name = next(k for k, v in KEY.items() if v in b.lower())
    if name in done: continue
    done.add(name); lines, skip, part = [], False, ''
    for raw in b.split('\n'):
        s = re.sub(r'\[([^\]]+)\]\(https?://(?:[^()]|\([^()]*\))*\)', r'\1', raw).strip()
        if re.fullmatch(r'\[[^\]]+\]', s): part, skip = s, False; continue
        if s == 'You might also like': skip = True
        if skip or not s or s.startswith('(repeat'): continue
        s = re.sub(r'(?<=\S)\s*\([^)]*\)\s*$', '', s); s = re.sub(r'(?<=\S)\s*\([^)]*\)(?=[,.]?$)', '', s); s = re.sub(r'[()]', '', s).strip(' ,')
        if s: lines.append((part, s))
    (ROOT / f'lagu/{name}.txt').write_text('\n'.join(s for _, s in lines), encoding='utf8'); print(name, len(lines), 'baris;', sum(len(s.split()) for _, s in lines), 'kata; bagian', [p for i, (p, _) in enumerate(lines) if not i or lines[i - 1][0] != p], '; huruf non-latin', sum(ord(c) > 0x2e80 for _, s in lines for c in s))
