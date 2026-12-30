#!/usr/bin/env python3
"""
From the recording made in Roblox Studio to the finished Short.

  finish.py join out.mp4 dur clip.mp4@0 clip2.mp4@13.8 ...   joins Studio recordings; @ = the skit's second each one was started at
  finish.py cut film.json take.mp4 voices_dir out_dir         sound, music, captions, code cards -> video.mp4, thumb.png, report.json
"""
import json, os, re, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 30
ff = lambda a: subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', *a], check=True)


def small(f, w=364, h=280):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vf', f'fps={FPS},scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(p, 'u1').reshape(-1, h, w).astype('i2')


def join(out, dur, clips):
    """Each clip begins with the picture held somewhere else for about a second, then jumps to its start: that jump is second @."""
    P = []
    for i, (f, at) in enumerate(clips):
        x = small(f); d = np.abs(np.diff(x, axis=0)).mean((1, 2)); still = [j for j in range(12, min(120, len(d))) if d[j] > 9 and d[j - 10:j].max() < 1]; k = still[0] if still else 12 + int(np.argmax(d[12:120])); assert d[k] > 9, f'{f}: the moment it starts playing was not found (hold At at a different shot for a second, then Go)'
        first = k + 1; idle = [j for j in range(first + 6, len(x) - 1) if d[j - 6:j + 1].max() < .02]
        P.append(dict(f=f, at=at, x=x, first=first, n=len(x) - first)); print(f'{os.path.basename(f)}: starts at frame {first}, {(len(x) - first) / FPS:.1f} s of the skit, longest freeze {longest(d[first:]) / FPS:.2f} s')
    parts, frm = [], 0
    for i, c in enumerate(P):
        a = c['first'] + frm; b = len(c['x']) - 1
        if i + 1 < len(P):  # leave this clip where it looks most like the next one
            e = P[i + 1]; lag = round((e['at'] - c['at']) * FPS); best = None
            for j in range(2, min(e['n'] - 1, c['n'] - lag - 1, 60)):
                for s in range(-4, 5):
                    u = c['first'] + lag + j + s
                    if a < u < len(c['x']):
                        v = float(np.abs(c['x'][u] - e['x'][e['first'] + j]).mean()); best = min(best, (v, u, j)) if best else (v, u, j)
            assert best and best[0] < 12, f'the recordings don\'t overlap (closest match {best}): start each one about 1.5 s before the last one ends'
            b, frm = best[1], best[2] + 1; print(f'joined at {(b - c["first"]) / FPS + c["at"]:.2f} s, difference {best[0]:.1f}')
        parts.append((i, a, b))
    fc = ';'.join(f"[{i}:v]fps={FPS},select='between(n,{a},{b})',setpts=N/{FPS}/TB,scale=1080:-2:flags=lanczos,setsar=1[p{k}]" for k, (i, a, b) in enumerate(parts)) + ';' + ''.join(f'[p{k}]' for k in range(len(parts))) + f'concat=n={len(parts)}[v]'
    ff([*sum((['-i', c['f']] for c in P), []), '-filter_complex', fc, '-map', '[v]', '-t', str(dur), '-an', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out])
    got = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out], capture_output=True, text=True).stdout); assert got > dur - .25, f'the joined recording is only {got:.1f} of {dur} s long: record the end again'
    y = small(out); d = np.abs(np.diff(y, axis=0)).mean((1, 2)); print(json.dumps({'ok': True, 'seconds': round(got, 2), 'longest_freeze': round(longest(d) / FPS, 2), 'white': bool((y.mean((1, 2)) > 246).any())}))


def longest(d):
    m = c = 0
    for v in d: c = c + 1 if v < .05 else 0; m = max(m, c)
    return m


def chunks(l):
    """The caption of a line, a few words at a time, each when it is said."""
    w = l['text'].split(); T = l.get('words') or []; dur = l['to'] - l['from']; n = len(w)
    t = [l['from'] + (T[i] if len(T) == n else dur * sum(len(x) + 1 for x in w[:i]) / max(1, sum(len(x) + 1 for x in w))) for i in range(n)]; out, a = [], 0
    for i in range(1, n + 1):
        said = ' '.join(w[a:i])
        if i == n or len(said) + 1 + len(w[i]) > 34 or (re.search(r'[.?!]$', w[i - 1]) and i - a > 1) or (w[i - 1].endswith(',') and len(said) > 12 and n - i > 2):
            out.append((said, t[a])); a = i
    if len(out) > 1 and len(out[-1][0].split()) == 1 and len(out[-2][0]) + len(out[-1][0]) < 46 and not re.search(r'[.?!]$', out[-2][0]): out[-2:] = [(out[-2][0] + ' ' + out[-1][0], out[-2][1])]
    return [(re.sub(r'[.,!]+$', '', s) if not s.endswith('...') else s, t0, out[k + 1][1] if k + 1 < len(out) else l['to'] + .18) for k, (s, t0) in enumerate(out)]


def cut(film, take, voices, out):
    from PIL import Image, ImageDraw, ImageFont
    import soundfile as sf
    import skit, sound
    os.makedirs(out, exist_ok=True); D = film['dur']; F = lambda z: ImageFont.truetype(f'{HERE}/caption.ttf', z); M = lambda z: ImageFont.truetype(f'{HERE}/mono.ttf', z)
    data = film.get('data') or skit.run(film, [])[1]
    # ---- sound
    k = sound.Kit(D); real = {f[5:-4]: sf.read(f'{voices}/{f}')[0] for f in os.listdir(voices) if f.startswith('real_')}
    unknown = [n for t, n, g, a in data['sfx'] if t < D and not sound.play(k, t, n, g, a if isinstance(a, (int, float)) else None, real)]
    q = [(a, b, 0 if x is None else x) for a, b, x in data['music']]; sound.music(k, q, film.get('tune', 'bounce'))
    for l in film['lines']:
        f = f'{voices}/{l["id"]}.wav'
        if os.path.exists(f): k.add(sf.read(f)[0], l['from'], 1, k.v)
    a, bed = sound.mix(k); sf.write(f'{out}/mix.wav', a, sound.SR); rms = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-6)
    over = {l['id']: round(float(rms(k.v[int(l['from'] * sound.SR):int(l['to'] * sound.SR)] * 1.15) - rms(bed[int(l['from'] * sound.SR):int(l['to'] * sound.SR)])), 1) for l in film['lines']}
    # ---- pictures over the black: title, code cards, captions
    O, n = [], 0
    def save(im, a, b):
        nonlocal n; f = f'{out}/o{n}.png'; im.save(f); O.append((f, a, b)); n += 1
    blank = lambda: Image.new('RGBA', (1080, 1920), (0, 0, 0, 0))
    first = min([c[0] for c in data['cards']] or [D]); t = film['title'].split('\n'); z = 84
    while max(F(z).getlength(x) for x in t) > 960: z -= 2
    im = blank(); d = ImageDraw.Draw(im); [d.text((540, 330 + (i - (len(t) - 1) / 2) * z * 1.2), x, font=F(z), fill='white', anchor='mm') for i, x in enumerate(t)]; save(im, 0, min(D, max(3, first - .1)))
    for a0, b0, code, tag in data['cards']:
        im = blank(); d = ImageDraw.Draw(im); z = 50
        while M(z).getlength(code) > 900: z -= 1
        w = M(z).getlength(code); d.rounded_rectangle((540 - w / 2 - 44, 345, 540 + w / 2 + 44, 455), 24, fill='white'); d.text((540, 400), code, font=M(z), fill=(20, 22, 30), anchor='mm'); d.text((540, 300), tag, font=F(40), fill=(170, 174, 184), anchor='mm'); save(im, a0, b0)
    for l in film['lines']:
        for s, a0, b0 in chunks(l):
            w, rows = s.split(), ['']
            for x in w: rows[-1:] = [(rows[-1] + ' ' + x).strip()] if len(rows[-1]) + len(x) < 24 or not rows[-1] else [rows[-1], x]
            if len(rows) == 2 and len(rows[1]) < 6: j = len(w) // 2 + 1; rows = [' '.join(w[:j]), ' '.join(w[j:])]
            im = blank(); d = ImageDraw.Draw(im); [d.text((540, 1500 + i * 79), x, font=F(66), fill=(255, 226, 70) if l['who'] == 'n' else (110, 175, 255), anchor='mm') for i, x in enumerate(rows)]; save(im, a0, min(b0, next((m['from'] for m in film['lines'] if m['from'] > l['from']), D)))
    fc, last = '[0:v]scale=1080:-2:flags=lanczos,setsar=1,pad=1080:1920:0:(oh-ih)/2+10:black[v0]', 'v0'
    for i, (f, a0, b0) in enumerate(O): fc += f";[{last}][{i + 1}:v]overlay=0:0:enable='between(t,{a0:.3f},{b0 - .001:.3f})'[v{i + 1}]"; last = f'v{i + 1}'
    ff(['-i', take, *sum((['-i', f] for f, _, _ in O), []), '-i', f'{out}/mix.wav', '-filter_complex', fc + f';[{len(O) + 1}:a]loudnorm=I=-15:TP=-1.5[a]', '-map', f'[{last}]', '-map', '[a]', '-t', str(D), '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', f'{out}/video.mp4'])
    ff(['-ss', str(film.get('thumb') or min(1.5, D / 2)), '-i', f'{out}/video.mp4', '-frames:v', '1', f'{out}/thumb.png']); [os.unlink(f) for f, _, _ in O]
    y = small(take); dd = np.abs(np.diff(y, axis=0)).mean((1, 2)); json.dump({'voice_over_sound_db': over, 'unknown_sounds': unknown, 'longest_freeze': longest(dd) / FPS, 'white': bool((y.mean((1, 2)) > 246).any()), 'seconds': len(y) / FPS, 'end': D}, open(f'{out}/report.json', 'w'))


if __name__ == '__main__':
    if sys.argv[1] == 'join': join(sys.argv[2], float(sys.argv[3]), [(c.rsplit('@', 1)[0], float(c.rsplit('@', 1)[1])) for c in sys.argv[4:]])
    else: cut(json.load(open(sys.argv[2])), *sys.argv[3:6])
