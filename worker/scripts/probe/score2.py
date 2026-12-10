#!/usr/bin/env python3
"""TEMPORARY probe 2 (branch voice-pronounce only). Scores HOW names are pronounced, speaker independent:
a phoneme recognizer (wav2vec2 espeak CTC) writes the sounds it hears as IPA, compared with the name's Hindi IPA
(espeak-ng 'hi', the same symbol set). Methods, all in the Storyteller voice unless noted:
  raw / hyphen / joined: Chatterbox Turbo (clips from probe.py)
  kokoro: built-in hm_omega voice with Hindi phonemes (known-good pronunciation, not his voice)
  vc: the kokoro clip converted into the Storyteller voice by Chatterbox VC
  mtl_en / mtl_hi: Chatterbox Multilingual, names written in Devanagari, language en / hi
"""
import json, os, re, sys, time, unicodedata
import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]
items = json.load(open(f'{HERE}/items.json', encoding='utf-8'))
REF = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'assets/voices/storyteller.wav')
CLIPS = f'{OUT}/clips'
t0 = time.time()
log = open(f'{OUT}/rows2.jsonl', 'w', encoding='utf-8')

from kokoro_onnx import Kokoro  # noqa: E402
KDIR = os.path.expanduser('~/.cache/feedloop/kokoro')
kok = Kokoro(f'{KDIR}/kokoro-v1.0.fp16.onnx', f'{KDIR}/voices-v1.0.bin')
SUB = list(range(0, len(items), 3))
torch_threads = os.cpu_count()
# --- scoring ----------------------------------------------------------------------------------------------------
import torch  # noqa: E402
from transformers import AutoProcessor, AutoModelForCTC  # noqa: E402
from rapidfuzz import fuzz  # noqa: E402
PM = 'facebook/wav2vec2-lv-60-espeak-cv-ft'
proc = AutoProcessor.from_pretrained(PM)
pm = AutoModelForCTC.from_pretrained(PM).eval()
torch.set_num_threads(os.cpu_count() or 4)
print(f'phoneme model loaded {time.time() - t0:.0f}s', flush=True)


def load16(p):
    a, sr = sf.read(p, dtype='float32')
    if a.ndim > 1:
        a = a.mean(1)
    n = int(len(a) * 16000 / sr)
    return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)


def heard(p):
    x = proc(load16(p), sampling_rate=16000, return_tensors='pt').input_values
    with torch.no_grad():
        ids = pm(x).logits.argmax(-1)
    return proc.batch_decode(ids)[0]


def simp(s):
    s = unicodedata.normalize('NFD', s)
    s = re.sub(r'[ˈˌːˑ‿̪̃͡\s.,]', '', s)
    s = s.replace('ʰ', 'h').replace('ɦ', 'h').replace('ɐ', 'ə').replace('ʌ', 'ə').replace('ɑ', 'a').replace('ɪ', 'i').replace('ʊ', 'u')
    s = s.replace('ʋ', 'v').replace('w', 'v').replace('ɾ', 'r').replace('ɹ', 'r').replace('ʈ', 't').replace('ɖ', 'd').replace('ɳ', 'n').replace('ʂ', 'ʃ')
    s = s.replace('tʃ', 'c').replace('dʒ', 'j').replace('ɛ', 'e').replace('æ', 'Æ').replace('ɔ', 'o').replace('ɡ', 'g').replace('ŋ', 'n')
    return s


rows = []
for i, it in enumerate(items):
    target = simp(kok.tokenizer.phonemize(it['hi'], 'hi'))
    for var in ('raw', 'hyphen', 'joined', 'kokoro', 'vc', 'mtl_en', 'mtl_hi'):
        p = f'{CLIPS}/{i:02d}_{var}.wav'
        if not os.path.exists(p):
            continue
        h = heard(p)
        r = {'item': it['en'], 'variant': var, 'target': target, 'heard': simp(h), 'score': round(fuzz.partial_ratio(target, simp(h)))}
        rows.append(r)
        log.write(json.dumps(r, ensure_ascii=False) + '\n'); log.flush()
        print(var, it['en'], r['score'], r['heard'], '| target', target, flush=True)
for p in ('sent_kokoro', 'sent_vc'):
    print(p, heard(f'{CLIPS}/{p}.wav'), flush=True)
summ = {}
for var in ('raw', 'hyphen', 'joined', 'kokoro', 'vc', 'mtl_en', 'mtl_hi'):
    r = [x['score'] for x in rows if x['variant'] == var]
    rs = [x['score'] for x in rows if x['variant'] == var and items.index(next(t for t in items if t['en'] == x['item'])) in SUB]
    if r:
        summ[var] = {'all': round(sum(r) / len(r), 1), 'subset': round(sum(rs) / max(1, len(rs)), 1), 'n': len(r)}
print('SUMMARY', json.dumps(summ), flush=True)
json.dump({'summary': summ, 'rows': rows}, open(f'{OUT}/results2.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'done {time.time() - t0:.0f}s')
