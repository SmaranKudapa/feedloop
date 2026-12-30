#!/usr/bin/env python3
"""
One Million Studios skits, outside Studio.

  skit.py module film.json                     the skit as one ModuleScript (what the recorder puts into Roblox Studio)
  skit.py look film.json out_dir [--at 1,2.5]  pictures (contact sheets) + report.json {error, notes, sheets, data}
  skit.py data film.json                       its sounds, code cards and music as JSON

film.json = { title, dur, lines: [{id, who: n|d, text, from, to, words?: [t..]}], setup, always, beats: [{id, from, to, code}] }
The code of a skit is Luau against kit.luau. It runs here with shim.luau in the luau command line (no files, no network).
"""
import json, os, re, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
NAMES = 'V CF A C r sin cos exp abs pi QD BK EL BO SI IN OUT IO cl lp ez on squash mk put rod board text face putFace fl hand headOf cam follow hit puff hop sfx card quiet home later at fin'.split()
BANNED = re.compile(r'\b(game|workspace|script|require|getfenv|setfenv|loadstring|shared|_G|Instance|task|spawn|delay|coroutine|plugin|HttpService|debug|wait|print|warn|while\s+true)\b')


def q(s): return json.dumps(s, ensure_ascii=False).replace('\\/', '/')


def banned(film):
    out = []
    for name, code in [('setup', film.get('setup', '')), ('always', film.get('always', ''))] + [(f'beat {b["id"]}', b['code']) for b in film['beats']]:
        bare = re.sub(r'"(\\.|[^"\\])*"|\'(\\.|[^\'\\])*\'|--[^\n]*', '""', code)
        bare = re.sub(r'while true do local n s,n=s:gsub', '', bare)
        for m in BANNED.finditer(bare):
            out.append(f'{name} uses "{m.group(0)}", which a skit may not')
    return out


def module(film):
    lines = ',\n'.join('{id=%s,who=%s,from=%.3f,to=%.3f,words={%s}}' % (q(l['id']), q(l['who']), l['from'], l['to'], ','.join('%.3f' % w for w in l.get('words') or [])) for l in film['lines'])
    # the setup lives in one function with the beats, so its locals are theirs too
    beats = ',\n'.join('{%.3f,%.3f,function(t,n,d) -- %s\n%s\nend}' % (b['from'], b['to'], b['id'], b['code']) for b in film['beats'])
    return f'''-- {film.get('topic') or 'skit'}: written by Feedloop for One Million Studios. Runs with SkitKit.
return {{dur={film['dur']:.3f},lines={{
{lines}
}},make=function(k)
local {','.join(NAMES)}={','.join('k.' + n for n in NAMES)}
{film.get('setup', '')}
local function always(t,n,d)
{film.get('always', '')}
end
return always,{{
{beats}
}}
end}}
'''


def luau():
    return os.environ.get('LUAU') or 'luau'


def run(film, times):
    """Runs the skit at these seconds. Returns ([{t, cam, parts}], data, error)."""
    src = open(f'{HERE}/shim.luau').read() + '\nlocal kit=(function()\n' + open(f'{HERE}/kit.luau').read().replace('--!nocheck', '') + '\nend)()\n'
    mod = module(film)
    src += 'local film=(function()\n' + mod + '\nend)()\n'
    src += '''local ok,e=xpcall(function() kit.load(film) end,function(m) return tostring(m) end) if not ok then print("!setup "..e) return end
local function esc(s) return (tostring(s):gsub("[%%\\n]",function(c) return c=="%%" and "%%25" or "%%0A" end):gsub("\\t"," ")) end
for _,x in kit.data.sfx do print("#sfx\\t"..x[1].."\\t"..tostring(x[2]).."\\t"..x[3].."\\t"..tostring(x[4])) end for _,x in kit.data.cards do print("#card\\t"..x[1].."\\t"..x[2].."\\t"..esc(x[3]).."\\t"..esc(x[4])) end for _,x in kit.data.music do print("#music\\t"..x[1].."\\t"..x[2].."\\t"..x[3]) end
for _,t in {%s} do local ok,e=xpcall(function() kit.frame(t) end,function(m) return tostring(m) end) if ok then dump(t) else print("!"..string.format("%%.2f",t).." "..e) end end''' % ','.join('%.3f' % t for t in times)
    with tempfile.NamedTemporaryFile('w', suffix='.luau', delete=False, encoding='utf8') as f:
        f.write(src)
    try:
        p = subprocess.run([luau(), f.name], capture_output=True, text=True, timeout=300, env={'PATH': '/usr/bin:/bin'})
    except subprocess.TimeoutExpired:
        return [], {}, 'it never finishes (an endless loop?)'
    finally:
        os.unlink(f.name)
    frames, data, errs = [], {'sfx': [], 'cards': [], 'music': []}, []
    un = lambda s: s.replace('%0A', '\n').replace('%25', '%')
    first = src[:src.index('local film=(function()')].count('\n') + 2

    def where(msg):
        m = re.search(r':(\d+):\s*(.*)', msg, re.S)
        if not m:
            return msg
        n, text = int(m.group(1)) - first, m.group(2)
        ls = mod.split('\n')
        if not 0 <= n < len(ls):
            return text
        part, k = 'setup', n
        while k >= 0:
            b = re.search(r'function\(t,n,d\) -- (.*)$', ls[k])
            if b or ls[k].startswith('local function always'):
                part = f'beat {b.group(1)}' if b else 'always'
                break
            k -= 1
        return f'{part}: {text.strip()} | the line: {ls[n].strip()[:300]}'
    for l in p.stdout.split('\n'):
        if l.startswith('@'):
            v = [float(x) for x in l[2:].split()]
            frames.append({'t': v[0], 'fov': v[1], 'cam': v[2:], 'parts': []})
        elif l.startswith('#'):
            v = l[1:].split('\t')
            if v[0] == 'sfx': data['sfx'].append([float(v[1]), v[2], float(v[3]), None if v[4] == 'nil' else float(v[4]) if re.fullmatch(r'-?[\d.e+-]+', v[4]) else v[4]])
            elif v[0] == 'card': data['cards'].append([float(v[1]), float(v[2]), un(v[3]), '' if v[4] == 'nil' else un(v[4])])
            else: data['music'].append([float(x) for x in v[1:]])
        elif l.startswith('!'):
            head, _, msg = l[1:].partition(' ')
            errs.append(f'{"" if head == "setup" else "at " + head + " s, "}{where(msg)}')
        elif l:
            a, _, label = l.partition(' |')
            v = a.split()
            if len(v) >= 21:
                frames[-1]['parts'].append((v[0], v[1], [float(x) for x in v[2:5]], v[5], float(v[6]), v[7] == '1', v[8], [float(x) for x in v[9:]], label))
    if p.returncode and not errs:
        errs.append(where((p.stderr or p.stdout[-400:]).strip().split('\n')[0]))
    seen, uniq = set(), []
    for e in errs:
        key = re.sub(r'^at [\d.]+ s, ', '', e)
        if key not in seen:
            seen.add(key); uniq.append(e)
    return frames, data, '; '.join(uniq[:6]) or None


if __name__ == '__main__':
    cmd, film = sys.argv[1], json.load(open(sys.argv[2]))
    if cmd == 'module':
        print(module(film), end='')
    elif cmd == 'data':
        print(json.dumps(run(film, [])[1]))
    elif cmd == 'look':
        import look
        at = [float(x) for x in sys.argv[sys.argv.index('--at') + 1].split(',')] if '--at' in sys.argv else None
        beats = sys.argv[sys.argv.index('--beats') + 1].split(',') if '--beats' in sys.argv else None
        per = int(sys.argv[sys.argv.index('--per') + 1]) if '--per' in sys.argv else 6
        look.look(film, sys.argv[3], at, beats, per)
