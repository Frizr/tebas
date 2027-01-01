"""Mencari kapan tiap kata dinyanyikan. Semua diproses di laptop ini; tidak ada yang dikirim.
Pakai: python tools/lirik_waktu.py <folder model faster-whisper> <nama:bahasa> [nama:bahasa ...]
Masukan lagu/<nama>.txt (lihat ambil_lirik.py) dan lagu/<nama>.mp3. Hasil pendengaran mentah disimpan di <folder model>/<nama>-<bahasa>.json."""
import json, sys, time
from pathlib import Path
from faster_whisper import WhisperModel
ROOT = Path(__file__).resolve().parent.parent; model_dir, *jobs = sys.argv[1:]
# Satu tebakan per potongan, tanpa pengulangan: teksnya sudah diketahui, yang dicari hanya waktunya.
model = WhisperModel(model_dir, device='cpu', compute_type='int8', cpu_threads=4)
for job in jobs:
    name, lang = job.split(':'); began = time.time()
    segs, info = model.transcribe(str(ROOT / f'lagu/{name}.mp3'), language=lang, word_timestamps=True, beam_size=1, temperature=0, max_new_tokens=130, repetition_penalty=1.05, condition_on_previous_text=False, no_speech_threshold=.95, log_prob_threshold=None, compression_ratio_threshold=None)
    words = []
    for s in segs:
        print(name, lang, round(s.end), '/', round(info.duration), 'detik lagu,', round(time.time() - began), 'detik', flush=True); words += [{'t': round(w.start, 3), 'end': round(w.end, 3), 'w': w.word.strip(), 'p': round(w.probability, 2)} for w in (s.words or [])]
    Path(model_dir, f'{name}-{lang}.json').write_text(json.dumps(words, ensure_ascii=False), encoding='utf8'); print(name, lang, len(words), 'kata terdengar,', round(time.time() - began), 'detik', flush=True)
