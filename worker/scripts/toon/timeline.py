"""When everything happens: from the lines (and their recorded length) to the start and end of every shot."""
import json, os, re
import numpy as np
FPS = 24
syll = lambda t: sum(max(1, len(re.findall(r'[aeiouy]+', w.lower()))) for w in re.findall(r"[A-Za-z']+|\d+", t))
snap = lambda t: round(round(t*FPS)/FPS, 4)

def timeline(ep, voices=None):
    V = {}; by = {l['id']: l for l in ep['lines']}
    if voices and os.path.exists(f'{voices}/voice.json'): V = json.load(open(f'{voices}/voice.json'))
    lines, shots, t = {}, [], 0.0
    for i, s in enumerate(ep['shots']):
        flip = i > 0 and s['ch'] != ep['shots'][i-1]['ch']; t0 = t; c = t+float(s.get('pre', .15))+(.22 if flip else 0)
        for k, id in enumerate(s.get('say') or []):
            l = by[id]
            if k: g = s.get('gap', .2); c += float(g[k-1] if isinstance(g, list) else g)
            v = V.get(id)
            if v: dur = v['dur']; words = v['words']; env = envelope(f'{voices}/{id}.wav')
            else:
                dur = syll(l['text'])/4.4+.25; ws = l['text'].split(); n = [len(w)+1 for w in ws]; acc = np.cumsum([0]+n)/sum(n)*dur; words = [[w, float(acc[j]), float(acc[j+1])] for j, w in enumerate(ws)]; env = [.35+.6*abs(np.sin(j*1.3)) for j in range(int(dur*FPS))]
            lines[id] = {'t': snap(c), 'dur': dur, 'words': words, 'env': env, 'who': l['who'], 'text': l['text'], 'shot': s['id']}; c += dur
        t = snap(max(c+float(s.get('post', .3)), t0+float(s.get('min', .8)))); shots.append({'id': s['id'], 't0': t0, 't1': t, 'ch': s['ch'], 'flip': bool(flip)})
    return {'shots': shots, 'lines': lines, 'end': t, 'frames': int(round(t*FPS))}

def envelope(p):
    import soundfile as sf
    a, sr = sf.read(p); n = int(len(a)/sr*FPS)+1; r = np.array([np.sqrt(np.mean(a[int(i*sr/FPS):int((i+1)*sr/FPS)]**2)) if len(a[int(i*sr/FPS):int((i+1)*sr/FPS)]) else 0 for i in range(n)]); return [round(float(x), 3) for x in r/max(1e-6, r.max())]
