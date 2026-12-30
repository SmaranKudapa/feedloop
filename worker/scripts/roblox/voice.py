#!/usr/bin/env python3
"""
The owner's cloned voice for a skit: Qwen3-TTS 1.7B Base (Apache 2.0), cloned from the recordings he made for this on Dec 30 2026, each with its
words, so it copies how he says things and not only his timbre. Diggy is his normal voice, Nooby is the same voice, pitched up.
Runs in Moo News' Python (qwen-tts, faster-whisper), with praat-parselmouth, scipy and librosa added.

  python3 voice.py job.json out_dir
job.json = { "voices": "diggy-voices.tar", "lines": [{ "id", "who": "n"|"d", "text", "tone" }] }

The recordings are his real voice, so they are never in this (public) repo: the worker brings them from Supabase's private storage.
Writes out_dir/<id>.wav (48 kHz) and voice.json { id: { dur, words: [t..], match, like, heard } }.

"Too deep and lifeless" (owner, Dec 30 2026, about the first clone): a take is chosen by its words, how much it sounds like him AND how much its melody
moves compared with his own recording of that mood. What is still missing is given back: his pitch, his range, his brightness. Never squash the
loud and soft parts: that was half of the lifelessness.
"""
import difflib, json, os, re, subprocess, sys, tarfile, time, warnings
import numpy as np
import soundfile as sf
warnings.filterwarnings('ignore')
HERE = os.path.dirname(os.path.abspath(__file__))
SR, TAKES = 48000, 6
REF = {'d': {'explain': 'm1', 'calm': 'm1', 'hyped': 'm2', 'deadpan': 'm3', 'annoyed': 'm3'}, 'n': {'confused': 'm5', 'worried': 'm5', 'hyped': 'm6', 'panic': 'm7', 'sneaky': 'm8', 'proud': 'm6'}}
SAID = {
    'm1': "So here's the thing about scripts in Roblox Studio. They run from the top to the bottom, one line at a time. If one line breaks, everything under it just stops, and that's usually why your game does nothing.",
    'm2': "Okay, this is my favorite part. We take one tiny part, we give it a script, and now the whole map is launching people into space! Look at that! That took five lines of code, and it already feels like a real game!",
    'm3': "I told you not to touch that button. I put a sign on it. I put two signs on it. And you looked right at both of them, walked over there, and pressed it anyway. So yes, this one is your fault.",
    'm5': "Bro, why is my house floating? I built it on the ground like an hour ago, I came back with a sandwich, and now it's way up there. Is that normal? How do I even get inside? My sandwich is in there!",
    'm6': "Yo, no way, it actually works! I pressed play, and the door opened, and the light turned on, and nobody exploded! I'm a genius! I'm gonna make a hundred games and they're all gonna have this exact door!",
    'm7': "Wait, wait, wait, why is it shaking? Turn it off! Diggy, turn it off, it's going to fall on me! I take it back, I don't want to learn scripting, I want to go home, please press the other button!",
    'm8': "So what you're saying is, if nobody checks the number, I could just ask for a million coins. Interesting. Very interesting. I'm only asking for a friend, by the way. His name is also Nooby. Don't worry about it."}
REAL = {'what': 'x1', 'what2': 'x2', 'huh': 'x3', 'ow': 'x4', 'oof': 'x5', 'scream': 'x6', 'laugh': 'x7', 'yes': 'x8'}
SAY = {'LocalScript': 'Local Script', 'CFrame': 'C Frame', 'GUI': 'G U I', 'UI': 'U I', 'NPC': 'N P C', 'ID': 'I D', 'task.wait': 'task dot wait', 'Luau': 'Loo ow', 'pcall': 'P call', 'BrickColor': 'brick color'}


def spoken(t):
    for a, b in SAY.items(): t = re.sub(rf'(?<!\w){re.escape(a)}(?!\w)', b, t)
    t = re.sub(r'(?<=[a-z])(?=[A-Z])', ' ', t); return re.sub(r'\s+', ' ', t.replace('()', '').replace('_', ' ')).strip()


def unpack(tar, to):
    os.makedirs(to, exist_ok=True)
    with tarfile.open(tar) as f: f.extractall(to, filter='data')


def spectrum(x, sr):
    from scipy.signal import welch
    f, p = welch(x, sr, nperseg=2048); c = 1000 * 2.0 ** np.arange(-3, 3.34, 1 / 3); return c, np.array([10 * np.log10(p[(f >= q / 1.19) & (f < q * 1.19)].mean() + 1e-14) for q in c])


def melody(x, sr):
    """Median pitch (Hz) and how far it moves (semitones), octave slips left out."""
    import librosa
    y = librosa.resample(x.astype(np.float32), orig_sr=sr, target_sr=16000); f, v, _ = librosa.pyin(y, fmin=70, fmax=420, sr=16000); f = f[v & np.isfinite(f)]
    if len(f) < 8: return 0, 0
    m = np.median(f); f = f[(f > m * .6) & (f < m * 1.8)]; return float(np.median(f)), float(np.std(np.log2(f)) * 12)


def polish(a, sr, out, pitch=None, rng=1.0, like=None, up=1.0, tempo=1.0):
    """pitch = the median it should get, rng = how much wider the melody, like = his own spectrum to match, up = Nooby's lift."""
    import parselmouth
    from parselmouth.praat import call
    from scipy.signal import firwin2, fftconvolve
    a = a / (np.abs(a).max() + 1e-9) * .8
    if pitch: a = call(parselmouth.Sound(a.astype(np.float64), sr), 'Change gender', 70, 420, up ** .55, pitch * up, rng, 1 / tempo).values[0]
    if like is not None:
        c, h = like; _, m = spectrum(a, sr); g = np.clip((h - h[4:14].mean()) - (m - m[4:14].mean()), -5, 7); k = c < sr / 2 * .92; f = np.r_[0, c[k], sr / 2]; a = fftconvolve(a, firwin2(513, f, 10 ** (np.r_[g[k][0], g[k], g[k][-1]] / 20), fs=sr), 'same')
    sf.write(out + '.raw.wav', a / (np.abs(a).max() + 1e-9) * .8, sr); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', out + '.raw.wav', '-af', 'highpass=f=70,aresample=resampler=soxr', '-ar', str(SR), '-ac', '1', out], check=True); os.unlink(out + '.raw.wav')
    x, _ = sf.read(out); r = np.sqrt((x[np.abs(x) > .02 * np.abs(x).max()] ** 2).mean()); x = x * .125 / r; p = np.abs(x) > .7; x[p] = np.sign(x[p]) * (.7 + .28 * np.tanh((np.abs(x[p]) - .7) / .28)); x[:240] *= np.linspace(0, 1, 240); x[-960:] *= np.linspace(1, 0, 960); sf.write(out, x, SR); return x


def lift(a, sr):
    m = melody(a, sr)[0]; return (m or 180, 1.0, None, 1.27)


def cut(a, sr, db=35):
    n = sr // 100; e = np.array([np.sqrt((a[i:i + n] ** 2).mean()) for i in range(0, len(a) - n, n)]); k = np.where(e > e.max() * 10 ** (-db / 20))[0]; return a[max(0, k[0] - 2) * n:min(len(e), k[-1] + 4) * n]


def main():
    job, out = json.load(open(sys.argv[1])), sys.argv[2]; os.makedirs(out, exist_ok=True); ref = f'{out}/ref'
    unpack(job['voices'], ref)
    for name, x in REAL.items():  # his real reactions, as Nooby
        a, sr = sf.read(f'{ref}/{x}.flac'); polish(cut(a, sr, 24), sr, f'{out}/real_{name}.wav', *lift(cut(a, sr, 24), sr))
    todo = [l for l in job['lines'] if not str(l.get('tone', '')).startswith('real:')]; res = {}
    for l in job['lines']:
        t = str(l.get('tone', ''))
        if t.startswith('real:') and t[5:] in REAL:
            a, sr = sf.read(f'{out}/real_{t[5:]}.wav'); sf.write(f'{out}/{l["id"]}.wav', a, sr); res[l['id']] = {'dur': len(a) / sr, 'words': [0], 'match': 1, 'heard': l['text']}
        elif t.startswith('real:'): todo.append({**l, 'tone': 'confused'})
    if todo:
        import torch, librosa
        from qwen_tts import Qwen3TTSModel
        from faster_whisper import WhisperModel
        # full precision is much faster where the processor has no bfloat16, but needs 8 GB
        cpu = open('/proc/cpuinfo').read() if os.path.exists('/proc/cpuinfo') else ''; dtype = torch.float32 if not re.search(r'avx512_bf16|amx_bf16', cpu) and os.sysconf('SC_PAGE_SIZE') * os.sysconf('SC_PHYS_PAGES') > 14e9 else torch.bfloat16
        torch.set_num_threads(os.cpu_count() or 2); m = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-Base', device_map='cpu', dtype=dtype); ears = WhisperModel('small.en', device='cpu', compute_type='int8')
        norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower()); emb = lambda x, sr: (lambda e: e / np.linalg.norm(e))(m.model.extract_speaker_embedding(librosa.resample(x.astype(np.float32), orig_sr=sr, target_sr=24000), 24000).float().numpy().ravel())
        his = {r: sf.read(f'{ref}/{r}.flac') for r in SAID}; him = np.mean([emb(*his[r]) for r in SAID if r != 'm7'], 0); him /= np.linalg.norm(him); now = None
        for l in sorted(todo, key=lambda l: REF[l['who']].get(l.get('tone'), '')):
            base = REF[l['who']]; r = base.get(l.get('tone')) or list(base.values())[0]
            if r != now: prompt = m.create_voice_clone_prompt(ref_audio=f'{ref}/{r}.flac', ref_text=SAID[r]); hm, hs = melody(*his[r]); like = spectrum(*his[r]); now = r
            want, t0 = spoken(l['text']), time.time(); best, n = None, len(want.split())
            for s in range(TAKES + 4):
                if best and (s >= 2 and best[0] > 1.8 or s >= TAKES and best[0] > 1.2): break  # 1.95 is about as good as it gets
                torch.manual_seed(s * 13 + sum(map(ord, l['id'] + want))); w, sr = m.generate_voice_clone(text=want, language='English', voice_clone_prompt=prompt, temperature=.9 + .1 * (s % 3)); x = np.asarray(w[0], dtype=np.float32).squeeze()
                if len(x) < sr * .25: continue
                x = cut(x, sr); y = librosa.resample(x, orig_sr=sr, target_sr=16000); heard = ' '.join(q.text for q in ears.transcribe(y, language='en')[0]).strip(); ok = difflib.SequenceMatcher(None, norm(want), norm(heard)).ratio(); sim = float(emb(x, sr) @ him); p, sd = melody(x, sr); rate = n / (len(x) / sr)
                score = (ok - .5) * 2 + sim * .6 + min(sd / hs, 1.15) * .35 - abs(np.log2(max(p, 60) / hm)) * .35 - (0 if 1.7 < rate < 5.4 else .2) - (.8 if ok < .86 else 0)
                if best is None or score > best[0]: best = (score, x, p, sd, ok, heard, sim)
            _, x, p, sd, ok, heard, sim = best; o = f'{out}/{l["id"]}.wav'; n0 = l['who'] == 'n'
            # his own pitch for this mood (at most two semitones away from the take), and his range
            goal = float(np.clip(hm, p / 1.12, p * 1.12)) if p else 0; a = polish(x, sr, o, goal or None, float(np.clip(hs / max(sd, .8), 1, 1.45)), like, float(np.clip(212 / max(goal, 1), 1.18, 1.38)) if n0 else 1.0, 1.05 if n0 else 1.0)
            words = [float(q.start) for z in ears.transcribe(librosa.resample(a, orig_sr=SR, target_sr=16000).astype(np.float32), language='en', word_timestamps=True)[0] for q in z.words]
            res[l['id']] = {'dur': round(len(a) / SR, 3), 'words': [round(q, 3) for q in words], 'match': round(ok, 3), 'like': round(sim, 3), 'heard': heard}; print(l['id'], f'{len(a) / SR:.2f}s match {ok:.2f} like him {sim:.2f} pitch {p:.0f}->{goal:.0f} (his {hm:.0f}) moves {sd:.1f} (his {hs:.1f}) score {best[0]:.2f}, {s + 1} tries, {time.time() - t0:.0f} s', heard, file=sys.stderr, flush=True)
    json.dump(res, open(f'{out}/voice.json', 'w')); print(json.dumps(res)); subprocess.run(['rm', '-rf', ref])


if __name__ == '__main__': main()
