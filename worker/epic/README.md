# Ithihasa's 3D engine (Blender)

Draws story scenes with real people, cloth, sea and sky. Everything is code, so any machine draws any frame and they always match: that is what lets GitHub's free machines share one video.

| File | What it holds |
|---|---|
| `human.py` | A person: MakeHuman's body (CC0) shaped by numbers, a full skeleton, 20 face shapes, expressions |
| `wardrobe.py` | Materials, jewellery, crowns, belts, and `Flow`: cloth, hair and tails that trail without a simulation |
| `cast.py` | The characters. Each is one function, so they look the same in every video |
| `motion.py` | CMU motion capture put on our people, hand-set poses, and mixing the two |
| `world.py` | Skies, the sea, clouds, cliffs, trees, Lanka |
| `leap.py` | Test scene: Hanuman ji's leap to Lanka (six shots, 27 s) |
| `sound.py`, `voice.ts`, `leap_say.json` | Music and sound effects made in code, the narrator (the "deep" voice), and what he says when |
| `finish.sh` | Frames + sound into the finished video |

Try it: `bash fetch.sh`, `pip install bpy==5.3.1` (Python 3.13), then `python3 leap.py --size 540x960 --spp 10 --frames 200,300 --out /tmp/x`.
Full render: push a branch called `epic-render` (`.github/workflows/epic.yml`); the video lands on the branch `epic-out`.

Rules: nothing from Guru Tales is used here (drawings, scripts, narrator, music, openings). New body or motion data must be CC0 or free for commercial use, and pinned in `fetch.sh`.
