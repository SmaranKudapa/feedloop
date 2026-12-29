# Ithihasa 2D films
2D characters on a real 3D skeleton and camera, drawn with skia-python. Every frame depends only on its time.
- `core.py` camera, colour, paint. `figure.py` skeleton and moods. `toon.py` rig: joints, hands, grips, snakes. `epic.py` the cast, in the manner of the Guru Tales figures (use this one). `places.py` riverbank, open water, Nagaloka. `text.py` the Guru Tales captions, title and name cards.
- `creatures.py` elephants (flesh, light, water), spirits, and `walk()` and `slither()`: feet are placed by distance travelled, so nothing slides. Always use them for anything that moves along the ground.
- `films/<name>.py` shots and running order; `films/<name>_score.py` music and noises on the same clock; `films/<name>_say.json` narration.
- `sound.py` instruments and mix. `voice.ts` speaks the lines (push a branch `ithihasa-voice`; the result lands on `ithihasa-out`).

    pip install skia-python numpy scipy soundfile
    python3 films/bhim.py sheet /tmp/look.jpg 0 53 30        # contact sheet
    python3 films/bhim.py frames /tmp/fr 0 2 & python3 films/bhim.py frames /tmp/fr 1 2 & wait
    python3 films/bhim_score.py <voice dir> /tmp/score.wav && ./finish.sh /tmp/fr /tmp/score.wav out.mp4

Not wired into Feedloop's agents yet. House look (owner, Dec 29 2026): Guru Tales style figures with real proportions, oval faces, soft side light and no heavy outline, not cartoony, with big creative ideas; nagas are jewel coloured; narrator is the Guru Tales gentle voice; anything held goes through `held()` so the fingers close over it; nobody in a group hides another; captions as on Guru Tales.
