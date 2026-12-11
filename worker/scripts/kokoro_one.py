#!/usr/bin/env python3
"""One line in a built-in (Kokoro) voice, for a cloned voice's Python that can't install Kokoro itself (IndicF5's
packages clash with kokoro-onnx). Usage: kokoro_one.py job.json out.wav
job = { model, voices, kind: "line" (a character's English line, names in Hindi phonemes) | "verse" (Hindi/Sanskrit),
        text, voice, speed, names }"""
import json, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
from tts import kokoro_line

j = json.load(open(sys.argv[1], encoding='utf-8'))
k = Kokoro(j['model'], j['voices'])
if j['kind'] == 'line':
    a, sr = kokoro_line(k, j['text'], 'en-us', j['voice'], float(j['speed']), j.get('names') or {})[0], 24000
else:
    a, sr = k.create(j['text'], voice=j['voice'], speed=0.85, lang='hi')
sf.write(sys.argv[2], np.asarray(a, dtype=np.float32), sr)
