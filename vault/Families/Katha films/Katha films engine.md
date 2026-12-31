---
type: family
family: "katha"
tags: [family, engine]
---
# Katha films engine

Makes old Indian tales into wordless one-minute films (`worker/src/render/katha/`, planning in `worker/src/katha/`, family `katha` in `worker/src/families.ts`). It is the engine of *Hanuman's Leap*, the film made with Smaran on December 28 and 29, 2026. Facts about what it does, not taste: a channel's taste lives in its Channel instructions (a new channel starts with the rules he gave while that film was made).

- **The standard.** `render/katha/films/hanumans-leap.js` is the approved film in the engine's own format. Agents read all of it before they draw, and it has to keep rendering exactly the same: check that after every change to the engine.
- **How a film is made.** 1. Pick a tale and check it against its source. 2. A storyboard on the beat grid. 3. A second director rewrites whatever isn't excellent. 4. New creatures, things and people are designed and looked at. 5. The shots are written five at a time; every one is drawn, measured and fixed. 6. A stranger who knows nothing tells what they saw, and the weakest shots are rebuilt.
- **It takes several runs.** Planning stops after about 35 minutes so other channels get their turn, and goes on from the saved step in the next run.
- **Measured in every shot:** does the code run, is everybody still moving at the cut, do faces cover each other, is the main face in the picture, is the picture empty or standing still, are there words that aren't the title, a name or a sound. **Over the whole film:** enough big places with small figures, dark and colourful parts, length, impact frames on cuts. **Music:** strokes on the beat, the same rhythm in every bar.
- **Built into the drawing, so no agent has to remember it:** breathing and follow-through, necks, palms and backs of hands, fists that close round a handle, small things held between thumb and fingers, one horizon for sea and land, Hanuman's happy face.
- **Music** is composed for each film (`worker/scripts/katha_score.py`): the urumi groove Smaran sent as a reference (or kuthu), played on real drum samples, a melody in the drums' rhythm in one of seven ragas, hits on the impact frames and the smooth urumi groan where something grows or bursts out.
- **The channel's own drawings.** What was designed for an approved film is kept, so the next film can use the same Garuda again.
- **Safety.** Shots are code an agent wrote, so they run in a child process without keys that can only touch its own folder.

## Changing a finished film

- The reviewer never starts a film over: only the shots it is about are redrawn, up to 3 tries.
- The owner can do the same: Queue, **Edit**, and say it in his own words. Shots, timing, music, words and the caption can all change. The reviewer checks that the change is there. The film keeps its posting time if it is ready before then, and the version from before stays until the new one passes (it can be brought back for a day under earlier versions).
- A finished film stays saved until it is approved, so a run that stops goes on with the same film.
- Code: `worker/src/katha/edits.ts` and `repair` in `worker/src/katha/store.ts`.

## Pace (Dec 31 2026)

- At most 60 seconds, 14 to 20 scenes, most of them 3 to 5 seconds. The channel's first film had 33 scenes and went by too fast for somebody who didn't know the tale.
- Hanuman's Leap keeps its own faster cut: the owner approved it as it is.

## A film the owner approved himself

- It goes in the queue with worker_state `katha:post:<post id>` = `{ owner: '<file in render/katha/films>', idea, slot }`. It is rendered as it is, with its own soundtrack (`<file>.m4a`) when there is one, and the reviewer doesn't judge it.
- When films miss their time, the whole line moves back, so they go out in the order they were in.
