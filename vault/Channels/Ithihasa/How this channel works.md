---
type: "channel-notes"
channel: "Ithihasa"
tags: ["how-it-works"]
---
# How Ithihasa works

1. **Writer** (`worker/src/ithihasa/store.ts`, hourly run). Picks a moment that was never told, reads the passage in a translation of the source text, writes three versions, keeps the best. A second agent checks every claim against the text, and a first-time listener says where they got lost and whether they laughed. On a series day (channels.style.ithihasa) it writes the next part of that series.
2. **Film job** (`worker/scripts/ithihasa-film.ts`, its own GitHub job, takes hours). The narrator speaks. The director writes the film with the kit in `worker/ithihasa/`, sees a sheet of every shot plus exact measurements, and fixes it over several looks. A separate critic compares it with the Bhim film (`worker/ithihasa/reference.jpg`, which counts as an 8) and sends it back until it scores 8 with nothing left to fix.
3. **Delivery** (`worker/scripts/ithihasa-deliver.ts`). The Reviewer watches it. Approved films are scheduled; others go back with the list of problems, three tries at most, and are then dropped.

One film is made at a time. If the Claude plan limit is reached, the film keeps its state and goes on later.
## Weekly episodes
One episode a week, on Sunday: 5 to 6 minutes in wide picture, always the next part of a series marked `long` in the settings. With `episodes_per_week: 1` the Mahabharata and the Ramayana take turns (the one with fewer parts goes next). Three Shorts a week on the days in `style.post_days` (Tuesday, Thursday, Saturday); Tuesday's is the next part of the Hanuman Chalisa.

1. **Written as a whole** (`planEpisode` in `store.ts`): what happens next in the texts, three ways to build it, then 5 or 6 chapters with every shot. The narrator may speak through at most half of it. Checked against the source by a second agent and watched once by a first-time viewer.
2. **Filmed chapter by chapter.** Each chapter is its own film job with the same narrator, director and critic as a Short, compared with `reference-wide.jpg` (the sample scene `films/eye.py`). Later chapters see and reuse what earlier ones drew. A chapter that isn't good enough is made again without touching the others.
3. **Cut together** (`cut.ts`): sound runs on from chapter to chapter, an editor watches the whole and can send single chapters back, then the thumbnail and the YouTube chapter list are made.
4. **Uploaded early**, set to go public at the episode's time. YouTube has no setting for Premieres in its API, so the owner gets a message with the link to tick "Set as Premiere".

Finished files are kept in a draft GitHub release (`masters.ts`) until YouTube has them; Feedloop's storage only holds a small preview.
