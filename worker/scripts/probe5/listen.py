#!/usr/bin/env python3
"""TEMPORARY probe 5: listening files (reference, the Shabari story in each engine, extras), plus how clear each line
is (Whisper), how close each clone sounds to the reference (ECAPA speaker similarity) and how long each engine took."""
import glob, json, os, re, subprocess, sys
import numpy as np, soundfile as sf, torch
HERE = os.path.dirname(os.path.abspath(__file__)); prep, gen, out = sys.argv[1], sys.argv[2], sys.argv[3]; os.makedirs(out, exist_ok=True)
items = json.load(open(f'{HERE}/items.json', encoding='utf-8')); by = {it['id']: it for it in items}
def load(p, to=24000):
    a, sr = sf.read(p, dtype='float32'); a = a.mean(1) if a.ndim > 1 else a
    return np.interp(np.linspace(0, len(a) - 1, int(len(a) * to / sr)), np.arange(len(a)), a).astype(np.float32)
def f(name): m = glob.glob(f'{gen}/**/{name}', recursive=True) or glob.glob(f'{prep}/**/{name}', recursive=True); return m[0] if m else None
def level(a):
    s = a[np.abs(a) > 0.02]; r = float(np.sqrt(np.mean(s ** 2))) if len(s) else 1.0
    return np.clip(a * (0.08 / (r or 1)), -0.98, 0.98)
def mp3(name, files, gap):
    parts = []
    for p in files:
        if p: parts += [level(load(p)), np.zeros(int(24000 * gap), np.float32)]
    sf.write(f'{out}/{name}.wav', np.concatenate(parts), 24000)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{out}/{name}.wav', '-b:a', '112k', f'{out}/{name}.mp3'], check=True); os.remove(f'{out}/{name}.wav')
story = [i for i in items if i['group'] == 'story']
mp3('1 Reference - your old video, music removed', [f('ref.wav')], 0.3)
mp3('2 Chatterbox clone - Shabari story', [f(f'kokoro-{i["id"]}.wav') if i.get('speaker') else f(f'cb-{i["id"]}.wav') for i in story], 0.45)
mp3('3 Indic-Mio clone - Shabari story', [f(f'mio-{i["id"]}.wav') for i in story], 0.45)
mp3('4 Extras - Mahadev, emotion tags, Sanskrit verse', [f('cb-mahadev.wav'), f('mio-mahadev.wav'), f('mio-mahadev-telugu.wav'), f('mio-tag-happy.wav'), f('mio-tag-sad.wav'), f('mio-tag-angry.wav'), f('mio-verse-sanskrit.wav'), f('mio-verse-telugu.wav')], 1.0)
# measurements
from faster_whisper import WhisperModel
from rapidfuzz import fuzz
wm = WhisperModel('small', device='cpu', compute_type='int8')
from speechbrain.inference.speaker import EncoderClassifier
spk = EncoderClassifier.from_hparams(source='speechbrain/spkrec-ecapa-voxceleb', savedir=os.path.expanduser('~/.cache/ecapa'))
def emb(a):
    with torch.no_grad(): return spk.encode_batch(torch.from_numpy(a).unsqueeze(0)).squeeze().numpy()
refe = emb(load(f('ref.wav'), 16000)); fe = emb(load(f('female_ref.wav'), 16000))
nrm = lambda s: ' '.join(re.sub(r'[^a-z ]', '', s.lower()).split())
rep = {'lines': {}}
for eng in ('cb', 'mio'):
    for p in sorted(glob.glob(f'{gen}/**/{eng}-*.wav', recursive=True)):
        iid = os.path.basename(p)[len(eng) + 1:-4]; it = by[iid]; a = load(p, 16000); e = emb(a)
        cos = lambda x: float(np.dot(e, x) / (np.linalg.norm(e) * np.linalg.norm(x)))
        r = {'sim_narrator': round(cos(refe), 3), 'sim_female': round(cos(fe), 3)}
        if it.get('en'):
            txt = ' '.join(s.text.strip() for s in wm.transcribe(a, language='en', beam_size=5)[0]); r['heard'] = txt; r['clear'] = fuzz.ratio(nrm(it['en']), nrm(txt))
        rep['lines'][f'{eng}:{iid}'] = r; print(eng, iid, r, flush=True)
times = {}
for p in glob.glob(f'{gen}/**/*-times*.json', recursive=True):
    d = json.load(open(p)); eng = 'cb' if 'cb-' in os.path.basename(p) else 'mio'
    t = times.setdefault(eng, {'load': [], 'items': {}}); t['load'].append(d['load']); t['items'].update(d['items'])
for eng, t in times.items():
    st = [v for k, v in t['items'].items() if k.startswith('story')]
    g, au = sum(v['gen'] for v in st), sum(v['audio'] for v in st)
    t['story'] = {'lines': len(st), 'gen_s': round(g, 1), 'audio_s': round(au, 1), 'sec_per_audio_sec': round(g / au, 2) if au else None, 'load_s': max(t['load'])}
rep['times'] = times
json.dump(rep, open(f'{out}/report.json', 'w'), indent=1, ensure_ascii=False)
print(json.dumps({k: v.get('story') for k, v in times.items()}, indent=1))
