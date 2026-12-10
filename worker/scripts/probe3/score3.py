#!/usr/bin/env python3
"""TEMPORARY probe 3 scoring: a phoneme recognizer (wav2vec2 espeak) writes what it hears as IPA; compared with each
name's Hindi IPA. Reports per candidate: similarity, and how often the FIRST vowel came out as "oo" (u) or as the
"a" in "cat" (ae) when the name should start with the short a of "but"."""
import glob, json, os, re, sys, unicodedata
import numpy as np, soundfile as sf, torch
from transformers import AutoProcessor, AutoModelForCTC
from rapidfuzz import fuzz
from kokoro_onnx import Kokoro
HERE = os.path.dirname(os.path.abspath(__file__)); clips = sys.argv[1]
shard, nsh = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (0, 1)
items = json.load(open(f'{HERE}/cands.json'))
K = os.path.expanduser('~/.cache/feedloop/kokoro'); kok = Kokoro(f'{K}/kokoro-v1.0.fp16.onnx', f'{K}/voices-v1.0.bin')
PM = 'facebook/wav2vec2-lv-60-espeak-cv-ft'; proc = AutoProcessor.from_pretrained(PM); pm = AutoModelForCTC.from_pretrained(PM).eval(); torch.set_num_threads(os.cpu_count() or 4)
def load16(p):
    a, sr = sf.read(p, dtype='float32'); a = a.mean(1) if a.ndim > 1 else a
    n = int(len(a) * 16000 / sr); return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)
def heard(p):
    x = proc(load16(p), sampling_rate=16000, return_tensors='pt').input_values
    with torch.no_grad(): ids = pm(x).logits.argmax(-1)
    return proc.batch_decode(ids)[0]
def simp(s):
    s = unicodedata.normalize('NFD', s); s = re.sub(r'[ˈˌˑ‿̪̃͡\s.,]', '', s)
    for a, b in [('ʰ','h'),('ɦ','h'),('ɐ','ə'),('ʌ','ə'),('ɑ','a'),('ɪ','i'),('ʊ','u'),('ʋ','v'),('w','v'),('ɾ','r'),('ɹ','r'),('ʈ','t'),('ɖ','d'),('ɳ','n'),('ʂ','ʃ'),('tʃ','c'),('dʒ','j'),('ɛ','e'),('æ','Æ'),('ɔ','o'),('ɡ','g'),('ŋ','n'),('ɚ','ər'),('ɜ','ə')]: s = s.replace(a, b)
    return s
VOW = 'aəeiouÆ'
def first_vowel(s):
    m = re.search(f'[{VOW}]', s); return m.group(0) if m else ''
res = []
for i, it in enumerate(items):
    if i % nsh != shard: continue
    target = simp(kok.tokenizer.phonemize(it['hi'], 'hi')).replace('ː', '')
    tv = first_vowel(target)
    for j, c in enumerate(it['c']):
        sc, fv, hs = [], [], []
        for p in sorted(glob.glob(f'{clips}/**/{i:02d}_{j}_*.wav', recursive=True)):
            h = simp(heard(p)); m = re.search(r'[oə]v(.*)$', h); name = (m.group(1) if m else h).replace('ː', '')
            name = name[:len(target) + 3]; hs.append(name); sc.append(fuzz.ratio(target, name)); fv.append(first_vowel(name))
        if not sc: continue
        r = {'name': it['name'], 'cand': c, 'target': target, 'heard': hs, 'score': round(sum(sc) / len(sc), 1),
             'oo': sum(v == 'u' for v in fv) / len(fv) if tv in 'əa' else 0, 'ae': sum(v == 'Æ' for v in fv) / len(fv)}
        res.append(r); print(json.dumps(r, ensure_ascii=False), flush=True)
json.dump(res, open(f'{clips}/../results3-{shard}.json', 'w'), ensure_ascii=False, indent=1)
