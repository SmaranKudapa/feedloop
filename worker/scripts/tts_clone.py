#!/usr/bin/env python3
"""
Guru Tales narration in a CLONED voice: Chatterbox TTS (MIT, Resemble AI, https://github.com/resemble-ai/chatterbox)
speaking in the voice of a short reference recording (zero-shot, no training). Same job / output as tts.py:

  python3 tts_clone.py job.json out_dir

job.json = tts.py's job + { "ref": ".../storyteller.wav", "exaggeration": 0.55, "cfg": 0.45, "say": {...} }
Chatterbox Turbo only reads English, so Sanskrit names in English beats are respelled first (respell.py, from
job.names / job.say): "Lanka" is read as "Lunkaa", "Ram" as "Raam". Captions and word times keep the original words.
Hindi verse beats (lang "hi") are spoken by Kokoro (job.model / job.voices / job.verse_voice), or in the cloned
voice by Chatterbox Multilingual when job.verse_voice is "clone".
A beat with its own "voice" (a female character's line, e.g. "hf_beta") is spoken by that Kokoro voice with the
names in Hindi phonemes, its loudness matched to the narrator.

Writes out_dir/narration.wav (24 kHz mono) and prints { "total": s, "beats": [ { "start", "dur", "words" } ] }.
Word times are estimated from each word's length inside the spoken part of the beat.
"""
import json, os, re, sys, time
import numpy as np
import soundfile as sf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from respell import speakable  # noqa: E402
from tts import kokoro_line, match_levels  # noqa: E402

SR = 24000
PUNCT_PAUSE = {',': 0.6, ';': 0.8, ':': 0.8, '.': 1.4, '!': 1.4, '?': 1.4, '…': 1.4, '—': 0.8, '॥': 1.6, '।': 1.2}


def resample(a, sr):
    if sr == SR:
        return a.astype(np.float32)
    n = int(round(len(a) * SR / sr))
    return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)


def trim(a, thr=0.012):
    env = np.abs(a)
    idx = np.where(env > thr * (env.max() or 1))[0]
    if not len(idx):
        return a
    pad = int(0.06 * SR)
    return a[max(0, idx[0] - pad): min(len(a), idx[-1] + pad)]


def main():
    job = json.load(open(sys.argv[1], encoding='utf-8'))
    out = sys.argv[2]
    import torch
    torch.set_num_threads(max(1, torch.get_num_threads()))
    t_load = time.time()
    turbo = job.get('engine', 'turbo') == 'turbo'
    if turbo:  # Chatterbox Turbo (350M, one-step decoder): several times faster on a CPU
        from chatterbox.tts_turbo import ChatterboxTurboTTS
        model = ChatterboxTurboTTS.from_pretrained(device='cpu')
        model.prepare_conditionals(job['ref'])
    else:
        from chatterbox.tts import ChatterboxTTS
        model = ChatterboxTTS.from_pretrained(device='cpu')
        model.prepare_conditionals(job['ref'], exaggeration=float(job.get('exaggeration', 0.55)))
    print(f'loaded in {time.time() - t_load:.0f}s', file=sys.stderr, flush=True)
    kokoro = None
    mtl = None
    names, say, joined = job.get('names') or {}, job.get('say') or {}, bool(job.get('joined', True))
    lead, gap, tail = float(job.get('lead', 0.35)), float(job.get('gap', 0.4)), float(job.get('tail', 1.4))
    track = [np.zeros(int(SR * lead), dtype=np.float32)]
    t = lead
    beats, parts = [], []
    for i, b in enumerate(job['beats']):
        text = (b.get('text') or '').strip()
        hi = b.get('lang') == 'hi'
        if not text:
            dur = max(1.2, float(b.get('pause') or 1.5))
            track.append(np.zeros(int(SR * dur), dtype=np.float32))
            beats.append({'start': t, 'dur': dur, 'words': []})
            t += dur
            continue
        t0 = time.time()
        if hi and job.get('verse_voice') == 'clone':
            if mtl is None:
                from chatterbox.mtl_tts import ChatterboxMultilingualTTS
                mtl = ChatterboxMultilingualTTS.from_pretrained(device='cpu')
                mtl.prepare_conditionals(job['ref'], exaggeration=float(job.get('exaggeration', 0.55)))
            wav = mtl.generate(text, language_id='hi', exaggeration=float(job.get('exaggeration', 0.55)), cfg_weight=float(job.get('verse_cfg', 0.3)))
            audio = resample(wav.squeeze(0).cpu().numpy(), mtl.sr)
        elif b.get('voice'):
            if kokoro is None:
                from kokoro_onnx import Kokoro
                kokoro = Kokoro(job['model'], job['voices'])
            audio, _ = kokoro_line(kokoro, text, 'en-us', b['voice'], float(job.get('voice_speed', 0.92)), {k.lower(): v for k, v in names.items()})
        elif hi:
            if kokoro is None:
                from kokoro_onnx import Kokoro
                kokoro = Kokoro(job['model'], job['voices'])
            audio, sr = kokoro.create(text, voice=job.get('verse_voice', 'hm_omega'), speed=0.85, lang='hi')
            audio = resample(np.asarray(audio, dtype=np.float32), sr)
        else:
            spoken = speakable(text, names, say, joined)
            wav = model.generate(spoken) if turbo else model.generate(spoken, exaggeration=float(job.get('exaggeration', 0.55)), cfg_weight=float(job.get('cfg', 0.45)))
            audio = resample(wav.squeeze(0).cpu().numpy(), model.sr)
        audio = trim(audio)
        print(f'beat {i + 1}/{len(job["beats"])}: {len(audio) / SR:.1f}s of speech in {time.time() - t0:.0f}s', file=sys.stderr, flush=True)
        words = text.split()
        said = words if hi or b.get('voice') else speakable(text, names, say, joined).split()  # same word count: a respelling has no spaces
        if len(said) != len(words):
            said = words
        weights = [max(1, len(re.sub(r"[^\wऀ-ॿ]", '', w))) + sum(PUNCT_PAUSE.get(ch, 0) * 3 for ch in w if ch in PUNCT_PAUSE) for w in said]
        env = np.abs(audio)
        idx = np.where(env > 0.02 * (env.max() or 1))[0]
        s0, s1 = (idx[0] / SR, idx[-1] / SR) if len(idx) else (0.0, len(audio) / SR)
        total_w = float(sum(weights)) or 1.0
        acc, wt = 0.0, []
        for w, wgt in zip(words, weights):
            a = s0 + (s1 - s0) * acc / total_w
            acc += wgt
            wt.append([w, round(t + a, 3), round(t + s0 + (s1 - s0) * acc / total_w, 3)])
        dur = len(audio) / SR
        parts.append((len(track), bool(b.get('voice'))))
        track.append(audio)
        beats.append({'start': round(t, 3), 'dur': round(dur, 3), 'words': wt})
        t += dur
        pause = gap + float(b.get('pause') or 0)
        track.append(np.zeros(int(SR * pause), dtype=np.float32))
        t += pause
    match_levels(track, parts)
    track.append(np.zeros(int(SR * tail), dtype=np.float32))
    full = np.concatenate(track)
    peak = float(np.abs(full).max() or 1)
    full = (full / peak * 0.89).astype(np.float32)
    sf.write(f'{out}/narration.wav', full, SR)
    print(json.dumps({'total': round(len(full) / SR, 3), 'beats': beats}, ensure_ascii=False))


if __name__ == '__main__':
    main()
