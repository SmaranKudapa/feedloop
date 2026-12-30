"""When everything happens: from the lines (and their recorded length) to the start and end of every shot."""
import json, os, re
import numpy as np
import tvset as TV
FPS = 24
syll = lambda t: sum(max(1, len(re.findall(r'[aeiouy]+', w.lower()))) for w in re.findall(r"[A-Za-z']+|\d+", t))
snap = lambda t: round(round(t*FPS)/FPS, 4)

def timeline(ep, voices=None):
    V = {}; by = {l['id']: l for l in ep['lines']}
    if voices and os.path.exists(f'{voices}/voice.json'): V = json.load(open(f'{voices}/voice.json'))
    lines, shots, t = {}, [], 0.0; N = len(ep['shots']); first = ep['shots'][0]['ch']      # the film ends by typing its first channel again: it loops
    for i, s in enumerate(ep['shots']):
        flip = i > 0 and s['ch'] != ep['shots'][i-1]['ch']; t0 = t; c = t+float(s.get('pre', .15))+((TV.IN-5)/FPS if flip else (TV.HOLD+TV.ZOOM-3)/FPS if i == 0 else 0)
        for k, id in enumerate(s.get('say') or []):
            l = by[id]
            if k: g = s.get('gap', .2); c += float(g[k-1] if isinstance(g, list) else g)
            v = V.get(id)
            if v: dur = v['dur']; words = v['words']; env = envelope(f'{voices}/{id}.wav')
            else:
                dur = syll(l['text'])/4.4+.25; ws = l['text'].split(); n = [len(w)+1 for w in ws]; acc = np.cumsum([0]+n)/sum(n)*dur; words = [[w, float(acc[j]), float(acc[j+1])] for j, w in enumerate(ws)]; env = [.35+.6*abs(np.sin(j*1.3)) for j in range(int(dur*FPS))]
            lines[id] = {'t': snap(c), 'dur': dur, 'words': words, 'env': env, 'who': l['who'], 'text': l['text'], 'shot': s['id']}; c += dur
        t = snap(max(c+float(s.get('post', .3)), t0+float(s.get('min', .8)))); cut = t; nx = ep['shots'][i+1]['ch'] if i+1 < N else first; to = nx if i+1 == N or nx != s['ch'] else None
        if to is not None: t = snap(t+TV.switch(to)/FPS)      # the way out of the picture, the remote, the static
        shots.append({'id': s['id'], 't0': t0, 'cut': cut, 't1': t, 'ch': s['ch'], 'flip': bool(flip), 'to': to})
    return {'shots': shots, 'lines': lines, 'end': t, 'frames': int(round(t*FPS))}

def room(tl, f):
    """What is seen of the room in frame f: (picture, digits typed, static or not, the button that is pressed right now), or None when we are inside the television."""
    F = lambda t: int(round(1+t*FPS)); i = max(j for j, q in enumerate(tl['shots']) if F(q['t0']) <= f); q = tl['shots'][i]; k = f-F(q['t0'])
    if i == 0 and k < TV.HOLD+TV.ZOOM: return TV.zoom_key(TV.smooth((k-TV.HOLD+1)/TV.ZOOM)) if k >= TV.HOLD else 'z00', '', False, None
    if q['flip'] and k < TV.IN: return TV.zoom_key(TV.smooth((k+1)/TV.IN)), '', k < 2, None
    if q['to'] is not None and f >= F(q['cut']): return TV.state(f-F(q['cut']), q['to'])

SOFT = {'tick','click','whip','whoosh','stamp','scratch','squeak','rattle','sniff','typing','paper','steps'}      # little noises: the first to go
def audible(tl, fx):
    """The sound effects that are really heard. The owner liked episode 3 (40 in 51 s) and called 147 in one episode spam (Dec 30 2026):
    the ones that matter stay (loud, with a drawn word or a hit), with air between them, and the same one is not repeated."""
    S = [e for e in fx if e['k'] == 'sfx']; seen = [e['t'] for e in fx if e['k'] in ('impact','burst') or (e['k'] == 'word' and not e['small'])]; small = [e['t'] for e in fx if e['k'] == 'word' and e['small']]; out = []
    talk = [(l['t'], l['t']+l['dur']) for l in tl['lines'].values()]; near = lambda T, t: any(abs(x-t) < .09 for x in T); long_ = {q['id']: q['t1']-q['t0'] for q in tl['shots']}
    def worth(e): return float(e.get('gain', 1))*(.45 if e['name'] in SOFT else 1)*(2 if near(seen, e['t']) else 1.4 if near(small, e['t']) else 1)*(.6 if any(a <= e['t'] < b for a, b in talk) else 1)
    for e in sorted(S, key=lambda e: (-worth(e), e['t'])):
        mine = [x for x in out if x['shot'] == e['shot']]; close = [x for x in out if abs(x['t']-e['t']) < .25]; together = [x for x in close if abs(x['t']-e['t']) < .06]
        if worth(e) < .35 or len(mine) >= room_for(long_[e['shot']]) or sum(x['name'] == e['name'] for x in mine) >= 2 or sum(abs(x['t']-e['t']) < 1 for x in out) >= 4: continue
        if close and not (len(close) == len(together) == 1 and near(seen, e['t'])): continue        # only a real hit may be two sounds at once
        out.append(e)
    return sorted(out, key=lambda e: e['t'])
def room_for(sec): return max(2, int(round(sec*.9)))      # how many effects a shot of this length can carry

def envelope(p):
    import soundfile as sf
    a, sr = sf.read(p); n = int(len(a)/sr*FPS)+1; r = np.array([np.sqrt(np.mean(a[int(i*sr/FPS):int((i+1)*sr/FPS)]**2)) if len(a[int(i*sr/FPS):int((i+1)*sr/FPS)]) else 0 for i in range(n)]); return [round(float(x), 3) for x in r/max(1e-6, r.max())]
