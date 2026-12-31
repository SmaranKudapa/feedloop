---
type: "channel-notes"
channel: "Ithihasa"
tags: ["how-it-works"]
---
# How Ithihasa works

1. **Writer** (`worker/src/ithihasa/store.ts`, hourly run). Picks a moment that was never told, reads the passage in a translation of the source text, writes three versions, keeps the best. The narrator leads and the characters say 2 to 5 lines in their own voices. Then the script reviewer reads it (below). On a series day (channels.style.ithihasa) it writes the next part of that series. A Short of its own never takes a scene that the weekly episodes are about to tell.
2. **Film job** (`worker/scripts/ithihasa-film.ts`, its own GitHub job, takes hours). The narrator speaks. The director writes the film with the kit in `worker/ithihasa/`, sees a sheet of every shot plus exact measurements, and fixes it over several looks. A critic compares the drafts with the Bhim film (`worker/ithihasa/reference.jpg`, which counts as an 8) up to three times, so the director can improve them. That is advice: it never turns a film down.
3. **Delivery** (`worker/scripts/ithihasa-deliver.ts`). The finished film is uploaded and scheduled. Nobody reviews it and nobody turns it down (Smaran, Dec 30 2026). Only a film that technically could not be finished goes back in line, three times at most.

## The script reviewer
The only reviewer (`worker/src/ithihasa/script-review.ts`). It reads the script before anything is drawn, and nothing is filmed until it passes. Four readers at the same time: a scholar opens the source texts (accuracy, and the other way round: what does the text say right before each moment, the order, question, condition or reason it hangs on, and is that in the script?); the keeper of the series holds it against the story map, the memory and all characters of the channel (continuity); an editor goes through a checklist (is everything in it: setup and payoff, who is where, what is in whose hand, from shot to shot); somebody who never heard the story says whether they follow, laugh and stay. The writer mends it and it is read again. After two full readings only the points that are still open are looked at, and it never blocks a film for good: after the last round the best version is filmed and what is still open is written in the activity log.

## Changing something in a finished film
Queue, "Edit", and say what is wrong ("0:44 the branch jumps up", "Drona sounds bored at 0:12"). It goes back with its code and voices; only that is changed, without critic or new thumbnail. If the note is about what is said, only those lines are spoken again. Of an episode only the chapters you mean are made again, then it is cut together anew.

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

1. **Written as a whole** (`planEpisode` in `store.ts`): the next part of the story map, read in the texts, three ways to build it, then every chapter with every shot. It starts in the middle of the action, goes back, and ends the way the map says (cliffhanger, hook or rest). The characters act it out in their own voices (at least half of all words, at least three people, at least one woman); the time is balanced: about two fifths characters talking, about two fifths with only sounds and music, the narrator between a tenth and a quarter (`CHAPTER` in `plan.ts` checks it). Who has which voice: `worker/ithihasa/voices.json`; what a part gives somebody new is kept in its record and used again. The script reviewer reads the whole of it; the first-time viewer also says whether they would stay after 20 seconds and press on the next episode.
2. **Filmed chapter by chapter.** Each chapter is its own film job with the same narrator, director and critic as a Short, compared with `reference-wide.jpg` (the sample scene `films/eye.py`). Later chapters see and reuse what earlier ones drew. A chapter that fails is tried again without touching the others.
3. **Cut together** (`cut.ts`): sound runs on from chapter to chapter, then the YouTube chapter list is made.
4. **Uploaded early**, set to go public at the episode's time. YouTube has no setting for Premieres in its API, so the owner gets a message with the link to tick "Set as Premiere".

Finished files are kept in a draft GitHub release (`masters.ts`) until YouTube has them; Feedloop's storage only holds a small preview.

## Characters: one look, one voice, in the whole channel

Every film, Short or episode, leaves a record (`spec.custom.ithihasa.record`: who is in it, how they look, who speaks with which voice). `channelFilms()` and `cast()` in `series.ts` make one list of all characters of the channel from it. The writer gets that list, a checker holds every new script against it, and the director gets the drawings themselves out of the library. The best-known sixty are fixed in the kit (`WHO`).

### The library

When a film or chapter is finished, everything it drew is saved by itself: its people, places and things under their names, and every single shot as a scene (`worker/ithihasa/library.py`, `worker/src/ithihasa/library.ts`; one archive in `kept/`, the list in `worker_state` `ithihasa:library:<channel>`). Later films call them by name, `get('ganga')`, `get('scene f7c5cdb6_ch1 river')`, and get the very same code, not a copy. The writer sees the list and uses the names. The check turns a film down that draws something again that is in there. A place even keeps the trees and pillars it had in its first film.

Before the kit is changed: `FILM=wide python3 library.py <folder of the archive>` (and without FILM for the Shorts) draws everything again and names what would look different. Nothing in the library may change its look.

`worker/ithihasa/voices.json` is the cast of voices: 27 designed voices (no real people), 19 male and 8 female, and who has which. Each was recorded in ONE take in several moods (`worker/scripts/cast_voices.py`), so it is the same throat calm, angry, sad, happy and afraid; a mood without a recording is acted from the calm one. **No effect is ever put on a voice** (Smaran, Dec 30 2026): no pitch, no made-up whisper, no echo, no tone shaping. A voice that is wrong is recorded again. `approved` in `voices.json` are the voices Smaran likes (Arjuna, Karna, Ravana, Shakuni and the women); they are never recorded again. VoxCPM2 (the gentle narrator's engine: English and Hindi in one model, so names are said right) speaks every line like the recording of its mood, with the acting note of the line; every line is heard back and said again when a word is wrong or when it does not sound like a person (`worker/scripts/human.py`). The mouth of whoever speaks moves with the sound by itself (`lips` in `studio.py`).

## Solid things

`worker/ithihasa/touch.py` knows how thick everybody is. Before a picture is drawn, whatever a hand holds is turned clear of its owner, and hands lie on other people instead of going into them. `check` then measures every solid thing against every person and tells the director what goes where, how deep, and which way to move it. `python3 hands.py` tries every weapon in every movement.

## Something wrong in a finished film

Queue → the video → **Fix something**: one sentence, for an episode with the time ("2:14 the arrow goes through his arm"). The film goes back with its code, its voices and that sentence; the director changes only that (`sendBack` in `film.ts`). Of an episode only that chapter is made again, then it is cut together anew. Works until the video is uploaded.

## Settings and battles
`worker/ithihasa/land.py` holds the grand settings (the city on the Ganga, the falls, the mountain ledge, the great hall, Kurukshetra) and the parts to build new ones; `worker/ithihasa/action.py` holds what fights are made of (impact frames, slow motion, a camera that rides along, sparks, dust, arrow storms, armies). The samples are `films/settings.py` and `films/karna.py`; the rules for the director are in `GUIDE.md` ("Settings worth looking at", "War and fights"). A battle never shows blood or wounds, and never flickers.

## Easy to follow
The writer gets `CLEAR` (`worker/src/ithihasa/store.ts`); `unclear()` in `plan.ts` turns a script down when nothing leads into the story after the opening or when, in a Short, too many of the narrator's sentences stand alone (an episode takes its time, `CLEAR_EPISODE`: joining words only where they are needed); the first-time viewer among the script readers names every place where they got lost, and those are mended before filming. **Edit** on a finished film understands a note about the story itself ("I couldn't follow it"): the script is told anew and the drawn pictures stay.

## Hits, loose movement and extras (Dec 31 2026)
- **Hits.** Twice something hit the air above a head: both times the film used a guessed height, and nothing measured it. `worker/ithihasa/hits.py` now works out where a flying thing meets the real surface of a person (`touches`, `crown_of`, `tossed`), and `check` reports `air hit` when something turns or stops without touching anything, or when an impact frame comes while the thing is still away from its target. The limits for things going through each other are stricter too.
- **Loose movement.** `loosen()` and `drag()` in `solid.py`: breath, a trunk that goes along with the hands, bent arms that sway, loose wrists, hair and silk that trail. The engine looks at where everybody was 0.11 seconds earlier. `gesture()` in `studio.py` moves a hand in a curve.
- **Extras.** `legion()` in `land.py`: near soldiers are whole people of the cast (`fighter`), the others simpler figures with faces (`trooper`), each with his own step, speed and temper.
- **Captions.** `name()` for people, `where()` for places and times (`text.py`), both at the top.
