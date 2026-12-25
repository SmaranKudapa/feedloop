---
type: family
family: "news"
tags: [family, engine]
---
# 3D news skits engine

Turns a written plan into a 3D skit (`worker/src/render/news/`, planning in `worker/src/news/store.ts`, family `news` in `worker/src/families.ts`). Facts about what it does, not taste: each channel's taste lives in its Channel instructions.

- Stories: found by web search, at most 7 days old, read in the article itself, never used twice. Unused ones are kept, so one search feeds several videos.
- A plan is a cast, props and 7 to 18 shots. Each shot has a line, a place, a mood, a camera, who stands where, and moves and sounds timed on words.
- Places: field, cave, street, town square, store, classroom, police room, living room, office, stage, airport. People (hats, clothes, things in hand) and animals (cow, calf, cat, dog, pig, goat, horse, raccoon, bear). About 40 props; anything else is built from simple shapes.
- Before rendering, every shot is drawn once. Overlaps and people outside the picture are measured, and the planner sees the pictures and fixes the plan.
- The reveal is drawn by the engine: a newspaper with the headline, one fact and the source, and the line always starts with "This is a true story."
- The channel's cow stands in the background or at a window by itself. If a plan forgets it in the ending, a short shot of it is added.
- Voice: Kokoro `am_puck`, free, on the worker. A line can be chopped in the middle of its last word. All music and sounds are made in code, so nothing needs a licence.
- Drawn in headless Chrome without a graphics card: about 9 seconds of work per second of video.
- Try a plan without the database: `npm run news:sample -- src/news/samples/and-steve.json /tmp/out` (add `--sheet` for one picture per shot).
