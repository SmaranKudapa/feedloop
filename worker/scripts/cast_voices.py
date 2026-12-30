#!/usr/bin/env python3
"""
Records a character voice for Ithihasa in six moods (five acted, the whisper made from the calm one) (the way the comic channels cast their actors, scripts/toon/voice.py): Qwen3-TTS VoiceDesign
performs all moods in ONE take, so it stays one throat, and the take is cut where the words say so. Several takes are made; the one with the right words,
the right pitch, the most acting and the most equal throat is kept.

  python3 cast_voices.py <voice> [assets/voices/cast]        voice: a key of ithihasa/voices.json
"""
import json, os, sys
import numpy as np
import soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, 'toon')]
from tts_moo import SR, fit, trim  # noqa: E402
from voice import pitch, split  # noqa: E402

LINES = {'angry': 'No! I said no! Get out of my sight, all of you, now!', 'sad': 'He is gone. I held his hand, and there was nothing I could do.', 'happy': 'Ha ha! You did it! Oh, come here! I knew you could do it!',
         'afraid': 'Wait. What is that? No, no, please! Stay away from me!'}
TAKES = int(os.environ.get('TAKES', 6))


def whisper(a, sr, order=26):
    """The same mouth without the vocal cords. The model never really whispers when asked, so the calm recording is turned into one: every 25 ms the shape
    of the mouth (LPC) is kept and the buzz is replaced by breath. VoxCPM2 then whispers like it, every word clear."""
    from scipy.linalg import solve_toeplitz
    from scipy.signal import butter, lfilter, sosfilt
    a = sosfilt(butter(2, 150, 'hp', fs=sr, output='sos'), a)
    n = int(.025 * sr); h = n // 2; w = np.hanning(n); o = np.zeros(len(a) + n); r = np.random.default_rng(3); pre = np.append(a[0], a[1:] - .97 * a[:-1])
    for i in range(0, len(a) - n, h):
        x = pre[i:i + n] * w; e = np.sqrt((a[i:i + n] ** 2).mean()); c = np.correlate(x, x, 'full')[n - 1:n + order]
        if c[0] < 1e-9:
            continue
        c[0] *= 1.0005; k = solve_toeplitz(c[:-1], c[1:]); y = lfilter([1], np.append(1, -k), r.normal(size=n + 200))[200:]
        o[i:i + n] += y / (np.sqrt((y ** 2).mean()) + 1e-9) * w * e
    o = o[:len(a)]
    return (o / np.abs(o).max() * .7).astype(np.float32)


def lower(a, k):
    """The same voice from a bigger body: k = 0.8 is a fifth deeper throat. For men the model speaks too high for (it raises them when they act)."""
    import subprocess, tempfile
    d = tempfile.mkdtemp(); sf.write(f'{d}/a.wav', a, SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{d}/a.wav', '-af', f'rubberband=pitch={k:.3f}:pitchq=quality:formant=shifted', '-ar', str(SR), f'{d}/b.wav'], check=True)
    return sf.read(f'{d}/b.wav', dtype='float32')[0]


def main():
    import torch
    from qwen_tts import Qwen3TTSModel
    from faster_whisper import WhisperModel
    key, out = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '../assets/voices/cast')
    J = json.load(open(os.path.join(HERE, '../ithihasa/voices.json'), encoding='utf-8'))
    v, moods = J['voices'][key], [m for m in J['moods'] if m != 'whisper']
    texts = [v['calm'] if m == 'calm' else LINES[m] for m in moods]
    text = ' '.join(texts)
    how = v['design'] + ' A great film actor, one person, the same voice throughout, separate lines with a clear pause after each one. ' + ' '.join(f"Line {i + 1} is {J['moods'][m] or 'calm and natural'}." for i, m in enumerate(moods))
    m = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign', device_map='cpu', dtype=torch.bfloat16)
    ear = WhisperModel('small.en', device='cpu', compute_type='int8')
    try:
        from speechbrain.inference.speaker import EncoderClassifier
        spk = EncoderClassifier.from_hparams(source='speechbrain/spkrec-ecapa-voxceleb', savedir='/tmp/ecapa')
    except Exception as e:
        print('no speaker model:', e, flush=True); spk = None
    to16 = lambda a: np.interp(np.arange(0, len(a) / SR, 1 / 16000), np.arange(len(a)) / SR, a).astype(np.float32)

    def who(a):
        with torch.no_grad():
            e = spk.encode_batch(torch.from_numpy(to16(a)).unsqueeze(0)).squeeze().numpy()
        return e / np.linalg.norm(e)
    best = None
    for k in range(TAKES):
        torch.manual_seed(101 * (k + 1) + sum(map(ord, key)))
        w, sr = m.generate_voice_design(text=text, language='English', instruct=how, max_new_tokens=720)  # about a minute at most: some takes never end by themselves
        a = trim(np.asarray(w[0], np.float32).squeeze())
        seg = list(ear.transcribe(to16(a), word_timestamps=True, initial_prompt=text, condition_on_previous_text=False)[0])
        heard = [(x.word.strip(), float(x.start), float(x.end)) for q in seg for x in q.words]
        if len(heard) < 20:
            print(k, 'too few words', len(heard), flush=True); continue
        words, same = fit(text, heard)
        parts = split(a, words, [len(t.split()) for t in texts])
        clips = {mo: p[0] for mo, p in zip(moods, parts)}
        if min(len(c) for c in clips.values()) < SR * 1.2:
            print(k, 'a mood is too short', flush=True); continue
        hz, act = pitch(clips['calm'])[0], float(np.mean([pitch(c)[1] for c in clips.values()]))
        lo, hi = v['hz']; wrong = max(0, hz / hi - 1, lo / max(hz, 1) - 1)
        lv = [float(np.sqrt((c ** 2).mean())) for c in clips.values()]
        like = 1.0
        if spk is not None:
            E = [who(c) for c in clips.values()]; like = float(np.mean([E[0] @ e for e in E[1:]]))
        score = same * 2 + min(5, act) * .06 + like * 1.2 - min(4, wrong * 6) + min(.3, (max(lv) / (min(lv) + 1e-6) - 1) * .05)
        print(f'take {k}: words {same:.2f}, calm {hz:.0f} Hz (wants {lo}-{hi}), acting {act:.1f}, one throat {like:.2f} -> {score:.2f}', flush=True)
        if best is None or score > best[0]:
            best = (score, clips, dict(words=round(same, 2), hz=round(hz), acting=round(act, 1), like=round(like, 2), take=k))
    if best is None:
        raise SystemExit('no usable take')
    d = os.path.join(out, key); os.makedirs(d, exist_ok=True)
    hi = v['hz'][1]
    if best[2]['hz'] > hi:  # every mood by the same amount, never more than about five half tones
        k = max(.74, hi * .93 / best[2]['hz']); best[1].update({mo: lower(c, k) for mo, c in best[1].items()}); best[2].update(lowered=round(k, 2), hz=round(pitch(best[1]['calm'])[0]))
    best[1]['whisper'] = whisper(best[1]['calm'], SR)
    for mo, c in best[1].items():
        i = np.where(np.abs(c) > .015 * np.abs(c).max())[0]; c = c[max(0, i[0] - 1200):i[-1] + 2400]; sf.write(f'{d}/{mo}.wav', (c / np.abs(c).max() * .8).astype(np.float32), SR, subtype='PCM_16')
    json.dump(best[2], open(f'{d}/take.json', 'w')); print('KEPT', key, best[2])


if __name__ == '__main__':
    main()
