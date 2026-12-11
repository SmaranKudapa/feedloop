#!/usr/bin/env python3
"""TEMPORARY probe 6: speak the test lines with IndicF5, cloning ref<N>. Modes: latin (plain English), mixed (English with
Sanskrit names in Devanagari), deva (everything in Devanagari, English spelled the way an Indian narrator says it).
Usage: synth.py <mode> <ref N> <model dir> <prep dir> <out dir>"""
import glob, json, os, subprocess, sys, time, unicodedata
import numpy as np, soundfile as sf
mode, n, mdir, prep, out = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5]
ONLY = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
NFE = int(os.environ.get('NFE', '32'))
HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(out, exist_ok=True)
items = [it for it in json.load(open(f'{HERE}/items.json', encoding='utf-8')) if not ONLY or it['id'] in ONLY]
ref_wav, ref_txt = f'{prep}/ref{n}.wav', json.load(open(f'{HERE}/refs.json', encoding='utf-8'))[n][mode]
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
import torch
from collections import Counter
from safetensors.torch import load_file, save_file
t0 = time.time(); torch.set_num_threads(os.cpu_count() or 2)
if os.path.exists(f'{mdir}/model.py'):   # printed only, to see how the copy builds the model (never run)
    print(''.join(l for l in open(f'{mdir}/model.py').readlines() if any(k in l for k in ('DiT', 'load_', 'vocos', 'Vocos', 'cfg', 'dict(', 'mel', 'vocab'))))
sd = load_file(glob.glob(f'{mdir}/*.safetensors')[0]); print('weight groups:', Counter(k.split('.')[0] for k in sd))
from f5_tts.model import DiT
from f5_tts.infer.utils_infer import load_model, load_vocoder, infer_process, preprocess_ref_audio_text
import inspect
print('load_model', inspect.signature(load_model))
cfg = dict(dim=1024, depth=22, heads=16, ff_mult=2, text_dim=512, conv_layers=4)
kw = {k: v for k, v in dict(mel_spec_type='vocos', vocab_file=vocab_f, device='cpu').items() if k in inspect.signature(load_model).parameters}
f5 = load_model(DiT, cfg, **kw)   # the same way the official model.py builds it, then its weights loaded below
strip = lambda k, pre: k[len(pre):].replace('_orig_mod.', '', 1) if k[len(pre):].startswith('_orig_mod.') else k[len(pre):]
ema = {strip(k, 'ema_model.'): v for k, v in sd.items() if k.startswith('ema_model.')}
print('ema weights:', f5.load_state_dict(ema, strict=True))
if hasattr(f5, 'mel_spec') and hasattr(f5.mel_spec, 'dummy'): f5.mel_spec.dummy.data.fill_(0)
f5 = f5.float().eval()
voc = load_vocoder(vocoder_name='vocos', is_local=False, device='cpu')
vk = {strip(k, 'vocoder.'): v for k, v in sd.items() if k.startswith('vocoder.')}
if vk: print('vocoder weights from the checkpoint:', voc.load_state_dict(vk, strict=False))
print(f'model loaded in {time.time() - t0:.0f}s')
rw, rt = preprocess_ref_audio_text(ref_wav, ref_txt)
def model(text, ref_audio_path=None, ref_text=None):
    with torch.inference_mode():
        wav, sr, _ = infer_process(rw, fit(rt), text, f5, voc, mel_spec_type='vocos', nfe_step=NFE, speed=1.0, device='cpu')
    return wav
parts, gap, log = [], np.zeros(int(0.45 * 24000), np.float32), []
for it in items:
    t0 = time.time()
    a = model(fit(it[mode]), ref_audio_path=ref_wav, ref_text=fit(ref_txt))
    a = np.asarray(a); a = a.astype(np.float32) / 32768.0 if a.dtype == np.int16 else a.astype(np.float32)
    a = a / (np.abs(a).max() or 1) * 0.9
    sf.write(f'{out}/{it["id"]}.wav', a, 24000)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{out}/{it["id"]}.wav', '-b:a', '128k', f'{out}/IndicF5-{mode}-{it["id"]}.mp3'])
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
