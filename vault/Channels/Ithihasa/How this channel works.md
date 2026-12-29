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
Long weekly episodes (wide picture, Premieres) are not built yet: until then the series parts are Shorts.
