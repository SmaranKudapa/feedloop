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
- Claude sees six frames of each moment, never the sound.
- Clips are 8 to 45 seconds. The crop stays still for the whole clip.
- Layouts: crop (fills the screen), square and wide (over a blurred copy), stack (face camera above the game).
- On screen: the credit "Clip: <creator>" low on the left, and an optional hook for the first 3 seconds. When the footage has an end line (what a campaign wants viewers told), it covers the last 3 seconds. No subtitles.
- Paid clips have a "Paid ad" label low on the left, right above the credit, the whole time, and are tracked per campaign in the Payouts list.
- The caption always carries the credit, the footage's own caption line, and starts with #ad when the clips are paid.
