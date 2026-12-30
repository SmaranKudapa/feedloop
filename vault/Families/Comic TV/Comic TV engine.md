---
type: family
family: "toon"
tags: [family, engine]
---
# Comic TV engine

Makes comedy shorts that flip through made-up TV channels in a comic-book 3D look (`worker/scripts/toon/`, planning in `worker/src/toon/`, family `toon` in `worker/src/families.ts`). It was made with Smaran on December 29, 2026 for Interdimensional Comics. Facts about what it does, not taste: a channel's taste lives in its Channel instructions (a new channel starts with the rules he gave while the first episodes were made).

- **The standard.** `worker/scripts/toon/films/ep3.py` is the reference episode in the engine's own format (`ep2.py` is the one before, without the new jokes). Agents read all of it before they stage anything, and it has to keep rendering: check that after every change (`npm run toon:sample`, or `npm run toon:sample -- look` for pictures only).
- **How an episode is made.** 1. Fourteen bits, each a world with one absurd rule: mostly pure absurdity, sometimes irony about life today. Now and then the channels are one universe. 2. A head writer keeps the three that are really funny and sharpens them. 3. The script, then a punch-up pass. 4. The shots are staged four at a time; every one is drawn, looked at and fixed. 5. A stranger says where they laughed and where they would scroll on, and the weakest shots are rebuilt. Every step is saved, so it goes on in the next run.
- **The picture.** Blender as a Python module (`stage.py` = actors, sets, props, camera; `kit.py` = how they are built). `fx.py` adds ink lines, printed dots, drawn words, captions, whip blurs, the camera viewfinder, news banners and each channel's card.
- **Putting a finished episode in the queue.** `films/<name>.json` holds a whole plan (`ep3.json` = episode 3 with calm openings). A queued post whose `worker_state` row `toon:ready:<post id>` says `{idea, film: "<name>"}` is drawn and reviewed from it, nothing is written anew.
- **The television.** `tvset.py` renders a real-looking old TV in a dark living room and a green hand whose thumb types the channel number and OK (not a comic, on purpose). `screen.py` puts the channel on its glass, with scan lines, static, the typed digits and the light it throws into the room. The film opens on it, goes back to it between channels, and ends on it. The channel's own name is on a lit plate above the screen (`set` in the episode, filled in by `store.ts`). About 90 pictures per episode.
- **The first 1.5 seconds of a channel.** Only the scene is set up while we zoom in and just after. `toon.py look` measures it (`QUIET`) and tells the agents ("too early") about a line, a hit or a big word before that.
- **The absurd one.** At least one of the three bits has to be pure absurdity; the planner refuses a choice without one (`hasAbsurd()` in `store.ts`).
- **Bumping into things.** `clashes()` in `stage.py` measures in every shot who is inside whom, and tells the agents ("passes through"). `where()` says where a nose or a hand really is, so a blow lands exactly.
- **Channel cards.** "Channel", the number and the kind of show: large for three seconds, then in the corner the whole time. Seven looks, each with its own lettering and music: documentary, sale, court, news, cartoon, horror, tape. One of each per episode at most.
- **Channel numbers.** Used once, ever: `freshNumbers()` in `store.ts` keeps the ones that were taken (`worker_state` `toon:numbers:<channel id>`) and swaps a used one.
- **The voices.** Qwen3-TTS VoiceDesign (free, Apache 2.0): a character is a description of a voice, every line has an acting note. A character speaks all their lines in one performance, which is then cut into lines, so they always sound like the same person. The words are heard back and checked, a voice that comes out far too high or low for its description is made again, and long breaths are cut.
- **The sound.** `sound.py` makes every effect and all the music itself: nothing to license. No high metal ding and no high note that repeats (Smaran, Dec 30, 2026): `ding` is a soft wooden note, and the news music has no ticker.
- **Time.** Too much for the worker's own machine (it hit the 140 minute limit on Dec 30, 2026). The worker hands a finished plan to other jobs of the same run: voices on one machine, pictures on eight, then one joins them (`worker/src/render/toon/remote.ts`, jobs `toon-*` in `worker.yml`). The other channels go on meanwhile, and a later hourly run picks the video up and reviews it. A finished plan is kept until its video passed or was dropped.
- **Safety.** The shots' code runs without any keys and may only use the stage's tools (`check()` in `stage.py`).
- **File size.** Kept under 50 MB (Supabase's free storage takes no bigger file).
- **Fonts.** Bangers (Open Font License) and Luckiest Guy (Apache 2.0); name cards also use DejaVu.
