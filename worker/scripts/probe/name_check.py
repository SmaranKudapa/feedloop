#!/usr/bin/env python3
"""TEMPORARY: how each NAME in a rendered narration actually sounds (phonetics, not "is it understandable").
Whisper finds where each name is (word timestamps, aligned to the script), then a phoneme recognizer (wav2vec2 espeak)
writes the sounds of just that stretch as IPA, compared strictly with the name's Hindi sounds (espeak-ng hi; a final a
when the English name ends in one). Whisper alone "corrects" a butchered name into the right word; this doesn't.
Usage: name_check.py <voice dir> <names.json>"""
import difflib, json, re, sys, unicodedata
import numpy as np, soundfile as sf, torch
from faster_whisper import WhisperModel
from phonemizer import phonemize
from rapidfuzz import fuzz
from transformers import AutoProcessor, AutoModelForCTC
d, nf = sys.argv[1], sys.argv[2]
NAMES = {k.lower(): v for k, v in json.load(open(nf, encoding='utf-8'))['names'].items()}
tl = json.load(open(f'{d}/timeline.json', encoding='utf-8'))
audio, sr = sf.read(f'{d}/narration.wav', dtype='float32')
if audio.ndim > 1: audio = audio.mean(1)
a16 = np.interp(np.linspace(0, len(audio) - 1, int(len(audio) * 16000 / sr)), np.arange(len(audio)), audio).astype(np.float32)
wm = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=4)
PM = 'facebook/wav2vec2-lv-60-espeak-cv-ft'; proc = AutoProcessor.from_pretrained(PM); pm = AutoModelForCTC.from_pretrained(PM).eval()
def simp(s):
    s = unicodedata.normalize('NFD', s); s = re.sub(r'[ˈˌːˑ‿̪̃͡\s.,]', '', s)
    for x, y in [('ʰ', 'h'), ('ɦ', 'h'), ('ɐ', 'ə'), ('ʌ', 'ə'), ('ɑ', 'a'), ('ɪ', 'i'), ('ʊ', 'u'), ('ʋ', 'v'), ('w', 'v'), ('ɾ', 'r'), ('ɹ', 'r'),
                 ('ʈ', 't'), ('ɖ', 'd'), ('ɳ', 'n'), ('ʂ', 'ʃ'), ('tʃ', 'c'), ('dʒ', 'j'), ('ɛ', 'e'), ('ɔ', 'o'), ('ɡ', 'g'), ('ŋ', 'n'), ('eɪ', 'e'), ('oʊ', 'o')]:
        s = s.replace(x, y)
    return s
def phones(x):
    with torch.no_grad():
        return simp(proc.batch_decode(pm(proc(x, sampling_rate=16000, return_tensors='pt').input_values).logits.argmax(-1))[0])
TARGET = {}
def target(key):
    if key not in TARGET:
        t = simp(phonemize(NAMES[key], language='hi', backend='espeak', strip=True))
        TARGET[key] = t + ('ə' if key.endswith('a') and not t.endswith(('a', 'ə')) else '')
    return TARGET[key]
norm = lambda w: re.sub(r"[^a-z]", '', w.lower().replace("'s", '').replace('’s', ''))
per = {}
for b in tl['beats']:
    if not b['say'].strip() or re.search('[ऀ-ॿ]', b['say']): continue
    script = [norm(w) for w in b['say'].split()]
    if not any(w in NAMES for w in script): continue
    s0 = int(b['start'] * 16000); seg = a16[s0:int((b['start'] + b['dur']) * 16000)]
    ws = [w for s in wm.transcribe(seg, language='en', beam_size=5, word_timestamps=True, condition_on_previous_text=False)[0] for w in s.words]
    heard = [norm(w.word) for w in ws]
    m = {}
    for blk in difflib.SequenceMatcher(None, script, heard).get_opcodes():
        tag, i1, i2, j1, j2 = blk
        for k in range(i2 - i1):
            m[i1 + k] = min(j1 + (k if tag == 'equal' else round(k * (j2 - j1) / max(1, i2 - i1))), len(ws) - 1)
    for i, w in enumerate(script):
        if w not in NAMES or i not in m or not ws: continue
        x = ws[m[i]]; a, e = max(0, x.start - 0.08), x.end + 0.08
        p = phones(seg[int(a * 16000):int(e * 16000)])
        sc = fuzz.ratio(target(w), p)
        per.setdefault(w, []).append((sc, p))
print(f'{"name":15s} {"should sound":14s} score  heard each time')
low = []
for w, xs in sorted(per.items(), key=lambda kv: np.mean([s for s, _ in kv[1]])):
    mean = np.mean([s for s, _ in xs])
    if mean < 60: low.append(w)
    print(f'{w:15s} {target(w):14s} {mean:5.0f}  ' + ' | '.join(f'{p}({s})' for s, p in xs))
allsc = [s for xs in per.values() for s, _ in xs]
print(f'NAMES mean {np.mean(allsc) if allsc else 0:.0f}  sounding off (<60): {", ".join(low) or "none"}')
