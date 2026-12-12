---
type: channel-home
channel: "Guru Tales"
niche: "Hinduism Visual Stories"
tags: [channel]
---
# Guru Tales

## About this channel
Narrated 2D animated stories from Hinduism: the Ramayana, the Mahabharata, the Puranas and the Hanuman Chalisa, told in about a minute each. Every character is a SAVED, RIGGED design, so Hanuman ji looks the same in every video and can act: walk to his mark, turn to whoever he talks to, point, count on his fingers, gasp, strike, kneel, bow. Each beat of the narration is a real SHOT (establishing, two-shot, close-up, low angle on a god, crane reveal) in a detailed, moving set, like the reference channels [[divine_katha]] and pata_katha.

- **House rules:** see [[Channel instructions]]. They are edited on the dashboard (channel → Settings → Channel instructions); that note is a copy the worker keeps in sync. Don't write rules here, so there is only one place they live.
- How it works (system facts, not rules):
  - Story scripts, their fixes and the story review run on the strongest model (`LLM_STORY_MODEL`, default Opus); story videos are encoded at high quality.
  - Engine: the "Animated stories" family ([[Animated stories engine]], `worker/src/render/story/`). One narrator voice, read on the worker (no API) by Kokoro TTS or, for Smaran's cloned voices, Chatterbox Turbo (MIT, zero-shot from a reference clip in `worker/assets/voices/`) or Indic-Mio (Apache 2.0, Indian English + 22 Indian languages; voice `narrator_mio`), or IndicF5 (MIT, AI4Bharat; voice `narrator_f5`, the old channel's narrator, picked by Smaran Dec 11 2026). IndicF5 reads only Indian scripts, so each narrator line is written in Devanagari the way an Indian narrator says it (`worker/scripts/indic_english.py`: names from `names.ts` NAMES, English words from the CMU dictionary, numbers in words): clear Indian English and every Sanskrit name with its own sounds. It speaks at the channel's speed setting (Settings → Voices; Smaran, Dec 11: the narrator was too fast, so 0.75, and the video follows the narration's pace). It runs in its own Python 3.10 virtualenv on the worker and takes ~20 s of CPU per second of speech (a one-minute story ~20 min at full speed, ~35-40 min at 0.75 on the 4-core public runner); Female characters' own lines: a beat with a `speaker` who is a female character (build female) is spoken in the female characters' voice (channel → Settings → Voices, default "Indian female, softer", `hf_beta`), names in Hindi phonemes, loudness matched to the narrator; every other line is the narrator's. When to give a character a line is in the channel instructions. Sanskrit names: the built-in voices say them with Hindi phonemes; the cloned voices only read English, so each name is respelled the way an English reader says it right (Lanka → "Lahnka", Ram → "Raam"; never "u"/"uh" for the short a, which the voice says like the "oo" in "soup"; `worker/scripts/respell.py` from the Devanagari in `worker/src/story/names.ts`, with hand-picked spellings in `SAY`). A name that still sounds wrong: add it to `NAMES` (or its spelling to `SAY`). Indic-Mio voices don't respell: names go to them in Devanagari (from `NAMES`) inside the English line, so every Sanskrit sound comes from the model; a character's own line is spoken by Indic-Mio in a voice cloned from her Kokoro voice, with the tone from her face in that beat (smile → happy, sad → sad, angry/fierce → angry, surprised → confused) as an emotion tag; verses go to Indic-Mio when the verse voice is the same Indic-Mio voice. A tanpura drone and temple bells play underneath.
  - Characters are saved designs (table `story_characters`). The ideator can design new ones while planning (max 3 per video); they are saved and reused. See [[Characters]].
  - Everything else a story needs that doesn't exist yet (weapons, objects, places, colour moods, poses, animations, crowds) is designed while planning and saved to the channel's story library (table `story_assets`) for reuse. See [[Animated stories engine]].
  - SERIES: the Hanuman Chalisa (43 parts), the Ramayana (30) and the Mahabharata (32) are LOCKED formats that run strictly in order, one part at a time, never back to back, at most one a day (worker/src/series.ts). A Tale can also be a 2-8 part series.
  - The Format Lab invents new story STRUCTURES (variants of the open story formats, never new engine code) and never touches the sagas.
  - Every story opens with "This is the tale of ..." and ends on a simple reflection on what it means in Hinduism, and each story has one epic scene (Smaran, Dec 9; the rule itself is in [[Channel instructions]]).
  - Characters and the story library are shown on the dashboard (channel → Characters tab, which also holds Math War's math balls and Fun Sims' country balls): each design is drawn by the worker as a portrait (storage `characters/`, column `story_characters.portrait_url`, migration 0012) and redrawn when it changes; hovering a card plays a short looping animation of the character (an animated WebP next to the portrait, `render/story/portrait.ts` picks the act: archers shoot, warriors swing, gods bless); the starting cast shows from `dashboard/public/characters/` before the first story is planned.
  - Karaoke subtitles of the narration are ON (Smaran, Dec 9); `channels.style.story.captions = false` turns them off. Voice: picked on the dashboard (channel → Settings → Voices, with a sample to play for each): `channels.style.story.voice` (default `hm_omega`; `storyteller` and `storyteller_clean` are Smaran's cloned voices, Dec 9; `narrator` (Chatterbox) and `narrator_mio` (Indic-Mio) are the narrator of Smaran's old channel, cloned from 14 s of his old video with the music removed, Dec 10), verse recitation `verse_voice` (built-in voices, or `narrator_mio`), `speed` (built-in voices only). A cloned voice adds about 5 minutes per video on the runner (measured Dec 10: Chatterbox about 4.0 s, Indic-Mio about 4.6 s of computing per second of speech, plus a minute to load; Indic-Mio also installs itself and downloads its models, a few more minutes, in each worker run that uses it). Smaran found both narrator clones off (robotic; Indic-Mio drifts into an American accent) and keeps them only as options to try (Dec 10); the search for a closer voice continues.
  - Narrator (Smaran, Dec 11 2026): **Storyteller** (Chatterbox Turbo). Its name spellings were re-picked for ~60 names by phoneme scores and take-to-take consistency (`names.ts` SAY): no hyphens (they stretched Hanuman), hard g as "gh" (Bhagheerath), a final a kept when the name is written with one (Sheeva, Nala), Dehv/Mahahdev. It samples at temperature 0.6 (was 0.8) so a name comes out the same way more often. An English voice can't make dh/bh breath or dental vs retroflex t/d; Dharma stays Dahrma. A name that sounds off: add or change its SAY spelling.

**Current decision:** [[Guru Tales Strategy v1]]
**Research:** [[Guru Tales niche research]]
**Characters:** [[Characters]]
**Lessons from reviews:** [[Lessons learned]] (the worker writes it)
**Reviewer:** off (Smaran, Dec 9 2026). Finished videos go straight to the queue unchecked and no new lessons are learned; turn it back on in the dashboard (channel → Settings → Reviewer).

## What's in this folder
- `Decisions/`: the current strategy.
- `Research/`: what the reference channels do, studied frame by frame.
- `Formats/`: one note per format (3 locked sagas, 4 open formats).
- `Characters/`: how the saved, rigged character designs work.
- `Hooks/`: title patterns that fit this channel.
- `Benchmarks/`: channels worth learning from.
- `References/`: example videos.
- `Strategy/`: the strategist's dated reports (written automatically).
