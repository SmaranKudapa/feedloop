---
type: family
family: "toon"
tags: [family, engine]
---
# Comic TV engine

Makes comedy shorts that flip through made-up TV channels in a comic-book 3D look (`worker/scripts/toon/`, planning in `worker/src/toon/`, family `toon` in `worker/src/families.ts`). It was made with Smaran on December 29, 2026 for Interdimensional Comics. Facts about what it does, not taste: a channel's taste lives in its Channel instructions (a new channel starts with the rules he gave while the first episodes were made).

- **The standard.** `worker/scripts/toon/films/ep2.py` is the reference episode in the engine's own format. Agents read all of it before they stage anything, and it has to keep rendering: check that after every change (`npm run toon:sample`, or `npm run toon:sample -- look` for pictures only).
- **How an episode is made.** 1. Fourteen bits, each starting from something true that everybody knows. 2. A head writer keeps the three that are really funny and sharpens them. 3. The script, then a punch-up pass. 4. The shots are staged four at a time; every one is drawn, looked at and fixed. 5. A stranger says where they laughed and where they would scroll on, and the weakest shots are rebuilt. Every step is saved, so it goes on in the next run.
- **The picture.** Blender as a Python module (`stage.py` = actors, sets, props, camera; `kit.py` = how they are built). `fx.py` adds ink lines, printed dots, drawn words, captions, whip blurs, the static between channels and each channel's name card.
- **Name cards.** Seven looks, each with its own lettering and music: documentary, sale, court, news, cartoon, horror, tape. One of each per episode at most.
- **The voices.** Qwen3-TTS VoiceDesign (free, Apache 2.0): a character is a description of a voice, every line has an acting note. A character speaks all their lines in one performance, which is then cut into lines, so they always sound like the same person. The words are heard back and checked.
- **The sound.** `sound.py` makes every effect and all the music itself: nothing to license.
- **Time.** On GitHub's free runner a finished plan takes roughly 45 to 60 minutes to voice and render.
- **Safety.** The shots' code runs without any keys and may only use the stage's tools (`check()` in `stage.py`).
- **File size.** Kept under 50 MB (Supabase's free storage takes no bigger file).
- **Fonts.** Bangers (Open Font License) and Luckiest Guy (Apache 2.0); name cards also use DejaVu.
