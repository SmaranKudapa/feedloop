#!/usr/bin/env python3
"""
Guru Tales narration in a CLONED voice: Chatterbox TTS (MIT, Resemble AI, https://github.com/resemble-ai/chatterbox)
speaking in the voice of a short reference recording (zero-shot, no training). Same job / output as tts.py:

  python3 tts_clone.py job.json out_dir

job.json = tts.py's job + { "ref": ".../storyteller.wav", "exaggeration": 0.55, "cfg": 0.45, "say": {...} }
Chatterbox Turbo only reads English, so Sanskrit names in English beats are respelled first (respell.py, from
job.names / job.say): "Lanka" is read as "Lahnka", "Ram" as "Raam". Captions and word times keep the original words.
Hindi verse beats (lang "hi") are spoken by Kokoro (job.model / job.voices / job.verse_voice), or in the cloned
voice by Chatterbox Multilingual when job.verse_voice is "clone".
A beat with its own "voice" (a female character's line, e.g. "hf_beta") is spoken by that Kokoro voice with the
names in Hindi phonemes, its loudness matched to the narrator.

job.engine "mio": Indic-Mio (Apache 2.0, SPRINGLab/Indic-Mio + Aratako/MioCodec-25Hz-24kHz) instead of Chatterbox.
It reads Indian English and Indian scripts, so names go in Devanagari (respell.devanagari_names), not respelled;
a beat's "tone" (happy, sad, angry, confused, whisper) is added as its emotion tag; a character's own line is spoken
by Indic-Mio in a voice cloned from her Kokoro voice; verses go to Indic-Mio when the verse voice is this voice.
Its packages (transformers 4.5x, miocodec) clash with Chatterbox's, so the worker runs it from its own Python
(voice.ts makes a separate virtualenv the first time an Indic-Mio voice is used in a run).

Writes out_dir/narration.wav (24 kHz mono) and prints { "total": s, "beats": [ { "start", "dur", "words" } ] }.
Word times are estimated from each word's length inside the spoken part of the beat.
"""
import json, os, re, sys, time
import numpy as np
import soundfile as sf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from respell import devanagari_names, speakable  # noqa: E402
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


MIO_LM, MIO_CODEC, MIO_OFFSET = 'SPRINGLab/Indic-Mio', 'Aratako/MioCodec-25Hz-24kHz', 151669
# Indic-Mio's English emotion tags (end of a line); the story's expressions map onto them
MIO_TONES = {'happy', 'sad', 'angry', 'confused', 'whisper', 'enunciated'}


class Mio:
    """Indic-Mio (Apache 2.0): Indian English and 22 Indian languages in one model, cloned from a short reference.
    Names go in Devanagari inside the English line, so every Sanskrit sound comes from the model itself."""
    def __init__(self):
        import torch
        from transformers import AutoTokenizer, AutoModelForCausalLM
        from miocodec import MioCodec, MioCodecModel
        self.torch = torch
        self.tok = AutoTokenizer.from_pretrained(MIO_LM, trust_remote_code=True)
        self.lm = AutoModelForCausalLM.from_pretrained(MIO_LM, torch_dtype=torch.float32).eval()
        try:  # a codec bundled with a vocoder, or one with its own wave decoder
            self.codec = MioCodec.from_pretrained(MIO_CODEC).eval()
        except ValueError:
            self.codec = MioCodecModel.from_pretrained(MIO_CODEC).eval()
        self.sr = int(self.codec.config.sample_rate)
        self.voices = {}

    def voice(self, key, audio, sr):
        """A speaker embedding from a reference clip (audio at sr)."""
        if key not in self.voices:
            a = self.torch.from_numpy(np.interp(np.linspace(0, len(audio) - 1, int(len(audio) * self.sr / sr)), np.arange(len(audio)), audio).astype(np.float32))
            with self.torch.inference_mode():
                self.voices[key] = self.codec.encode(a, return_content=False, return_global=True).global_embedding
        return self.voices[key]

    def say(self, text, voice, tries=3):
        torch = self.torch
        prompt = self.tok.apply_chat_template([{'role': 'user', 'content': text}], tokenize=False, add_generation_prompt=True)
        x = self.tok(prompt, return_tensors='pt')
        words = max(1, len(text.split()))
        for _ in range(tries):  # a sampled take can run on or stop early: retry one that's far off the length of the words
            with torch.inference_mode():
                y = self.lm.generate(**x, max_new_tokens=min(1500, 60 + 30 * words), do_sample=True, temperature=0.8, top_p=1.0)
            codes = [v - MIO_OFFSET for v in y[0][x['input_ids'].shape[1]:].tolist() if MIO_OFFSET <= v < MIO_OFFSET + 12800]
            secs = len(codes) / 25
            if codes and 0.18 * words < secs < 0.75 * words + 2:
                break
        with torch.inference_mode():
            w = self.codec.decode(global_embedding=voice, content_token_indices=torch.tensor(codes, dtype=torch.long))
        return resample(w.squeeze().float().cpu().numpy(), self.sr)


def main():
    job = json.load(open(sys.argv[1], encoding='utf-8'))
    out = sys.argv[2]
    import torch
    torch.set_num_threads(max(1, torch.get_num_threads()))
    t_load = time.time()
    engine = job.get('engine', 'turbo')
    turbo = engine == 'turbo'
    mio = None
    if engine == 'mio':
        mio = Mio()
        ref, rsr = sf.read(job['ref'], dtype='float32')
        narrator = mio.voice('narrator', ref.mean(1) if ref.ndim > 1 else ref, rsr)
        model = None
    elif turbo:  # Chatterbox Turbo (350M, one-step decoder): several times faster on a CPU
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
        tone = b.get('tone') if b.get('tone') in MIO_TONES else None
        if mio is not None and b.get('voice'):
            # a character's own line: Indic-Mio in a voice cloned from that built-in voice (so it keeps her sound, and
            # gets the names and the tone right)
            if kokoro is None:
                from kokoro_onnx import Kokoro
                kokoro = Kokoro(job['model'], job['voices'])
            if b['voice'] not in mio.voices:
                hi_ref = b['voice'].startswith('h')
                r, rsr = kokoro.create('वह हर सुबह रास्ता साफ़ करती थी, और मीठे बेर चुनती थी। उसने सारी ज़िंदगी इंतज़ार किया।' if hi_ref else 'Every morning she swept the path and picked the sweetest berries, and she waited all her life.', voice=b['voice'], speed=0.95, lang='hi' if hi_ref else 'en-us')
                mio.voice(b['voice'], np.asarray(r, dtype=np.float32), rsr)
            audio = mio.say(devanagari_names(text, names) + (f' <{tone}>' if tone else ''), mio.voices[b['voice']])
        elif mio is not None and (not hi or job.get('verse_voice') in ('clone', job.get('voice'))):
            # the narrator, English with the names in Devanagari; a verse (Sanskrit, Devanagari) in the same voice when
            # the verse voice is this voice too (otherwise the verse voice below speaks it)
            audio = mio.say(text if hi else devanagari_names(text, names) + (f' <{tone}>' if tone else ''), narrator)
        elif hi and job.get('verse_voice') == 'clone':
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
        said = words if hi or b.get('voice') or mio is not None else speakable(text, names, say, joined).split()  # same word count: a respelling has no spaces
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
