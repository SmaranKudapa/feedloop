#!/usr/bin/env python3
"""
One comic episode, from its plan (JSON, or a .py film with EP and shot_<id> functions) to a video.

  python3 toon.py look   ep.json out_dir [--voices dir] [--shots a,b] [--per 4]    contact sheets, one per shot, + report.json (errors, measurements)
  python3 toon.py render ep.json out_dir --voices dir [--part 0/2] [--size 66]      frames (skips the ones that exist)
  python3 toon.py finish ep.json out_dir --voices dir                                out_dir/video.mp4 + timeline.json

With voices/have.json (reuse.py plan) render and room leave out what an earlier run already drew.
"""
import argparse, inspect, json, math, os, re, subprocess, sys, textwrap, traceback
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from timeline import timeline, room
import tvset as TV
QUIET = 1.5      # seconds a new channel gets to be seen (the way into the picture included) before anything big happens

def load(p):
    if p.endswith('.json'): return json.load(open(p, encoding='utf-8'))
    src = open(p, encoding='utf-8').read(); ns = {}; head = src.split('# ---- shots')[0]; exec(compile(head, p, 'exec'), ns); ep = ns['EP']; body = src[len(head):]
    parts = re.split(r'^def shot_(\w+)\(s\):\n', body, flags=re.M); ep['helpers'] = parts[0].split('\n', 1)[1] if '\n' in parts[0] else ''; code = {parts[i]: textwrap.dedent(parts[i+1]).rstrip() for i in range(1, len(parts), 2)}
    for s in ep['shots']: s['code'] = code[s['id']]
    return ep
def picture(f): return LAYER.frame(f).tobytes()
def ones(tl, fx):
    """Frames worth drawing at 24 a second: hits, whips and flips. The rest is drawn every second frame, like cartoons."""
    F = lambda t: int(round(1+t*24)); out = set(range(1, tl['frames']+1, 2)); add = lambda a, b: out.update(range(max(1, F(a)), min(tl['frames'], F(b))+1))
    for e in fx:
        if e['k'] in ('impact','burst'): add(e['t']-.12, e['t']+.3)
    for q in tl['shots']: out.add(F(q['t0'])); add(q['t0']-.09, q['t0']+.1)
    for q in tl['shots']:      # small on the set, behind the remote: a few pictures do
        if q['to'] is not None: a, b = F(q['cut'])+TV.OUT, F(q['t1']); out -= set(range(a, b)); out.update(range(a, b, 5))
    out.add(tl['frames'])      # the film never ends without a picture
    return sorted(out)
def main():
    A = argparse.ArgumentParser(); A.add_argument('do'); A.add_argument('ep'); A.add_argument('out'); A.add_argument('--voices'); A.add_argument('--shots'); A.add_argument('--per', type=int, default=4); A.add_argument('--part', default='0/1'); A.add_argument('--size', type=int, default=66); a = A.parse_args(); os.makedirs(a.out, exist_ok=True)
    ep = load(a.ep); tl = timeline(ep, a.voices); json.dump(tl, open(f'{a.out}/timeline.json', 'w')); hp = f'{a.voices}/have.json'; have = json.load(open(hp)) if a.voices and os.path.exists(hp) else {'shots': {}, 'room': {}}
    if a.do == 'room': TV.render([r[0] for r in (room(tl, f) for f in range(1, tl['frames']+1)) if r], f'{a.out}/room', tuple(map(int, a.part.split('/'))), label=ep.get('set') or '', have=have['room']); print('DONE'); return
    if a.do == 'finish':
        import cv2, fx as X, sound
        fx = json.load(open(f'{a.out}/fx.json')); L = X.Layer(ep, tl, fx, f'{a.out}/frames'); w = h = None
        clear = sound.build(ep, tl, fx, a.voices, f'{a.out}/mix.wav')
        p = subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s','720x1280','-r','24','-i','-','-i',f'{a.out}/mix.wav','-vf','scale=1080:1920:flags=lanczos,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','21','-maxrate','7M','-bufsize','12M','-c:a','aac','-b:a','192k','-af','loudnorm=I=-14:TP=-1.5','-ar','48000','-shortest','-movflags','+faststart',f'{a.out}/video.mp4'], stdin=subprocess.PIPE)
        global LAYER; LAYER = L; cv2.setNumThreads(1); import multiprocessing as mp      # every picture stands alone: all processors at once
        with mp.get_context('fork').Pool(os.cpu_count() or 1) as pool:
            for b in pool.imap(picture, range(1, tl['frames']+1), 6): p.stdin.write(b)
        p.stdin.close()
        if p.wait(): raise SystemExit('ffmpeg could not write the video')
        json.dump({'voice_over_sound_db': clear}, open(f'{a.out}/sound.json', 'w')); print('DONE', tl['end']); return
    import stage as G
    pick = a.shots.split(',') if a.shots else None; errs = {}
    if a.do == 'look':          # a shot that does not run must not hide the others: build them one by one first
        for s in ep['shots']:
            if pick and s['id'] not in pick: s['_skip'] = 1; continue
            try: compile('def shot(s):\n'+textwrap.indent(s['code'] or 'pass', '    '), s['id'], 'exec'); G.check(s['code'])
            except Exception as e: errs[s['id']] = f'{type(e).__name__}: {e}'; s['_skip'] = 1
        fx = []
        for s in ep['shots']:
            if s.get('_skip'): continue
            for q in ep['shots']: q['_x'] = q.get('_skip')
            try:
                keep = {**ep, '_check': 1, 'shots': [{**q, '_skip': 1 if q['id'] != s['id'] else 0} for q in ep['shots']]}; fx += G.build(keep, tl)
            except Exception as e:
                tb = traceback.extract_tb(e.__traceback__); ln = [f"line {x.lineno-1}" for x in tb if x.filename.startswith('shot ')] ; errs[s['id']] = f"{type(e).__name__}: {e} ({ln[-1] if ln else 'helpers'})"; s['_skip'] = 1; G.scrap()
        json.dump(fx, open(f'{a.out}/fx.json', 'w')); G.setup(tl['frames'], 40, 6); import cv2, numpy as np, fx as X; L = X.Layer(ep, tl, fx, f'{a.out}/look'); F = lambda t: int(round(1+t*24)); rep = []; sheets = []
        for s, q in zip(ep['shots'], tl['shots']):
            if pick and s['id'] not in pick: continue
            if s['id'] in errs: rep.append({'id': s['id'], 'error': errs[s['id']]}); continue
            n = a.per; d = q['t1']-q['t0']; hits = [e['t']+.05 for e in fx if e['shot'] == s['id'] and e['k'] in ('impact','word')]; fr = sorted({min(F(q['t1'])-1, F(q['t0']+.04+(d-.08)*i/max(1,n-1))) for i in range(n)}); [os.remove(f'{a.out}/look/{f:04d}.exr') for f in fr if os.path.exists(f'{a.out}/look/{f:04d}.exr')]; G.render(fr, f'{a.out}/look'); ims = []
            for f in fr: im = L.frame(f); ims.append(cv2.resize(im[...,::-1], (360,640), interpolation=cv2.INTER_AREA))
            sh = np.concatenate(ims, 1); cv2.rectangle(sh, (0,0), (250,26), (0,0,0), -1); cv2.putText(sh, f"{s['id']}  {q['t0']:.1f}-{q['t1']:.1f}s", (6,19), 0, .55, (255,255,255), 1, cv2.LINE_AA); p = f"{a.out}/sheet-{s['id']}.jpg"; cv2.imwrite(p, sh, [1,88]); sheets.append(p); g = [im.mean() for im in ims]; mv = float(np.mean([np.abs(ims[i].astype(float)-ims[i-1]).mean() for i in range(1,len(ims))])) if len(ims) > 1 else 0
            notes = ['passes through: '+c for c in G.CLASH.get(s['id'], [])]; (min(g) < 14) and notes.append('nearly black picture'); early = QUIET if q is tl['shots'][0] or q['flip'] else 0; soon = sorted([(e['t']-q['t0'], e.get('text') or e['k']) for e in fx if e['shot'] == s['id'] and (e['k'] in ('impact','burst') or e['k'] == 'word' and not e['small'])]+[(l['t']-q['t0'], l['text']) for l in tl['lines'].values() if l['shot'] == s['id']]); notes += [f'too early: "{w}" comes {x:.2f} s after the channel comes on. Before {early} s the scene is only set up' for x, w in soon if x < early-.02]; (mv < 2.2) and notes.append('almost nothing moves in this shot'); rep.append({'id': s['id'], 'sheet': p, 'moves': round(mv,1), 'notes': notes})
        big = []
        for i in range(0, len(sheets), 3):      # three strips on a picture: fewer pictures to open
            r = [cv2.imread(p) for p in sheets[i:i+3]]; w = max(x.shape[1] for x in r); r = [cv2.copyMakeBorder(x, 0, 6, 0, w-x.shape[1], cv2.BORDER_CONSTANT) for x in r]; p = f'{a.out}/look-{i//3}.png'; cv2.imwrite(p, np.concatenate(r)); big.append(p)
        json.dump({'shots': rep, 'sheets': big, 'seconds': tl['end']}, open(f'{a.out}/report.json', 'w'), indent=1); print(json.dumps(rep, indent=1)); return
    for s in ep['shots']: s['_skip'] = s['id'] in have['shots']
    new = [q for s, q in zip(ep['shots'], tl['shots']) if not s['_skip']]
    if not new: json.dump([], open(f'{a.out}/fx.json', 'w')); print('DONE'); return
    F = lambda t: int(round(1+t*24)); fx = G.build(ep, tl); json.dump(fx, open(f'{a.out}/fx.json', 'w')); G.setup(tl['frames'], a.size); k, n = map(int, a.part.split('/')); fr = [f for f in ones(tl, fx) if any(F(q['t0']) <= f < F(q['t1']) or q is tl['shots'][-1] and f == tl['frames'] for q in new)]; print('FRAMES', len(fr), 'of', tl['frames'], flush=True); G.render(fr[k::n], f'{a.out}/frames'); print('DONE')
if __name__ == '__main__': main()
