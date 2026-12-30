---
type: "channel-notes"
channel: "Ithihasa"
tags: ["how-it-works"]
---
# How Ithihasa works

1. **Writer** (`worker/src/ithihasa/store.ts`, hourly run). Picks a moment that was never told, reads the passage in a translation of the source text, writes three versions, keeps the best. A second agent checks every claim against the text, and a first-time listener says where they got lost and whether they laughed. On a series day (channels.style.ithihasa) it writes the next part of that series. A Short of its own never takes a scene that the weekly episodes are about to tell.
2. **Film job** (`worker/scripts/ithihasa-film.ts`, its own GitHub job, takes hours). The narrator speaks. The director writes the film with the kit in `worker/ithihasa/`, sees a sheet of every shot plus exact measurements, and fixes it over several looks. A separate critic compares it with the Bhim film (`worker/ithihasa/reference.jpg`, which counts as an 8) and sends it back until it scores 8 with nothing left to fix.
3. **Delivery** (`worker/scripts/ithihasa-deliver.ts`). The Reviewer watches it. Approved films are scheduled; others go back with the list of problems, three tries at most, and are then dropped.

## What keeps a series one story
`worker/src/ithihasa/series.ts`, for the weekly episodes and for the Hanuman Chalisa Shorts alike:
- **Story maps** (`Story maps/`, one note per series): every part from the first to the last, the chapters or the verse it covers, how long it is, where it starts (in the middle of the action), what it must show, what it opens and pays off, and how it ends. The owner edits them; the writer reads the newest version each time and always takes the next part that isn't made yet. When a map is told to its end, the series is finished.
- **Memory**: every finished script leaves a record with its post: what happened, how it ended, everybody with their looks and what they know, places and things, open threads, used jokes and views. The next writer reads all of it. A part that is thrown away takes its record with it.
- **Continuity check**: another agent holds each script against the map and the memory. Something missing, contradicted, told too early or told twice goes back to the writer, and a script that still breaks the story after the last round is not filmed.
- **Looks**: the code and pictures of finished parts are kept (`kept/` in storage), and the director of a later part copies the people, places and things from them.

## Thumbnails
The last step of the film job (for an episode a small job of its own once all chapters are finished): an artist draws three thumbnails with the film's own people and things, another agent sees them large and tiny and sends them back until one is good. The best goes on YouTube, all three are kept with the post (`spec.custom.ithihasa.cover`). An episode's thumbnail always says the series and the episode number, a Hanuman Chalisa Short's the series and the verse; any other Short's says one to four curious words. Lettering: `cover(...)` in `text.py`; the bar: `reference-cover.jpg`. YouTube takes thumbnails for Shorts since November 2026; the channel has to be phone-verified.

One film is made at a time. If the Claude plan limit is reached, the film keeps its state and goes on later.
## Weekly episodes
One episode a week, on Sunday: 8 to 10 minutes in wide picture (some 5 to 6; `length` in the story map), 5 to 8 chapters of 60 to 75 seconds, always the next part of a series marked `long` in the settings. With `episodes_per_week: 1` one epic is told to its end before the next begins, in the order of the settings: first the Mahabharata, then the Ramayana. Three Shorts a week on the days in `style.post_days` (Tuesday, Thursday, Saturday); Tuesday's is the next part of the Hanuman Chalisa.

1. **Written as a whole** (`planEpisode` in `store.ts`): the next part of the story map, read in the texts, three ways to build it, then every chapter with every shot. It starts in the middle of the action, goes back, and ends the way the map says (cliffhanger, hook or rest). The characters act it out in their own voices (at least half of all words, at least three people, at least one woman); the narrator has at most a quarter of the time, and about 40% of an episode has no words. Who has which voice: `worker/ithihasa/voices.json`; what a part gives somebody new is kept in its record and used again. Checked against the source by a second agent and watched once by a first-time viewer, who also says whether they would stay after 20 seconds and press on the next episode.
2. **Filmed chapter by chapter.** Each chapter is its own film job with the same narrator, director and critic as a Short, compared with `reference-wide.jpg` (the sample scene `films/eye.py`). Later chapters see and reuse what earlier ones drew. A chapter that isn't good enough is made again without touching the others.
3. **Cut together** (`cut.ts`): sound runs on from chapter to chapter, an editor watches the whole and can send single chapters back, then the YouTube chapter list is made.
4. **Uploaded early**, set to go public at the episode's time. YouTube has no setting for Premieres in its API, so the owner gets a message with the link to tick "Set as Premiere".

Finished files are kept in a draft GitHub release (`masters.ts`) until YouTube has them; Feedloop's storage only holds a small preview.

## Characters: one look, one voice, in the whole channel

Every film, Short or episode, leaves a record (`spec.custom.ithihasa.record`: who is in it, how they look, who speaks with which voice). `channelFilms()` and `cast()` in `series.ts` make one list of all characters of the channel from it. The writer gets that list, a checker holds every new script against it, and the director gets the drawings themselves out of the library. The best-known sixty are fixed in the kit (`WHO`).

### The library

When a film or chapter is finished, everything it drew is saved by itself: its people, places and things under their names, and every single shot as a scene (`worker/ithihasa/library.py`, `worker/src/ithihasa/library.ts`; one archive in `kept/`, the list in `worker_state` `ithihasa:library:<channel>`). Later films call them by name, `get('ganga')`, `get('scene f7c5cdb6_ch1 river')`, and get the very same code, not a copy. The writer sees the list and uses the names. The check turns a film down that draws something again that is in there. A place even keeps the trees and pillars it had in its first film.

Before the kit is changed: `FILM=wide python3 library.py <folder of the archive>` (and without FILM for the Shorts) draws everything again and names what would look different. Nothing in the library may change its look.

`worker/ithihasa/voices.json` is the cast of voices: 18 designed voices (no real people), 12 male and 6 female, and who has which. Each was recorded once in six moods in ONE take, the way Interdimensional Comics casts its actors (`worker/scripts/cast_voices.py`), so it is the same throat calm, angry, sad, happy, whispering and afraid. VoxCPM2 (the gentle narrator's engine: English and Hindi in one model, so names are said right) speaks every line like the recording of its mood, with the acting note of the line; every line is heard back and said again when a word is wrong. The mouth of whoever speaks moves with the sound by itself (`lips` in `studio.py`).

## Solid things

`worker/ithihasa/touch.py` knows how thick everybody is. Before a picture is drawn, whatever a hand holds is turned clear of its owner, and hands lie on other people instead of going into them. `check` then measures every solid thing against every person and tells the director what goes where, how deep, and which way to move it. `python3 hands.py` tries every weapon in every movement.

## Something wrong in a finished film

Queue → the video → **Fix something**: one sentence, for an episode with the time ("2:14 the arrow goes through his arm"). The film goes back with its code, its voices and that sentence; the director changes only that (`sendBack` in `film.ts`). Of an episode only that chapter is made again, then it is cut together anew. Works until the video is uploaded.
