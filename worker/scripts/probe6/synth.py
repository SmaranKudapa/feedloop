#!/usr/bin/env python3
"""TEMPORARY probe 6: speak the test lines with IndicF5, cloning ref<N>. Modes: latin (plain English), mixed (English with
Sanskrit names in Devanagari), deva (everything in Devanagari, English spelled the way an Indian narrator says it).
Usage: synth.py <mode> <ref N> <model dir> <prep dir> <out dir>"""
import glob, json, os, subprocess, sys, time, unicodedata
import numpy as np, soundfile as sf
mode, n, mdir, prep, out = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5]
HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(out, exist_ok=True)
items = json.load(open(f'{HERE}/items.json', encoding='utf-8'))
ref_wav, ref_txt = f'{prep}/refs/ref{n}.wav', open(f'{prep}/refs/ref{n}.txt').read().strip()
vocab_f = (glob.glob(f'{mdir}/**/vocab*.txt', recursive=True) or [None])[0]
vocab = set(open(vocab_f, encoding='utf-8').read().split('\n')) if vocab_f else None
def fit(t):
    """Nukta letters the vocab lacks: try the decomposed form, else the plain letter."""
    if not vocab: return t
    t = unicodedata.normalize('NFC', t); o = ''
    for ch in t:
        if ch in vocab or ch == ' ': o += ch; continue
        d = unicodedata.normalize('NFD', ch)
        o += d if all(c in vocab for c in d) else (d[0] if d[0] in vocab else ch)
    return o
if vocab:
    allt = ref_txt + ''.join(it[mode] for it in items)
    miss = sorted({c for c in fit(allt) if c not in vocab and c != ' '})
    print(f'vocab {vocab_f}: {len(vocab)} symbols; Latin a-z present: {sum(c in vocab for c in "abcdefghijklmnopqrstuvwxyz")}/26; missing for {mode}: {miss}')
from transformers import AutoModel
t0 = time.time(); model = AutoModel.from_pretrained(mdir, trust_remote_code=True); print(f'model loaded in {time.time() - t0:.0f}s')
parts, gap, log = [], np.zeros(int(0.45 * 24000), np.float32), []
for it in items:
    t0 = time.time()
    a = model(fit(it[mode]), ref_audio_path=ref_wav, ref_text=fit(ref_txt))
    a = np.asarray(a); a = a.astype(np.float32) / 32768.0 if a.dtype == np.int16 else a.astype(np.float32)
    a = a / (np.abs(a).max() or 1) * 0.9
    sf.write(f'{out}/{it["id"]}.wav', a, 24000)
    dur, took = len(a) / 24000, time.time() - t0
    print(f'{it["id"]} {dur:.1f}s audio in {took:.0f}s ({took / max(dur, 0.1):.1f}s per second)'); log.append((it['id'], dur, took))
    parts += [a, gap]
sf.write(f'{out}/all.wav', np.concatenate(parts), 24000)
json.dump({'mode': mode, 'ref': n, 'ref_text': ref_txt, 'timing': log}, open(f'{out}/run.json', 'w'), indent=1)
# what Whisper hears (catches skipped or garbled words; it won't judge Sanskrit sounds)
from faster_whisper import WhisperModel
from rapidfuzz import fuzz
wm = WhisperModel('small', device='cpu', compute_type='int8'); scores = []
for it in items:
    heard = ' '.join(s.text.strip() for s in wm.transcribe(f'{out}/{it["id"]}.wav', language='en', beam_size=5)[0])
    sc = fuzz.ratio(it['latin'].lower(), heard.lower()); scores.append(sc)
    print(f'{sc:3.0f}  SAID: {it["latin"]}\n     HEARD: {heard}')
print(f'MEAN {np.mean(scores):.1f}')
