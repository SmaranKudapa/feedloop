#!/usr/bin/env python3
"""TEMPORARY: Whisper scores for the clips probe.py made (see probe.py)."""
import json, os, sys, unicodedata
import numpy as np
import soundfile as sf
from faster_whisper import WhisperModel
from rapidfuzz import fuzz
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from respell import speakable  # noqa: E402
OUT = sys.argv[1]
items = json.load(open(f'{HERE}/items.json', encoding='utf-8'))
nm = json.load(open(f'{HERE}/names.json', encoding='utf-8'))
VERSE = 'महाबीर बिक्रम बजरंगी। कुमति निवार सुमति के संगी॥'
wm = WhisperModel('medium', device='cpu', compute_type='int8', cpu_threads=4)


def load(p):
    a, sr = sf.read(p, dtype='float32')
    if a.ndim > 1:
        a = a.mean(1)
    n = int(len(a) * 16000 / sr)
    return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)


def tr(p, lang):
    segs, _ = wm.transcribe(load(p), language=lang, beam_size=2, condition_on_previous_text=False, without_timestamps=True, max_new_tokens=40)
    return ' '.join(s.text.strip() for s in segs)


norm = lambda s: unicodedata.normalize('NFC', s).replace('।', ' ').replace('॥', ' ').strip()
rows = []
log = open(f'{OUT}/rows.jsonl', 'w', encoding='utf-8')
for i, it in enumerate(items):
    for var, f in (('raw', 'raw'), ('hyphen', 'hyphen'), ('joined', 'joined'), ('kokoro_hi', 'kokoro')):
        p = f'{OUT}/clips/{i:02d}_{f}.wav'
        h, e = tr(p, 'hi'), tr(p, 'en')
        said = it['en'] if var == 'raw' else it['hi'] if var == 'kokoro_hi' else speakable(it['en'], nm['names'], nm['say'], joined=var == 'joined')
        rows.append({'item': it['en'], 'target': it['hi'], 'variant': var, 'said': said, 'hi_text': h, 'en_text': e,
                     'hi': round(fuzz.partial_ratio(norm(it['hi']), norm(h))), 'en': round(fuzz.partial_ratio(it['en'].lower(), e.lower()))})
        print(json.dumps(rows[-1], ensure_ascii=False), flush=True)
        log.write(json.dumps(rows[-1], ensure_ascii=False) + '\n'); log.flush()
verse = {}
for k in ('kokoro', 'clone_cfg0.3', 'clone_cfg0.5'):
    h = tr(f'{OUT}/clips/verse_{k}.wav', 'hi')
    verse[k] = {'text': h, 'score': round(fuzz.ratio(norm(VERSE).replace(' ', ''), norm(h).replace(' ', '')))}
    print('verse', k, verse[k], flush=True)
summary = {v: {m: round(sum(x[m] for x in rows if x['variant'] == v) / len(items), 1) for m in ('hi', 'en')} for v in ('raw', 'hyphen', 'joined', 'kokoro_hi')}
print('SUMMARY', json.dumps(summary))
json.dump({'summary': summary, 'rows': rows, 'verse': verse}, open(f'{OUT}/results.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
