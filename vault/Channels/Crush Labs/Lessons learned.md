---
type: "lessons"
channel: "Crusher Labs"
niche: "2D crusher simulations"
updated: "2026-12-30"
tags: ["lessons", "qa"]
---
# Lessons learned (Crusher Labs)

Rules the reviewer agent learned from bad videos, plus your own. The ideator and reviewer follow every one. Edit or delete them on the dashboard (Strategy tab).

## Hook trap
- In hero videos, only use a run where the hero survives well into the video (at least about half of it, through several box closes with a crowd around it). _(caught 2×)_
  - e.g. Wolverine is on screen only in frames 1-2 (count 1). By frame 3 (count 6) the yellow ball has been crushed, and frames 3-12 are an anonymous crowd. The title's question is answered within roughly the first 8-12s, leaving no one to root for over the remaining 35s or so.
- Pick a run where the hero survives at least about half the video, through several box closes with a crowd around it (lesson 1). _(caught 1×)_
  - e.g. The green hero is alive in frames 1-2 and gone by frame 3 (7 balls), so it dies in roughly the first 4-8 s of 46 s. The title's 'Will it last?' is answered almost at once, and 'THIS GREEN BALL IS YOUR 2027 RESOLUTION' stays for the rest of the video with no such ball on screen. Later small teal-gree

## Floating cog
- In Floating cog, titles and hooks must ask about the balls filling or bursting the ring, or the final crush count, and never claim the cog will fill the ring. _(caught 2×)_
  - e.g. The title "How many crushes until the cog fills the ring?" promises a payoff the video never shows. The cog is still only about a quarter of the ring's width at 560 crushed, the format caps it at half the ring, and what actually fills the ring and triggers the explosion is the balls. A viewer waitin

## Team crush
- Only post a Team crush run where the lead changes at least once and the trailing team stays within reach until late; re-roll the seed if one team runs away early. _(caught 1×)_
  - e.g. The race is one-sided. Android is ahead from the second frame (2 vs 1), then 26 vs 7, 109 vs 29, 430 vs 123 and finally 2,414 vs 681. There is never a lead change, even though lead changes are the point of this format, so the winner is obvious in the first third.

## All videos
- Titles and captions should only ask viewers to guess a number the video actually shows, such as the final ball count in ring crusher formats. _(caught 1×)_
  - e.g. The title ("How many hammer slams until the ring explodes?") and the caption ("Guess the slam count before it blows") promise a slam-count answer. The only counter counts balls (1 up to 3,451), so a viewer who guessed never gets the answer unless they counted every slam by hand.

## Engine problems (need a code fix, the ideator can't avoid them)
- [Beat blocks] The hero ball must stay identifiable all video (bigger, a strong glow or halo, a colour not reused by generation balls). When it is crushed, show it clearly, or show that it is still alive at the explosion. _(seen 1×)_
- [Hook trap] The hero ball must be clearly distinguishable at all times: larger, with a strong halo or trail, and never a colour shared with generation balls. The tagline must not name a colour that other balls also use. _(seen 1×)_
- [Scoop crusher] In hero videos the hero ball must stay identifiable (distinct glow or ring, not a generation colour) and its fate (crushed, or survived to the explosion) must be visible or stated. _(seen 1×)_
- [Beat blocks] In hero videos, make the hero ball clearly visible for the whole video: larger, with a glow or halo and a bright outline. Show a clear moment when it is crushed, or still alive at the explosion. _(seen 1×)_
- [Hook trap] Draw the hero clearly larger, with a strong halo or outline on top of all balls and bars for as long as it lives, and give its death an unmistakable on-arena effect (slow beat, big green burst or shockwave that lingers) without adding text. _(seen 1×)_
- [Closing spiral] Make the spiral arms reach the ring wall and collide solidly with the balls, so each tightening drags them inward and visibly crushes the trapped ones at the centre, with a clear hit effect where the new balls burst out. _(seen 1×)_
- [Closing spiral] Show the arena visibly overstuffing to about 125%, with the ring bulging and reddening for long enough to read (at least about 0.5 s), before the burst, and don't let one final spawn wave jump straight from a half-empty arena to the explosion. _(seen 1×)_
- [Hook trap] Spawn the two plain balls alongside the hero in Hook trap, as the format describes, and make sure the first crush lands within the first few seconds (for example by aiming the first closes near the balls, without adding random events). _(seen 1×)_
- [Hook trap] When the hero is crushed, the engine should change or remove the hero tagline (for example fade it out or strike it through) and show a clear death moment on the hero. _(seen 1×)_
