#!/usr/bin/env python3
"""
An edit only draws what is new. Shots that did not change keep the pictures of an earlier run, characters whose lines did not change keep their recording.

  python3 reuse.py voices brief voice old     copies recordings that are still right, writes voice/todo.json for voice.py, prints need=true|false
  python3 reuse.py plan   brief voice old     writes voice/have.json: which shots and pictures of the room exist already, and where
  python3 reuse.py copy   brief voice old out puts them in out/ under their new frame numbers

old/<run id>/ holds what earlier runs of this post left: brief/ and voice/ (all of them, oldest first by name), and for `copy` also toon-part-*/.
"""
import ast, glob, hashlib, json, os, re, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from timeline import timeline, room
LEGACY = 'toon-4'      # drawings from before the version was written down
J = lambda p: json.load(open(p, encoding='utf-8'))
F = lambda t: int(round(1+t*24))

def pieces(helpers):
    """name -> (source, names it uses) for everything the helpers define."""
    out = {}
    for n in ast.parse(helpers or '').body:
        src = ast.get_source_segment(helpers, n); uses = {x.id for x in ast.walk(n) if isinstance(x, ast.Name)}
        made = [n.name] if isinstance(n, (ast.FunctionDef, ast.ClassDef)) else [x.id for x in ast.walk(n) if isinstance(x, ast.Name) and isinstance(x.ctx, ast.Store)]
        for m in made or ['*']: a, b = out.get(m, ('', set())); out[m] = (a+'\n'+src, b | uses)
    return out
def needs(helpers, code):
    """The part of the helpers a shot can feel: what it names, and what that names."""
    P = pieces(helpers); todo = {x.id for x in ast.walk(ast.parse(code or 'pass')) if isinstance(x, ast.Name)} | {'*'}; got = {}
    while todo:
        n = todo.pop()
        if n in P and n not in got: got[n] = P[n][0]; todo |= P[n][1]
    return got
def marks(ep, tl, version):
    """One fingerprint per shot: everything its raw pictures depend on, measured from its own start, in frames (seconds are rounded and differ in the last digit)."""
    out = {}
    for i, (s, q) in enumerate(zip(ep['shots'], tl['shots'])):
        said = {k: [F(l['t']-q['t0']), l['dur'], l['words'], l['env'], l['who']] for k, l in tl['lines'].items() if l['shot'] == s['id'] or f"'{k}'" in s['code']}
        try: h = needs(ep.get('helpers'), s['code'])
        except SyntaxError: h = ep.get('helpers')
        what = [version, s['id'], s['code'], s.get('air'), s.get('say'), h, said, F(q['cut']-q['t0']), F(q['t1']-q['t0']), q['to'], q['flip'], i == 0]
        out[s['id']] = hashlib.sha1(json.dumps(what, sort_keys=True).encode()).hexdigest()
    return out
def keys(tl): return {r[0] for r in (room(tl, f) for f in range(1, tl['frames']+1)) if r}
def version(brief): return J(f'{brief}/job.json').get('version') or LEGACY
def olds(old): return [p for p in sorted(glob.glob(f'{old}/*'), key=lambda p: int(re.sub(r'\D', '', os.path.basename(p)) or 0), reverse=True) if os.path.exists(f'{p}/brief/brief.json') and os.path.exists(f'{p}/voice/voice.json')]
def role(job, who): return json.dumps([job['cast'].get(who), [[l.get(k) for k in ('id','text','tone','say','speed')] for l in job['lines'] if l['who'] == who]], sort_keys=True)

def voices(brief, voice, old):
    job = J(f'{brief}/job.json'); os.makedirs(voice, exist_ok=True); res = {}; left = []
    for who in dict.fromkeys(l['who'] for l in job['lines']):
        for p in olds(old):
            was = J(f'{p}/brief/job.json'); v = J(f'{p}/voice/voice.json'); ids = [l['id'] for l in job['lines'] if l['who'] == who]
            if role(was, who) == role(job, who) and all(i in v and os.path.exists(f'{p}/voice/{i}.wav') for i in ids):
                for i in ids: res[i] = v[i]; shutil.copy(f'{p}/voice/{i}.wav', f'{voice}/{i}.wav')
                break
        else: left.append(who)
    json.dump(res, open(f'{voice}/voice.json', 'w'), indent=1); json.dump({**job, 'lines': [l for l in job['lines'] if l['who'] in left]}, open(f'{voice}/todo.json', 'w'))
    print(f"kept {len(res)} of {len(job['lines'])} lines; to record: {', '.join(left) or 'nobody'}", file=sys.stderr); print(f"need={'true' if left else 'false'}")

def plan(brief, voice, old):
    ep = J(f'{brief}/brief.json'); v = version(brief); tl = timeline(ep, voice); mine = marks(ep, tl, v); want = keys(tl); have = {'shots': {}, 'room': {}}
    for p in olds(old):
        run = os.path.basename(p); e = J(f'{p}/brief/brief.json'); w = version(f'{p}/brief'); t = timeline(e, f'{p}/voice'); not_there = J(f'{p}/voice/have.json') if os.path.exists(f'{p}/voice/have.json') else {'shots': {}, 'room': {}}
        for (id, m), q in zip(marks(e, t, w).items(), t['shots']):
            if id not in not_there['shots'] and mine.get(id) == m and id not in have['shots']: have['shots'][id] = {'run': run, 't0': q['t0'], 'from': F(q['t0']), 'to': F(q['t1'])}
        if w == v and e.get('set') == ep.get('set'):
            for k in (keys(t)-set(not_there['room'])) & want: have['room'].setdefault(k, run)
    json.dump(have, open(f'{voice}/have.json', 'w')); new = [s['id'] for s in ep['shots'] if s['id'] not in have['shots']]
    print(f"to draw: {', '.join(new) or 'no shot'}; {len(want)-len(have['room'])} of {len(want)} pictures of the room"); open(f'{voice}/runs.txt', 'w').write('runs="'+' '.join(sorted({h['run'] for h in have['shots'].values()} | set(have['room'].values())))+'"\n')

def copy(brief, voice, old, out):
    ep = J(f'{brief}/brief.json'); tl = timeline(ep, voice); have = J(f'{voice}/have.json'); at = {q['id']: q for q in tl['shots']}; os.makedirs(f'{out}/frames', exist_ok=True); os.makedirs(f'{out}/room', exist_ok=True)
    fx = J(f'{out}/fx.json') if os.path.exists(f'{out}/fx.json') else []; got = {}
    find = lambda run, what: [f for d in ('', 'toon-part-*/') for f in glob.glob(f'{old}/{run}/{d}{what}')]
    for id, h in have['shots'].items():
        n = 0; to = F(at[id]['t0']); last = at[id] is tl['shots'][-1]
        for f in find(h['run'], 'frames/*.exr'):
            k = int(os.path.basename(f)[:4])
            if h['from'] <= k < h['to'] or last and k == h['to']: os.replace(f, f'{out}/frames/{k-h["from"]+to:04d}.exr'); n += 1
        if not n: raise SystemExit(f'the pictures of shot {id} are not in run {h["run"]}')
        got.setdefault(h['run'], J(find(h['run'], 'fx.json')[0])); d = at[id]['t0']-h['t0']
        fx += [{**e, 't': round(e['t']+d, 4), **({'b': round(e['b']+d, 4)} if 'b' in e else {})} for e in got[h['run']] if e['shot'] == id]
    for k, run in have['room'].items():
        for q in 'AB': shutil.copy(find(run, f'room/{k}-{q}.exr')[0], f'{out}/room/{k}-{q}.exr')
    order = {q['id']: i for i, q in enumerate(tl['shots'])}; fx.sort(key=lambda e: order[e['shot']]); json.dump(fx, open(f'{out}/fx.json', 'w')); print(f"kept {len(have['shots'])} shots and {len(have['room'])} pictures of the room")
if __name__ == '__main__': {'voices': voices, 'plan': plan, 'copy': copy}[sys.argv[1]](*sys.argv[2:])
