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

job.engine "indicf5": IndicF5 (MIT, AI4Bharat; F5-TTS trained on Indian languages), cloned from job.ref with its
Devanagari transcript job.ref_text. It reads only Indian scripts, so each narrator beat is written in Devanagari the way
an Indian narrator says it (indic_english.to_devanagari, names from job.names): clear Indian English, and every
Sanskrit name with its own sounds. A character's own line keeps its built-in (Kokoro) voice; a verse is spoken by
IndicF5 when the verse voice is this voice, else by the verse voice. Its packages clash with Chatterbox's, so the worker
runs it from its own Python (voice.ts makes a separate virtualenv the first time an IndicF5 voice is used in a run).

job.engine "voxcpm": VoxCPM2 (Apache 2.0, OpenBMB), 48 kHz, cloned from job.ref. It speaks English
and Hindi, so names go in Devanagari (job.hindi) inside the English line. job.engine "qwen": Qwen3-TTS 1.7B (Apache 2.0), cloned
from job.ref + job.ref_text; no Hindi, so names are respelled. Both run in their own Python (voice.ts).

Writes out_dir/narration.wav (24 kHz mono, 48 kHz with VoxCPM2) and prints { "total": s, "beats": [ { "start", "dur", "words" } ] }.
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


F5_COPIES = ['Aditya02/IndicF5', 'AbhishekDelMundu/IndicF5', '6Morpheus6/IndicF5']


class IndicF5:
    """IndicF5 (MIT). ai4bharat/IndicF5 is gated on Hugging Face, so its weights (safetensors: plain numbers, nothing
    runs) and vocab come from a public duplicate of it; the model is built with the official code from AI4Bharat's
    GitHub (pip "git+https://github.com/ai4bharat/IndicF5"), never with code from the copy."""
    def __init__(self, ref, ref_text):
        import glob
        import torch
        from huggingface_hub import snapshot_download
        from safetensors.torch import load_file
        from f5_tts.model import DiT
        from f5_tts.infer.utils_infer import load_model, load_vocoder, infer_process, preprocess_ref_audio_text
        self.torch, self.infer = torch, infer_process
        d = os.environ.get('F5_DIR') or os.path.expanduser('~/.cache/feedloop/indicf5')
        if not glob.glob(f'{d}/*.safetensors'):
            for repo in F5_COPIES:
                try:
                    snapshot_download(repo, local_dir=d, allow_patterns=['model.safetensors', 'checkpoints/vocab.txt']); break
                except Exception as e:  # noqa: BLE001
                    print(f'{repo}: {e}', file=sys.stderr)
        # IndicF5's own vocab (2.5k Indian-script symbols). The copy also carries F5's original example vocab
        # (f5_tts/infer/examples/vocab.txt): reading the line with that one gives fluent gibberish
        vocab = f'{d}/checkpoints/vocab.txt'
        if sum(1 for _ in open(vocab, encoding='utf-8')) < 2000:
            raise RuntimeError(f'{vocab} is not IndicF5\'s vocab')
        sd = load_file(glob.glob(f'{d}/*.safetensors')[0])
        def part(pre):  # the checkpoint was saved from a torch.compile'd model ("_orig_mod.")
            return {k[len(pre):].replace('_orig_mod.', '', 1): v for k, v in sd.items() if k.startswith(pre)}
        self.model = load_model(DiT, dict(dim=1024, depth=22, heads=16, ff_mult=2, text_dim=512, conv_layers=4), mel_spec_type='vocos', vocab_file=vocab, device='cpu')
        self.model.load_state_dict(part('ema_model.'), strict=True)
        if hasattr(self.model, 'mel_spec') and hasattr(self.model.mel_spec, 'dummy'):
            self.model.mel_spec.dummy.data.fill_(0)
        self.model = self.model.float().eval()
        self.vocoder = load_vocoder(vocoder_name='vocos', is_local=False, device='cpu')
        if part('vocoder.'):
            self.vocoder.load_state_dict(part('vocoder.'), strict=False)
        self.ref, self.ref_text = preprocess_ref_audio_text(ref, ref_text)
        self.nfe = int(os.environ.get('F5_NFE', '16'))

    def say(self, text, speed=1.0):
        """speed < 1 speaks slower (the old narrator's clip is fast: the channel's speed setting, e.g. 0.75, slows it)."""
        with self.torch.inference_mode():
            wav, sr, _ = self.infer(self.ref, self.ref_text, text, self.model, self.vocoder, mel_spec_type='vocos', nfe_step=self.nfe, speed=speed, device='cpu')
        return resample(np.asarray(wav, dtype=np.float32), sr)


class Vox:
    """VoxCPM2: the reference recording keeps the voice the same in every line. Its transcript is not used: with it, lines
    took far longer and sounded the same (names test, Dec 24 2026: names 85/100 in Devanagari, 76 in English spelling)."""
    def __init__(self, ref, ref_text):
        from voxcpm import VoxCPM
        self.m = VoxCPM.from_pretrained('openbmb/VoxCPM2', load_denoiser=False, optimize=False, device='cpu')
        self.sr = self.m.tts_model.sample_rate
        self.kw = dict(reference_wav_path=ref, cfg_value=2.0, inference_timesteps=10)

    def say(self, text, ref=None, how=None):
        """ref: another recording to speak like (a character of the cast). how: the acting of this one line, in plain words."""
        kw = {**self.kw, **({'reference_wav_path': ref} if ref else {})}
        return resample(np.asarray(self.m.generate(text=f'({how}){text}' if how else text, **kw), dtype=np.float32).squeeze(), self.sr)


class Qwen:
    def __init__(self, ref, ref_text):
        import torch
        from qwen_tts import Qwen3TTSModel
        self.m = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-Base', device_map='cpu', dtype=torch.float32)
        self.p = self.m.create_voice_clone_prompt(ref_audio=ref, ref_text=ref_text)

    def say(self, text):
        a, sr = self.m.generate_voice_clone(text=text, language='English', voice_clone_prompt=self.p)
        return resample(np.asarray(a[0], dtype=np.float32).squeeze(), sr)


def steady(say, text, tries=3):
    """A line now and then comes out cut short or with a long babble after it: say it again when its length can't be right."""
    n = max(1, len(text.split()))
    best = None
    for _ in range(tries):
        a = trim(say(text))
        per = len(a) / SR / n
        off = max(0.0, 0.2 - per, per - 0.75 - 0.5 / n)
        if best is None or off < best[0]:
            best = (off, a)
        if off == 0:
            break
        print(f'  odd length ({per:.2f}s a word), trying again', file=sys.stderr, flush=True)
    return best[1]


class Ear:
    """Hears a line back (faster-whisper): were the words right, and when was each one said? The comic channels work the same way (toon/voice.py)."""
    def __init__(self):
        from faster_whisper import WhisperModel
        self.m = WhisperModel('small.en', device='cpu', compute_type='int8')

    def __call__(self, a, text):
        """-> (how right 0..1, [[word, from, to]] in seconds of the clip)"""
        from tts_moo import fit
        x = np.interp(np.arange(0, len(a) / SR, 1 / 16000), np.arange(len(a)) / SR, a).astype(np.float32)
        seg = list(self.m.transcribe(x, word_timestamps=True, initial_prompt=text, condition_on_previous_text=False)[0])
        heard = [(w.word.strip(), float(w.start), float(w.end)) for q in seg for w in q.words]
        words, same = fit(text, heard) if heard else ([], 0.0)
        return same, words


LEAN = 0.85  # how far the marked words have to stand out (stress.py)


def best_take(say, spoken, text, ear, tries=3, human=None, floor=0.0, stress=None, plain=None):
    """Says a line until every word is right, it sounds like a person and the weight is on the right words (stress: their numbers), and keeps the best one.
    plain: the same without the acting note. A note makes a line livelier, but the voice then leans on odd words more often (measured Dec 30 2026), so every second try goes without."""
    from stress import leaning
    best = None
    for k in range(tries):
        a = trim(steady(say if k % 2 == 0 or plain is None else plain, spoken, 2))
        same, words = ear(a, text)
        real = human(a, SR) if human else None
        real = 5.0 if real is None else real
        lean = leaning(a, SR, words, set(stress or ())) if len(words) == len(text.split()) else 1.0
        mark = min(same, 0.9) * 3 + min(0.0, real - floor) + min(lean, LEAN) * 1.5
        if best is None or mark > best[0]:
            best = (mark, same, a, words, real)
        if same >= 0.90 and real >= floor and lean >= LEAN:
            break
        print(f'  {same:.0%} of the words were right, sounds human {real:.1f} (wants {floor:.1f}), weight on the right words {lean:.0%}: trying again', file=sys.stderr, flush=True)
    return best[1:]


def kokoro_audio(job, kind, text, voice, speed, names):
    """A line in a built-in (Kokoro) voice: in this Python if it has Kokoro, else through job.kokoro_python
    (IndicF5's Python can't install kokoro-onnx)."""
    global _KOKORO
    try:
        from kokoro_onnx import Kokoro
    except ImportError:
        import subprocess, tempfile
        d = tempfile.mkdtemp()
        json.dump({'model': job['model'], 'voices': job['voices'], 'kind': kind, 'text': text, 'voice': voice, 'speed': speed, 'names': names}, open(f'{d}/k.json', 'w', encoding='utf-8'), ensure_ascii=False)
        subprocess.run([job.get('kokoro_python') or 'python3', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kokoro_one.py'), f'{d}/k.json', f'{d}/k.wav'], check=True)
        a, sr = sf.read(f'{d}/k.wav', dtype='float32')
        return resample(a, sr)
    if _KOKORO is None:
        _KOKORO = Kokoro(job['model'], job['voices'])
    if kind == 'line':
        return resample(kokoro_line(_KOKORO, text, 'en-us', voice, speed, names)[0], 24000)
    a, sr = _KOKORO.create(text, voice=voice, speed=0.85, lang='hi')
    return resample(np.asarray(a, dtype=np.float32), sr)


_KOKORO = None


def main():
    global SR
    job = json.load(open(sys.argv[1], encoding='utf-8'))
    if job.get('engine') == 'voxcpm':
        SR = 48000
    out = sys.argv[2]
    import torch
    torch.set_num_threads(max(1, torch.get_num_threads()))
    t_load = time.time()
    engine = job.get('engine', 'turbo')
    turbo = engine == 'turbo'
    mio = f5 = own = None
    if engine == 'indicf5':
        from indic_english import to_devanagari
        f5 = IndicF5(job['ref'], job['ref_text'])
        model = None
    elif engine in ('voxcpm', 'qwen'):
        own = (Vox if engine == 'voxcpm' else Qwen)(job['ref'], job['ref_text'])
        model = None
    elif engine == 'mio':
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
    ear = None
    names, say, joined = job.get('names') or {}, job.get('say') or {}, bool(job.get('joined', True))
    lead, gap, tail = float(job.get('lead', 0.35)), float(job.get('gap', 0.4)), float(job.get('tail', 1.4))
    track = [np.zeros(int(SR * lead), dtype=np.float32)]
    t = lead
    beats, parts, said_log = [], [], []
    for i, b in enumerate(job['beats']):
        timed = None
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
        elif f5 is not None and not b.get('voice') and (not hi or job.get('verse_voice') in ('clone', job.get('voice'))):
            # the narrator: the English beat written in Devanagari the way an Indian narrator says it; a verse
            # (Sanskrit, already Devanagari) in the same voice when the verse voice is this voice too
            spoken = text if hi else to_devanagari(text, names)
            said_log.append({'beat': i, 'text': text, 'spoken': spoken})
            audio = f5.say(spoken, float(job.get('speed', 1.0)))
        elif own is not None and not b.get('voice') and (not hi or (engine == 'voxcpm' and job.get('verse_voice') == job.get('voice'))):
            spoken = text if hi else devanagari_names(text, job['hindi']) if engine == 'voxcpm' else speakable(text, names, say, joined)
            said_log.append({'beat': i, 'text': text, 'spoken': spoken})
            speak = (lambda x: own.say(x, b.get('ref'), b.get('how'))) if engine == 'voxcpm' else own.say
            if job.get('listen') and not hi and ear is None:
                try:
                    ear = Ear()
                    from human import Human
                    human, floors = Human(), {}
                except Exception as e:  # without it the line is still spoken, only its word times are estimates
                    print('cannot listen back:', e, file=sys.stderr, flush=True)
                    job['listen'] = False
            if job.get('listen') and not hi:
                ref = b.get('ref') or job['ref']
                if ref not in floors:  # a line may sound a little less real than the recording it is spoken like, not much (a shout or a child always gets less)
                    r, rsr = sf.read(ref, dtype='float32')
                    floors[ref] = min(3.0, (human(r.mean(1) if r.ndim > 1 else r, rsr) or 1.0) - 0.8)
                same, audio, timed, real = best_take(speak, spoken, text, ear, human=human, floor=floors[ref] - (0.8 if len(text.split()) < 4 else 0), tries=1 if time.time() - t_load > 55 * 60 else 2 if time.time() - t_load > 30 * 60 else 5 if b.get('stress') else 3, stress=b.get('stress'), plain=(lambda x: own.say(x, b.get('ref'))) if engine == 'voxcpm' and b.get('how') else None)
                said_log[-1].update(right=round(same, 2), human=round(real, 2))
            else:
                audio = steady(speak, spoken)
        elif hi and job.get('verse_voice') == 'clone':
            if mtl is None:
                from chatterbox.mtl_tts import ChatterboxMultilingualTTS
                mtl = ChatterboxMultilingualTTS.from_pretrained(device='cpu')
                mtl.prepare_conditionals(job['ref'], exaggeration=float(job.get('exaggeration', 0.55)))
            wav = mtl.generate(text, language_id='hi', exaggeration=float(job.get('exaggeration', 0.55)), cfg_weight=float(job.get('verse_cfg', 0.3)))
            audio = resample(wav.squeeze(0).cpu().numpy(), mtl.sr)
        elif b.get('voice'):
            audio = kokoro_audio(job, 'line', text, b['voice'], float(job.get('voice_speed', 0.92)), {k.lower(): v for k, v in names.items()})
        elif hi:
            audio = kokoro_audio(job, 'verse', text, job.get('verse_voice', 'hm_omega'), 0.85, {})
        else:
            spoken = speakable(text, names, say, joined)
            wav = model.generate(spoken, temperature=float(job.get('temperature', 0.8))) if turbo else model.generate(spoken, exaggeration=float(job.get('exaggeration', 0.55)), cfg_weight=float(job.get('cfg', 0.45)))
            audio = resample(wav.squeeze(0).cpu().numpy(), model.sr)
        audio = audio if timed else trim(audio)
        print(f'beat {i + 1}/{len(job["beats"])}: {len(audio) / SR:.1f}s of speech in {time.time() - t0:.0f}s', file=sys.stderr, flush=True)
        words = text.split()
        said = words if hi or b.get('voice') or mio is not None or f5 is not None or own is not None else speakable(text, names, say, joined).split()  # same word count: a respelling has no spaces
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
        if timed and len(timed) == len(words):
            wt = [[w, round(t + u, 3), round(t + max(v, u + 0.06), 3)] for w, u, v in timed]
        dur = len(audio) / SR
        parts.append((len(track), bool(b.get('voice') or b.get('ref'))))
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
    if said_log:  # what each beat was actually given to say (IndicF5: the Devanagari), to check a name that sounds off
        json.dump(said_log, open(f'{out}/spoken.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps({'total': round(len(full) / SR, 3), 'beats': beats}, ensure_ascii=False))


if __name__ == '__main__':
    main()
