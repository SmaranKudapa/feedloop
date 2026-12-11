#!/usr/bin/env python3
"""TEMPORARY probe 4 scoring. Names: a phoneme recognizer (wav2vec2 espeak) writes what it hears; compared with the
name's Hindi sounds two ways: basic (as probe 3) and strict (dental t/d must come out dental-like (t̪/d̪ or the
English th sounds an Indian ear hears as dental), retroflex as English t/d, aspiration kept). Lines: Whisper (English)
transcript vs the script. Voice: ECAPA speaker similarity of every clip to the reference recording."""
import glob, json, os, re, sys, unicodedata
import numpy as np, soundfile as sf, torch
from transformers import AutoProcessor, AutoModelForCTC
from rapidfuzz import fuzz
from kokoro_onnx import Kokoro
HERE = os.path.dirname(os.path.abspath(__file__)); clips = sys.argv[1]
shard, nsh = int(sys.argv[2]), int(sys.argv[3])
items = json.load(open(f'{HERE}/items.json', encoding='utf-8'))
K = os.path.expanduser('~/.cache/feedloop/kokoro'); kok = Kokoro(f'{K}/kokoro-v1.0.fp16.onnx', f'{K}/voices-v1.0.bin')
PM = 'facebook/wav2vec2-lv-60-espeak-cv-ft'; proc = AutoProcessor.from_pretrained(PM); pm = AutoModelForCTC.from_pretrained(PM).eval(); torch.set_num_threads(os.cpu_count() or 4)
from faster_whisper import WhisperModel
wm = WhisperModel('small', device='cpu', compute_type='int8')
try:
    from speechbrain.inference.speaker import EncoderClassifier
    spk = EncoderClassifier.from_hparams(source='speechbrain/spkrec-ecapa-voxceleb', savedir=os.path.expanduser('~/.cache/ecapa'))
except Exception as e:
    print('no speaker model:', e); spk = None
def load16(p):
    a, sr = sf.read(p, dtype='float32'); a = a.mean(1) if a.ndim > 1 else a
    n = int(len(a) * 16000 / sr); return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)
REF = load16(os.path.join(HERE, '..', '..', 'assets', 'voices', 'storyteller.wav'))
def emb(a):
    with torch.no_grad(): return spk.encode_batch(torch.from_numpy(a).unsqueeze(0)).squeeze().numpy()
ref_e = emb(REF) if spk else None
def sim(a):
    if spk is None: return None
    e = emb(a); return float(np.dot(e, ref_e) / (np.linalg.norm(e) * np.linalg.norm(ref_e)))
def heard(a):
    x = proc(a, sampling_rate=16000, return_tensors='pt').input_values
    with torch.no_grad(): ids = pm(x).logits.argmax(-1)
    return proc.batch_decode(ids)[0]
BASIC = [('ʰ','h'),('ɦ','h'),('ɐ','ə'),('ʌ','ə'),('ɑ','a'),('ɪ','i'),('ʊ','u'),('ʋ','v'),('w','v'),('ɾ','r'),('ɹ','r'),('ʈ','t'),('ɖ','d'),('ɳ','n'),('ʂ','ʃ'),('tʃ','c'),('dʒ','j'),('ɛ','e'),('æ','Æ'),('ɔ','o'),('ɡ','g'),('ŋ','n'),('ɚ','ər'),('ɜ','ə'),('θ','t'),('ð','d')]
def simp(s, strict=False):
    s = unicodedata.normalize('NFD', s)
    if strict:  # dental -> th-class, retroflex -> plain t/d (what an Indian ear hears in English t/d)
        s = s.replace('t̪', 'θ').replace('d̪', 'ð').replace('ʈ', 't').replace('ɖ', 'd')
    s = re.sub(r'[ˈˌˑ‿̪̃͡\s.,]', '', s)
    for a, b in BASIC:
        if strict and a in ('θ', 'ð', 'ʰ', 'ɦ'): continue
        s = s.replace(a, b)
    if strict: s = s.replace('ʰ', 'H').replace('ɦ', 'H')
    return s.replace('ː', '')
res = []
for i, it in enumerate(items):
    if i % nsh != shard: continue
    r = {'id': it['id'], 'text': it['text'], 'takes': []}
    if 'hi' in it:
        ipa = kok.tokenizer.phonemize(it['hi'], 'hi'); r['target'] = simp(ipa); r['target_strict'] = simp(ipa, True); r['ipa'] = ipa
    for p in sorted(glob.glob(f'{clips}/**/{i:02d}_*.wav', recursive=True)):
        a = load16(p); tk = {'sim': sim(a)}
        if 'hi' in it:
            raw = heard(a); h = simp(raw); hs = simp(raw, True)
            m = re.search(r'[oə]v(.*)$', h); name = (m.group(1) if m else h)[:len(r['target']) + 3]
            ms = re.search(r'[oə]v(.*)$', hs); names = (ms.group(1) if ms else hs)[:len(r['target_strict']) + 3]
            tk.update({'raw': raw, 'heard': name, 'basic': fuzz.ratio(r['target'], name), 'strict': fuzz.ratio(r['target_strict'], names)})
        else:
            segs, _ = wm.transcribe(a, language='en', beam_size=5)
            txt = ' '.join(s.text.strip() for s in segs); nrm = lambda s: ' '.join(re.sub(r'[^a-z ]', '', s.lower()).split())
            tk.update({'whisper': txt, 'words': fuzz.ratio(nrm(it['line']), nrm(txt)), 'raw': heard(a)})
        r['takes'].append(tk)
    for key in ('sim', 'basic', 'strict', 'words'):
        v = [t[key] for t in r['takes'] if t.get(key) is not None]
        if v: r[key] = round(sum(v) / len(v), 3 if key == 'sim' else 1)
    res.append(r); print(json.dumps(r, ensure_ascii=False), flush=True)
json.dump(res, open(f'{clips}/../results4-{shard}.json', 'w'), ensure_ascii=False, indent=1)
