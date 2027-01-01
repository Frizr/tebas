"""Bagian bersama alat peta: membaca lagu lokal dan mencari serangan nada."""
import subprocess
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SR, HOP, N = 22050, 256, 1024

def onset(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(ROOT / f'lagu/{name}.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4')
    f = np.lib.stride_tricks.sliding_window_view(x, N)[::HOP] * np.hanning(N)
    log = np.log1p(20 * np.abs(np.fft.rfft(f, axis=1))).astype('f4')
    flux = np.maximum(0, np.diff(log, axis=0))
    o = flux.sum(1) / flux.sum(1).std() + flux[:, 1:8].sum(1) / flux[:, 1:8].sum(1).std()
    # Bingkai i membandingkan jendela i dan i+1; serangan terjadi di sekitar tengah jendela kedua.
    return x, o, (np.arange(len(o)) * HOP + HOP + N / 2) / SR
