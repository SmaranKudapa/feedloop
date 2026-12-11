#!/usr/bin/env python3
"""TEMPORARY probe 8: a clean 7-11.5 s narration clip (no chanting) from each of the two videos probe 6 took none from.
Usage: prep8.py <refs dir>  (writes refs/wh.wav|txt, refs/yu.wav|txt)"""
import os, subprocess, sys
import numpy as np, soundfile as sf, librosa, cmudict
HERE = os.path.dirname(os.path.abspath(__file__)); refs = sys.argv[1]; CMU = cmudict.dict()
from faster_whisper import WhisperModel
wm = WhisperModel('medium', device='cpu', compute_type='int8')
for k in ['wh', 'yu']:
    subprocess.run([sys.executable, '-m', 'demucs', '--two-stems=vocals', '-n', 'htdemucs', '-o', '/tmp/sep', f'{HERE}/src/{k}.mp3'], check=True)
    v, sr = sf.read(f'/tmp/sep/htdemucs/{k}/vocals.wav', dtype='float32'); v = v.mean(1) if v.ndim > 1 else v
    v24 = librosa.resample(v, orig_sr=sr, target_sr=24000)
    segs = list(wm.transcribe(librosa.resample(v, orig_sr=sr, target_sr=16000), language='en', beam_size=5, word_timestamps=True, vad_filter=True)[0])
    best = None
    for i in range(len(segs)):
        for j in range(i, len(segs)):
            a, b = segs[i].start, segs[j].end
            if b - a > 11.5: break
            if b - a < 7: continue
            ws = [w for s in segs[i:j + 1] for w in s.words]
            words = [w.word.strip(' .,?!').lower() for w in ws]
            english = sum(w in CMU for w in words) / max(1, len(words))
            if english < 0.85 or min(w.probability for w in ws) < 0.35: continue   # no chanting, no unsure words
            score = sum(w.end - w.start for w in ws) / (b - a) + np.mean([s.avg_logprob for s in segs[i:j + 1]]) * 0.15
            if not best or score > best[0]: best = (score, a, b, ' '.join(s.text.strip() for s in segs[i:j + 1]))
    print(k, [(round(s.start, 1), s.text) for s in segs][:30])
    _, a, b, text = best
    r = v24[max(0, int((a - 0.1) * 24000)):int((b + 0.25) * 24000)]
    sf.write(f'{refs}/{k}.wav', r / (np.abs(r).max() or 1) * 0.9, 24000); open(f'{refs}/{k}.txt', 'w').write(text)
    print(f'REF {k}: {a:.1f}-{b:.1f}s | {text}')
