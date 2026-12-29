# Ithihasa 2D films
Cartoon 2D characters on a real 3D skeleton and camera, drawn with skia-python. Every frame depends only on its time.
- `core.py` camera, colour, paint. `figure.py` the skeleton and moods. `toon.py` how characters look, their hands and grips, and the cast. `places.py` riverbank, open water, Nagaloka. `text.py` the Guru Tales captions, title and name cards.
- `films/<name>.py` shots and running order; `films/<name>_score.py` music and noises on the same clock; `films/<name>_say.json` narration.
- `sound.py` instruments and mix. `voice.ts` speaks the lines (push a branch `ithihasa-voice`; the result lands on `ithihasa-out`).

    pip install skia-python numpy scipy soundfile
    python3 films/bhim.py sheet /tmp/look.jpg 0 53 30        # contact sheet
    python3 films/bhim.py frames /tmp/fr 0 2 & python3 films/bhim.py frames /tmp/fr 1 2 & wait
    python3 films/bhim_score.py <voice dir> /tmp/score.wav && ./finish.sh /tmp/fr /tmp/score.wav out.mp4

Not wired into Feedloop's agents yet. House look: flat colour, one bold line, big expressions; anything held goes through `held()` so the fingers close over it; nobody in a group hides another; captions as on Guru Tales.
