---
type: family
family: "news"
tags: [family, engine]
---
# 3D news skits engine

Turns a written plan into a 3D skit (`worker/src/render/news/`, planning in `worker/src/news/store.ts`, family `news` in `worker/src/families.ts`). Facts about what it does, not taste: each channel's taste lives in its Channel instructions.

- Stories: one simple, absurd, true thing, from any year, that fits in a first line of at most 9 words and needs nothing explained ("This raccoon broke into a liquor store."), found by web search and read on a reliable page, never used twice. Each gets two strict 0-10 scores: how hard it is to believe (wow) and how little it needs explaining (simple); under 8 in either is dropped, and at most half are about animals. Old stories show their year on the newspaper. Unused ones are kept, so one search feeds several videos.
- A plan is a cast, props and 7 to 13 shots (about 9 to 12 is the aim: every cut makes a phone viewer find the people again). Each shot has a line, a place, a mood, a camera, who stands where, and moves and sounds timed on words.
- Places: field, cave, street, town square, store, classroom, police room, living room, office, stage, airport. People (hats, clothes, things in hand) and animals (cow, calf, cat, dog, pig, goat, horse, raccoon, bear). About 40 props; anything else is built from simple shapes.
- Before rendering, every shot is drawn once. Overlaps and people outside the picture are measured, and the planner sees the pictures and fixes the plan.
- Acting: 29 expressions, 34 poses, 32 gestures and 6 ways to walk, all blending into each other (`worker/src/render/news/moves.js`). A feeling shows in the body as well as the face. The writer can invent a move from key frames ("move"), pick up and throw things, and put comic marks above heads.
- Words and pictures match: every shot lists what its line names and which id shows it ("shows"). The plan check catches a missing thing, and the drawing is measured to see that it is really in the picture on that word.
- Nobody mimes: pulling, pushing, digging, typing, climbing and hammering are done to a named thing within reach. Whoever pulls gets a rope drawn from their hands. Any two things can be tied together.
- Cartoon physics: in at most two shots per episode, each with the event that causes it (ground gone: coyote; landed: flatten; explosion: soot; knock: stars). The moves: coyote (hang in the air, look down, drop), zip, flatten, boing, wild_take, steam, stars, soot, plus an anvil, a bomb, dynamite and a trampoline. Each move brings its own sound.
- A sound effect belongs to its scene and fades out before the next one.
- Nothing floats: small things are held in one hand (left, right) and go wherever the arm goes, everything else stands on something. Pieces of a built thing that don't touch, and things that hang in the air, are measured in every shot, reported to the writer, and checked again in the finished video.
- Writing order: pick the story, read up on it, then a table read: 5 complete, different scripts, each with one comic idea that runs through all of it; a strict second reader lists the lines that really get a laugh, picks one script and sharpens it; only then is it directed into shots, keeping the script's lines. (Until Dec 29 2026: 12 loose jokes, two of them built into a list of facts. The owner called the result soulless.)
- Easy to follow first (Dec 26 2026): the first three or four lines set up who, what they wanted and why, every line follows from the one before, people are named by role when "he" could be two people, one person keeps one look, and the key fact is never saved for the newspaper. Before the pictures are checked, a first-time listener hears only the narration and reports every line where they got lost; the writer fixes those with the measured problems. The plan check refuses more than 13 shots, more than 3 kinds of middle joke (two is the aim, a third only as one quick line), the reason said after the jokes start, and a story shot whose camera is on more than 3 things (background_guy and quiet_exit shots may show the whole room).
- The writer gets every sample joke in `worker/src/news/samples/` whole (script, plan, and why it works), plus one full episode (`episode-raccoon.json`). A new sample file is picked up by itself; it needs a `why_it_works`, and `approved: true` once the owner likes it.
- Every kind of joke is explained in `worker/src/render/news/humor.ts`: what it is, its beats, timing, why it is funny, how it goes wrong, and what it is good for. The writer reads all of them; the reviewer reads the ones a video uses and judges by the same text.
- A joke tagged in a plan has to be really built (a questioning needs its answer in a shot of its own, a build-up needs three steps), and a plan has to say out loud why somebody did it ("why").
- Jokes are obvious at once: a shot can punch in on a word ("zoom" in its camera, at most one per shot). Each joke in a plan names the one thing a viewer has to notice ("see"), and the drawing is measured: it has to be big, uncovered and above the caption for 0.6 s, or the plan goes back.
- Kinds of jokes include the black "four hours later" card (time_card) and cartoon physics (cartoon), each explained and with its own sample.
- Faces: 8 kinds of facial hair (mustache, pencil, handlebar, walrus, goatee, sideburns, beard, long beard).
- The reveal is drawn by the engine: a newspaper with the headline, one fact and the source, and the line always starts with "This is a true story."
- After the reveal comes one "explain" shot (two at most) that shows and says how it really went, then the ending. A plan lists at least 3 true facts the narrator says out loud ("facts").
- The channel's cow stands in the background or at a window by itself. If a plan forgets it in the ending, a short shot of it is added.
- Voice: Kokoro `am_puck`, free, on the worker. A line can be chopped at the end of its last word; the whole word stays on screen with a dash for up to a second. All music and sounds are made in code, so nothing needs a licence.
- Pronunciation: misaki and spaCy read each word in its sentence ("he lives here" / "nine lives"). Names or odd spellings can be respelled for the voice only ("say_as"). They live in their own Python (`~/news-venv`), made on first use.
- Pauses are measured and topped up: at least 0.36 s after a sentence. Everything else keeps the voice's own flow at speed 1.08; only a line faster than 7.2 syllables a second is spoken again, a little slower. Word times come from the model itself, so captions match the voice.
- Music runs through the whole video. It only stops for a cut-off, or for the pause after a line in a shot with music "none".
- Framing: the camera frames what it is on with their feet (or waist, in a close shot) just above the caption, so people fill the picture instead of the floor. Captions show the line two or three words at a time (a group ends at a comma or full stop), the coming words faint until they are said.
- The reviewer gets the script shot by shot and compares it with the frames, and looks at the frames around every cut. A line that skips a step, an unclear "he" or "they", a key fact first heard at the newspaper, a person who changes look, or faces too small to read on a phone is a major problem, not a minor one.
- The scout's trend search is off for this family: stories come from the web search above, and nothing reads those trends.
- Pace: at most two joke pauses (each under a second; the shot where the thing goes off is not a pause) plus a short beat on the last shot, about 6.5 s without narration in all, and at most 18 words on the newspaper. The plan check counts them and the finished video is measured.
- Drawn in headless Chrome without a graphics card: about 9 seconds of work per second of video.
- Try a plan without the database: `npm run news:sample -- src/news/samples/the-witness.json /tmp/out` (add `--sheet` for one picture per shot).
