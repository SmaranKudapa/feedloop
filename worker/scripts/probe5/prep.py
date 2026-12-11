#!/usr/bin/env python3
"""TEMPORARY probe 5 (voice clone): take the narration out of Smaran's old video (music removed with Demucs), pick the
cleanest 10-18 s as the reference voice, and make a female reference (Kokoro hf_beta) plus Kokoro female lines."""
import glob, json, os, subprocess, sys
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1]; os.makedirs(out, exist_ok=True)
def rs(a, sr, to):
    return np.interp(np.linspace(0, len(a) - 1, int(len(a) * to / sr)), np.arange(len(a)), a).astype(np.float32)
subprocess.run([sys.executable, '-m', 'demucs', '--two-stems=vocals', '-n', 'htdemucs', '-o', f'{out}/sep', f'{HERE}/src.mp3'], check=True)
v, sr = sf.read(glob.glob(f'{out}/sep/htdemucs/*/vocals.wav')[0], dtype='float32'); v = v.mean(1) if v.ndim > 1 else v
v24 = rs(v, sr, 24000); sf.write(f'{out}/vocals.wav', v24, 24000)
from faster_whisper import WhisperModel
wm = WhisperModel('small', device='cpu', compute_type='int8')
segs = [s for s in wm.transcribe(rs(v, sr, 16000), language='en', beam_size=5, word_timestamps=True)[0]]
info = [{'start': round(s.start, 2), 'end': round(s.end, 2), 'text': s.text.strip()} for s in segs]
print(json.dumps(info, indent=1))
best = None
for i in range(len(segs)):
    for j in range(i, len(segs)):
        a, b = segs[i].start, segs[j].end
        if b - a > 18.5: break
        if b - a < 9: continue
        speech = sum(w.end - w.start for s in segs[i:j + 1] for w in (s.words or []))
        score = speech / (b - a) - abs(b - a - 14) * 0.01
        if best is None or score > best[0]: best = (score, a, b, ' '.join(s.text.strip() for s in segs[i:j + 1]))
_, a, b, txt = best
ref = v24[max(0, int((a - 0.12) * 24000)):int((b + 0.2) * 24000)]
ref = ref / (np.abs(ref).max() or 1) * 0.9
sf.write(f'{out}/ref.wav', ref, 24000); open(f'{out}/ref.txt', 'w').write(txt)
json.dump({'segments': info, 'ref': {'start': a, 'end': b, 'text': txt}}, open(f'{out}/prep.json', 'w'), indent=1)
print('reference', round(a, 2), round(b, 2), txt)
# female voice: a Kokoro hf_beta (Apache 2.0) clip as Indic-Mio's female reference, and the two Shabari lines in Kokoro
sys.path.insert(0, os.path.join(HERE, '..'))
from kokoro_onnx import Kokoro
from tts import kokoro_line
K = os.path.expanduser('~/.cache/feedloop/kokoro'); k = Kokoro(f'{K}/kokoro-v1.0.fp16.onnx', f'{K}/voices-v1.0.bin')
names = json.load(open(f'{HERE}/names.json'))['NAMES']
fem, _ = kokoro_line(k, 'वह हर सुबह रास्ता साफ़ करती थी, और मीठे बेर चुनती थी। उसने सारी ज़िंदगी प्रभु श्री राम का इंतज़ार किया।', 'hi', 'hf_beta', 0.95, {})
sf.write(f'{out}/female_ref.wav', fem, 24000)
items = json.load(open(f'{HERE}/items.json', encoding='utf-8'))
for it in items:
    if it.get('speaker') == 'shabari' and it['group'] == 'story':
        a2, _ = kokoro_line(k, it['en'], 'en-us', 'hf_beta', 0.95, names); sf.write(f'{out}/kokoro-{it["id"]}.wav', a2, 24000)
