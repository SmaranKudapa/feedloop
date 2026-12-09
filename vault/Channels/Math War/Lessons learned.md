---
type: "lessons"
channel: "Math War"
niche: "Math ball fights: math concepts battle with abilities based on what they do in math"
updated: "2026-12-09"
tags: ["lessons", "qa"]
---
# Lessons learned (Math War)

Rules the reviewer agent learned from bad videos, plus your own. The ideator and reviewer follow every one. Edit or delete them on the dashboard (Strategy tab).

## Math duel
- The title, caption and hook must describe exactly the competitors on screen. Don't promise a number of opponents or name fighters that aren't in the video. _(caught 2×)_
  - e.g. The title ('eˣ vs the 3 things that can stop it'), the hook ('survive 3 at once?') and the caption (ln, d/dx or ∫) promise three opponents. The video is a single 1v1 against lim, and ln, d/dx and ∫ never appear. Viewers will feel baited.
- Caption, title and hook may only name the competitors on screen, or a bracket that is actually shown. _(caught 2×)_
  - e.g. The caption asks "Who should win the whole bracket: π, e, i or φ?". This names i and φ, which never appear in the video. The end card also shows no bracket.
- Only mention a stage or bracket in the title or caption if the video actually shows the stage chip and bracket. Otherwise describe just the two fighters. _(caught 1×)_
  - e.g. The title says "Quarterfinal 1" and the caption says "one spot in the semis" and "win the whole bracket". The video has no stage chip and no bracket screen. The end card shows only WINS and 1-0, so the viewer sees a plain duel.

## Engine problems (need a code fix, the ideator can't avoid them)
- [Math duel] Move-name chips, multiplier labels and damage numbers need collision avoidance. Stagger or offset them so they never overlap each other or the balls. _(seen 1×)_
- [Math duel] Graph moves must draw the exact labelled function (correct orientation and growth direction, no random mirroring or rotation), with the formula label matching the curve. _(seen 1×)_
