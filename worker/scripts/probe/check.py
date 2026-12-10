#!/usr/bin/env python3
"""TEMPORARY: transcribe a rendered narration with Whisper and compare it beat by beat with the script, so a
skipped, repeated or garbled line shows up without listening. Usage: check.py <voice dir>"""
import json, re, sys
import soundfile as sf
from faster_whisper import WhisperModel
from rapidfuzz import fuzz

d = sys.argv[1]
tl = json.load(open(f'{d}/timeline.json', encoding='utf-8'))
audio, sr = sf.read(f'{d}/narration.wav', dtype='float32')
wm = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=4)
norm = lambda s: re.sub(r'[^a-z0-9ऀ-ॿ ]', '', s.lower()).split()
scores = []
for b in tl['beats']:
    if not b['say'].strip():
        continue
    seg = audio[int(b['start'] * sr): int((b['start'] + b['dur']) * sr)]
    hi = bool(re.search('[ऀ-ॿ]', b['say']))
    segs, _ = wm.transcribe(seg, language='hi' if hi else 'en', beam_size=5, condition_on_previous_text=False, max_new_tokens=160)
    heard = ' '.join(s.text.strip() for s in segs)
    sc = round(fuzz.ratio(' '.join(norm(b['say'])), ' '.join(norm(heard))))
    scores.append(sc)
    print(f'{sc:3d}  {b["dur"]:5.1f}s  SAID: {b["say"]}\n            HEARD: {heard}')
print(f'MEAN {sum(scores) / max(1, len(scores)):.1f}  total {tl["total"]:.1f}s')
