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
- Acting: 29 expressions, 34 poses, 32 gestures and 6 ways to walk, all blending into each other (`worker/src/render/news/moves.js`). A feeling shows in the body as well as the face. The writer can invent a move from key frames ("move"), pick up and throw things, and put comic marks above heads.
- Cartoon physics: coyote (hang in the air, look down, drop), zip, flatten, boing, wild_take, steam, stars, soot, plus an anvil, a bomb, dynamite and a trampoline. Each move brings its own sound.
- A sound effect belongs to its scene and fades out before the next one.
- The reveal is drawn by the engine: a newspaper with the headline, one fact and the source, and the line always starts with "This is a true story."
- After the reveal come one or two "explain" shots that show and say how it really happened, then the ending. A plan lists at least 3 true facts the narrator says out loud ("facts").
- The channel's cow stands in the background or at a window by itself. If a plan forgets it in the ending, a short shot of it is added.
- Voice: Kokoro `am_puck`, free, on the worker. A line can be chopped at the end of its last word; the whole word stays on screen with a dash for up to a second. All music and sounds are made in code, so nothing needs a licence.
- Pronunciation: misaki and spaCy read each word in its sentence ("he lives here" / "nine lives"). Names or odd spellings can be respelled for the voice only ("say_as"). They live in their own Python (`~/news-venv`), made on first use.
- Pauses are measured and topped up: at least 0.36 s after a sentence. Everything else keeps the voice's own flow at speed 1.08; only a line faster than 7.2 syllables a second is spoken again, a little slower. Word times come from the model itself, so captions match the voice.
- Music runs through the whole video. It only stops for a cut-off, or for the pause after a line in a shot with music "none".
- Drawn in headless Chrome without a graphics card: about 9 seconds of work per second of video.
- Try a plan without the database: `npm run news:sample -- src/news/samples/the-witness.json /tmp/out` (add `--sheet` for one picture per shot).
