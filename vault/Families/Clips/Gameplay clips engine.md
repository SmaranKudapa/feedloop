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
- A clip the reviewer turns down is first edited again on its own moment. Only when the moment itself is the problem is another one looked for, and the turned-down one never comes back.
- With no unused moment left, a video waits (shown as rendering) and goes on by itself once footage is added. System health asks for more footage once per channel.
- The edit (`worker/src/clips/edit.ts`): hits (freeze, zoom, flash and a sound; the last one is the biggest), a counter with one slot per hit, timed captions, cut-out dead time, a moving crop. How much of it a channel wants is in its Channel instructions.
- Meme edits: freeze zooms on one spot and captions that hold a beat before the punchline. Reaction faces (stickers, or a cutaway that fills the screen) exist too but are off unless `style.video.reactions` is set. The faces are in `worker/src/clips/reactions.ts`: Microsoft's Fluent emoji (MIT) for every channel, plus a mascot's own set when `style.video.reactions` names it (Diggy: `worker/src/clips/diggy.ts`). No film stills or photos of real people.
- Sounds (bell, boom, vine boom, whoosh, pop, riser, record scratch, crickets, airhorn, trombone) are made in `worker/src/clips/sound.ts`, so they need no licence. The one exception is the vine boom: the real sound, fetched from Remotion's public sound library when a clip needs it (no clear licence, so it isn't stored in the repo; if the site is down, a home-made boom takes its place).
- `style.video.captions` caps how many captions a channel's clips may have.
- Clips are 8 to 45 seconds. "Perfectly cut" clips (`clip_cut`) are 4 to 15 seconds and stop dead on the scare or scream: no counter, no last freeze, no fade. Footage with an end line can't stop dead, so this kind is never picked for it.
- "Cold open" (`clip_teaser`) shows about a second from just before the payoff first, then a flash, then the clip from its start. "Instant replay" (`clip_replay`) shows the payoff once more at half speed after the end, closer and without game sound; an end line comes after the replay, not over it.
- Every slot tests one format (`worker/src/clips/tries.ts`): all formats get the same share until each has 8 videos, then their results set it, and never the same one twice in a row. A format that fits no good moment is passed over.
- Results are also compared by game and by kind of opening line (question, calm joke, statement). A game with at least 3 judged videos comes back up to 3 videos sooner or later.
- The crop stays still unless the edit gives it points to glide between.
- Layouts: crop (fills the screen), tall (nearly half the width, blurred strips above and below), square and wide (over a blurred copy), stack (face camera above the game).
- On screen: the credit "Clip: <creator>" low on the left, the captions and the hit counter. When the footage has an end line (what a campaign wants viewers told), it closes the video for 2.4 seconds. No subtitles.
- Paid clips have a "Paid ad" label low on the left, right above the credit, the whole time, and are tracked per campaign in the Payouts list.
- A campaign that wants its logo on screen gets it (`footage.logo_url`, a link to a picture anyone can open): on a dark plate right above the "Paid ad" label, the whole time. If the logo can't be fetched, the clip isn't made.
- The caption always carries the credit, the footage's own caption line, and starts with #ad when the clips are paid.
