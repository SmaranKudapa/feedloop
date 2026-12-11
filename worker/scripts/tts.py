#!/usr/bin/env python3
"""
Guru Tales narration (free, on the runner): Kokoro TTS (Apache-2.0, https://github.com/thewh1teagle/kokoro-onnx).

  python3 tts.py job.json out_dir

job.json = { "model": ".../kokoro-v1.0.fp16.onnx", "voices": ".../voices-v1.0.bin",
             "voice": "hm_omega", "verse_voice": "hm_omega", "speed": 0.95,
             "lead": 0.35, "gap": 0.4, "tail": 1.4,
             "beats": [ { "text": "...", "lang": "en" | "hi", "pause": 0.0, "voice": "hf_beta"? }, ... ],
             "names": { "Hanuman": "हनुमान", ... } }

Writes out_dir/narration.wav (24 kHz mono, the whole track with gaps) and prints JSON to stdout:
  { "total": s, "beats": [ { "start": s, "dur": s, "words": [[word, t0, t1], ...] } ] }
Word times are estimated from each word's phoneme length inside the spoken part of the beat (the model has
no timing output); good enough for a karaoke caption that highlights the current word.

Sanskrit names are spoken with Hindi phonemes (the "names" map: English spelling -> Devanagari), so
"Hanuman", "Lakshman" or "Kurukshetra" come out right even in an English sentence.

A beat with its own "voice" is a character's line (a female character speaking, voiced by e.g. hf_beta): spoken
in that voice, names still in Hindi phonemes, and its loudness matched to the narrator's beats.
"""
import json, re, sys
import numpy as np
import soundfile as sf

SR = 24000
PUNCT_PAUSE = {',': 0.6, ';': 0.8, ':': 0.8, '.': 1.4, '!': 1.4, '?': 1.4, '…': 1.4, '—': 0.8, '॥': 1.6, '।': 1.2}


def kokoro_line(k, text, lang, voice, speed, names):
    """One beat in a Kokoro voice. Names (English spelling -> Devanagari) are spoken with Hindi phonemes.
    Returns (audio at 24 kHz, word weights for the caption timing)."""
    phon, weights = [], []
    for w in text.split():
        core = re.sub(r"[^\wऀ-ॿ'’-]", '', w)
        trail = ''.join(ch for ch in w if ch in PUNCT_PAUSE)
        base = re.sub(r"['’]s$", '', core)
        possessive = base != core
        if lang == 'en-us' and base.lower() in names:
            p = k.tokenizer.phonemize(names[base.lower()], 'hi').strip() + ('z' if possessive else '')
        else:
            p = k.tokenizer.phonemize(core or w, lang).strip()
        phon.append(p + trail)
        weights.append(max(1, len(re.sub(r'[ˈˌː\s]', '', p))) + sum(PUNCT_PAUSE.get(ch, 0) * 4 for ch in trail))
    audio, sr = k.create(' '.join(phon), voice=voice, speed=speed * (0.9 if lang == 'hi' else 1.0), lang=lang, is_phonemes=True)
    return np.asarray(audio, dtype=np.float32), weights


def rms(a):
    s = a[np.abs(a) > 0.02 * (np.abs(a).max() or 1)]
    return float(np.sqrt(np.mean(s ** 2))) if len(s) else 0.0


def match_levels(track, parts):
    """parts: [(index in track, is a character voice)]. Character lines are scaled to the narrator's loudness."""
    nar = [rms(track[i]) for i, ch in parts if not ch]
    nar = [x for x in nar if x > 0]
    if not nar:
        return
    target = float(np.median(nar))
    for i, ch in parts:
        if ch and rms(track[i]) > 0:
            track[i] = (track[i] * min(3.0, target / rms(track[i]))).astype(np.float32)


def main():
    from kokoro_onnx import Kokoro  # imported here so other voices' Pythons can borrow kokoro_line / match_levels
    job = json.load(open(sys.argv[1], encoding='utf-8'))
    out = sys.argv[2]
    k = Kokoro(job['model'], job['voices'])
    names = {kk.lower(): v for kk, v in (job.get('names') or {}).items()}
    speed = float(job.get('speed', 0.95))
    lead, gap, tail = float(job.get('lead', 0.35)), float(job.get('gap', 0.4)), float(job.get('tail', 1.4))
    track = [np.zeros(int(SR * lead), dtype=np.float32)]
    t = lead
    beats, parts = [], []
    for b in job['beats']:
        text = (b.get('text') or '').strip()
        lang = 'hi' if b.get('lang') == 'hi' else 'en-us'
        voice = job.get('verse_voice') if lang == 'hi' else job.get('voice', 'hm_omega')
        if not text:
            dur = max(1.2, float(b.get('pause') or 1.5))
            track.append(np.zeros(int(SR * dur), dtype=np.float32))
            beats.append({'start': t, 'dur': dur, 'words': []})
            t += dur
            continue
        words = text.split()
        if b.get('voice') and lang == 'en-us':
            voice = b['voice']
        audio, weights = kokoro_line(k, text, lang, voice, speed, names)
        # spoken region (skip leading / trailing silence) for the word timing estimate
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
