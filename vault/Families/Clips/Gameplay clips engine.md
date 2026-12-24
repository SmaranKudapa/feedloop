---
type: family
family: "clips"
tags: [family, engine]
---
# Gameplay clips engine

Cuts moments out of real recordings (`worker/src/clips/`, `worker/src/render/clip.ts`, family `clips` in `worker/src/families.ts`). Facts about what it does, not taste: each channel's taste lives in its Channel instructions.

- Footage is added on the dashboard (channel, References) with the reason it may be used. No permission on record, no video.
- Moments are found by sound: loud compared with the two minutes around it, and sudden hits. Black and frozen pictures are dropped. Speech is not understood, so a quiet joke is missed.
- A file of 8 to 30 seconds counts as one moment: its owner already cut it.
- Claude sees six frames of each moment and never hears the sound; while editing it gets the loudness at each frame, so it can place a cut on a scream. Short ready-made files are compared up to six at a time. It then sees the chosen cut frame by frame (up to 90 frames with their times) and edits it.
- The edit (`worker/src/clips/edit.ts`): hits (freeze, zoom, flash and a sound; the last one is the biggest), a counter with one slot per hit, timed captions, cut-out dead time, a moving crop. How much of it a channel wants is in its Channel instructions.
- Sounds (bell, boom, whoosh, pop, riser) are made in `worker/src/clips/sound.ts`, so they need no licence.
- Clips are 8 to 45 seconds. "Perfectly cut" clips (`clip_cut`) are 4 to 15 seconds and stop dead on the scare or scream: no counter, no last freeze, no fade. Footage with an end line can't stop dead, so this kind is never picked for it.
- The crop stays still unless the edit gives it points to glide between.
- Layouts: crop (fills the screen), tall (nearly half the width, blurred strips above and below), square and wide (over a blurred copy), stack (face camera above the game).
- On screen: the credit "Clip: <creator>" low on the left, the captions and the hit counter. When the footage has an end line (what a campaign wants viewers told), it closes the video for 2.4 seconds. No subtitles.
- Paid clips have a "Paid ad" label low on the left, right above the credit, the whole time, and are tracked per campaign in the Payouts list.
- The caption always carries the credit, the footage's own caption line, and starts with #ad when the clips are paid.
