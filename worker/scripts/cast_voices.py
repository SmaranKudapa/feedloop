#!/usr/bin/env python3
"""
Records a character voice for Ithihasa in five moods (the way the comic channels cast their actors, scripts/toon/voice.py): Qwen3-TTS VoiceDesign
performs all moods in ONE take, so it stays one throat, and the take is cut where the words say so. Several takes are made; the one with the right words,
the right pitch, the most acting, the most human sound and the most equal throat is kept. A recording is never changed
afterwards (no pitch, no throat, no whisper, no echo): a voice that comes out too high or strange is recorded again with better words.

  python3 cast_voices.py <voice> [assets/voices/cast]        voice: a key of ithihasa/voices.json
"""
import json, os, sys
import numpy as np
import soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, 'toon')]
from human import Human  # noqa: E402
from tts_moo import SR, fit, trim  # noqa: E402
from voice import pitch, split  # noqa: E402

LINES = {'angry': 'No! I said no! Get out of my sight, all of you, now!', 'sad': 'He is gone. I held his hand, and there was nothing I could do.', 'happy': 'Ha ha! You did it! Oh, come here! I knew you could do it!',
         'afraid': 'Wait. What is that? No, no, please! Stay away from me!'}
TAKES = int(os.environ.get('TAKES', 6))


def main():
    import torch
    from qwen_tts import Qwen3TTSModel
    from faster_whisper import WhisperModel
    key, out = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '../assets/voices/cast')
    J = json.load(open(os.path.join(HERE, '../ithihasa/voices.json'), encoding='utf-8'))
    if key in J.get('approved', []) and not os.environ.get('AGAIN'):
        raise SystemExit(f'{key}: the owner likes this voice as it is (approved in voices.json). It is not recorded again.')
    v, moods = J['voices'][key], [m for m in J['moods'] if m != 'quiet' and m in os.environ.get('MOODS', m).split(',')]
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
    human = Human(); best = None
    for k in range(TAKES):
        torch.manual_seed(101 * (k + 1) + sum(map(ord, key)))
        w, sr = m.generate_voice_design(text=text, language='English', instruct=how, max_new_tokens=720)  # about a minute at most: some takes never end by themselves
        a = trim(np.asarray(w[0], np.float32).squeeze())
        seg = list(ear.transcribe(to16(a), word_timestamps=True, initial_prompt=text, condition_on_previous_text=False)[0])
        heard = [(x.word.strip(), float(x.start), float(x.end)) for q in seg for x in q.words]
        if len(heard) < min(20, len(text.split()) * .6):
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
            E = [who(c) for c in clips.values()]; like = float(np.mean([E[0] @ e for e in E[1:]])) if len(E) > 1 else 1.
        real = human(clips['calm'], SR) or 0
        score = real * .5 + same * 2 + min(5, act) * .06 + like * 1.2 - min(4, wrong * 6) + min(.3, (max(lv) / (min(lv) + 1e-6) - 1) * .05)
        print(f'take {k}: words {same:.2f}, calm {hz:.0f} Hz (wants {lo}-{hi}), acting {act:.1f}, one throat {like:.2f}, human {real:.1f} -> {score:.2f}', flush=True)
        if best is None or score > best[0]:
            best = (score, clips, dict(words=round(same, 2), hz=round(hz), acting=round(act, 1), like=round(like, 2), human=round(real, 2), take=k))
    if best is None:
        raise SystemExit('no usable take')
    d = os.path.join(out, key); os.makedirs(d, exist_ok=True)
    for mo, c in best[1].items():
        i = np.where(np.abs(c) > .015 * np.abs(c).max())[0]; c = c[max(0, i[0] - 1200):i[-1] + 2400]; sf.write(f'{d}/{mo}.wav', (c / np.abs(c).max() * .8).astype(np.float32), SR, subtype='PCM_16')
    json.dump(best[2], open(f'{d}/take.json', 'w')); print('KEPT', key, best[2])


if __name__ == '__main__':
    main()
