#!/usr/bin/env python3
"""TEMPORARY: one listening file per voice approach (same lines and names, same order, half a second apart)."""
import glob, json, os, sys
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); clips, out = sys.argv[1], sys.argv[2]
items = json.load(open(f'{HERE}/items.json', encoding='utf-8')); idx = {it['id']: i for i, it in enumerate(items)}
order = ['line0', 'line1', 'line2', 'Mahadev', 'Sita', 'Dasharatha', 'Bhagirath', 'Lakshman', 'Ganga', 'Dharma', 'Draupadi', 'Hanuman', 'Devas']
os.makedirs(out, exist_ok=True)
for tag, suffix in [('A-current-voice', 'turbo'), ('B-hindi-mode', 'mtl-hi-mixed'), ('C-english-mode-devanagari', 'mtl-en-dev')]:
    parts = []
    for o in order:
        i = idx[f'{o}-{suffix}']
        p = sorted(glob.glob(f'{clips}/**/{i:02d}_0.wav', recursive=True))[0]
        a, sr = sf.read(p, dtype='float32'); a = a.mean(1) if a.ndim > 1 else a
        a = np.interp(np.linspace(0, len(a) - 1, int(len(a) * 24000 / sr)), np.arange(len(a)), a).astype(np.float32)
        parts += [a / (np.abs(a).max() or 1) * 0.85, np.zeros(int(24000 * 0.9), np.float32)]
    sf.write(f'{out}/{tag}.wav', np.concatenate(parts), 24000)
    os.system(f'ffmpeg -loglevel error -y -i {out}/{tag}.wav -codec:a libmp3lame -b:a 96k {out}/{tag}.mp3 && rm {out}/{tag}.wav')
print(os.listdir(out))
