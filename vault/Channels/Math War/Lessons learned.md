---
type: "lessons"
channel: "Math War"
niche: "Math ball fights: math concepts battle with abilities based on what they do in math"
updated: "2027-01-02"
tags: ["lessons", "qa"]
---
# Lessons learned (Math War)

Rules the reviewer agent learned from bad videos, plus your own. The ideator and reviewer follow every one. Edit or delete them on the dashboard (Strategy tab).

## All videos
- Captions must not single out the eventual winner's advantage or claim a fate for any fighter that the fight doesn't show. _(caught 5×)_
  - e.g. The caption "eˣ is its own derivative. x³ and x² aren't so lucky." points viewers to eˣ before they watch, and eˣ is the announced winner. It also implies x³ and x² suffer against d/dx, but both survive with more HP (67 and 85) than eˣ (38).
- Check the full channel history, across seasons, and never pair two balls that have already fought. _(caught 2×)_
  - e.g. Repeat matchup: the channel history has a 2026-12-25 Math duel, "Can √x beat x²?" (√x, x², won by √x). This video is the same pair with the same result, so returning viewers would feel they were shown a rerun.
- Before planning a duel, check the channel's history and never reuse a pair of balls that has already fought, however the title is worded. _(caught 2×)_
  - e.g. n! vs eˣ was already a Math duel on 2026-12-24 ("Can n! beat eˣ?", eˣ won). This is the same matchup with the same result, and returning viewers would feel they have already seen it.
- Generate the title and caption from the final competitor list, and re-check them whenever a competitor is swapped. _(caught 1×)_
  - e.g. The title "Can factorial beat e to the x?" and the caption ("factorial or e to the x?") name e to the x, which never appears. Every frame shows n! against % (Percent).
- A caption's question must be open about who wins, so never ask who carried, clinched or saved a side before the video has shown the result. _(caught 1×)_
  - e.g. The caption ends with "Which constant carried the team?", which takes for granted that pi and e win. It answers the title's question "Can pi and Euler's number take down infinity?" before the viewer has watched.

## Math duel
- The title, caption and hook must describe exactly the competitors on screen. Don't promise a number of opponents or name fighters that aren't in the video. _(caught 5×)_
  - e.g. The title ('eˣ vs the 3 things that can stop it'), the hook ('survive 3 at once?') and the caption (ln, d/dx or ∫) promise three opponents. The video is a single 1v1 against lim, and ln, d/dx and ∫ never appear. Viewers will feel baited.
- Caption, title and hook may only name the competitors on screen, or a bracket that is actually shown. _(caught 4×)_
  - e.g. The caption asks "Who should win the whole bracket: π, e, i or φ?". This names i and φ, which never appear in the video. The end card also shows no bracket.
- Only mention a stage or bracket in the title or caption if the video actually shows the stage chip and bracket. Otherwise describe just the two fighters. _(caught 1×)_
  - e.g. The title says "Quarterfinal 1" and the caption says "one spot in the semis" and "win the whole bracket". The video has no stage chip and no bracket screen. The end card shows only WINS and 1-0, so the viewer sees a plain duel.

## Engine problems (need a code fix, the ideator can't avoid them)
- [Math duel] Move-name chips, multiplier labels and damage numbers need collision avoidance. Stagger or offset them so they never overlap each other or the balls. _(seen 1×)_
- [Boss fight] In a Boss fight, make the winner rule clear and fair. Either show the challengers' team win, or pick the winner by something visible, such as the finishing hit or the most damage dealt, and show that on screen. Don't crown a low-HP ball over a healthier survivor without a visible reason. _(seen 1×)_
- [Math duel] Fix the move-explanation text so it is never truncated mid-number: shorten the string (e.g. "shots worth 1, 2, 6, 24…") or auto-fit or wrap it, and cut only at whole tokens. _(seen 1×)_
- [Math duel] Fix the HP-bar move explanation so it is never truncated mid-number: shorten the string (e.g. "shots worth 1, 2, 6, 24…") or auto-fit and wrap the text, and fail the render if any explanation gets clipped. _(seen 1×)_
- [Boss fight] Fix the n! move explanation so it never truncates a number mid-value: show '1, 2, 6, 24, 120…' (shortening the wording if needed), or '1, 2, 6, 24…' if the shots cycle. _(seen 1×)_
- [Boss fight] When the challengers win a Boss fight, the end screen must show every surviving challenger together as the winning team (each with its record, fallen teammates included or marked), not a single ball. _(seen 1×)_
- [Boss fight] Boss fight winner screen: when the challengers win, show every challenger on the winning team (all surviving and fallen allies) together with a team "WIN" and each one's record, not a single ball. _(seen 1×)_
- [Boss fight] On a Boss fight win by the challengers, the winner screen must show all challengers on the team as winners (all their icons, 'TEAM WINS' or 'WIN', and each one's record), not just one ball. _(seen 1×)_
- [Tournament] Pace fights between two close-range attackers: steer the balls into each other or have them fire only when in range, so the first hit lands within about 3-4 s and HP keeps changing every few seconds. Reject and re-simulate any fight with a longer dry spell. _(seen 1×)_
- [Tournament] Make short-range attackers actually meet: steer Zero and Pi toward each other (or add mild homing or a larger reach for the Times zero aura and the orbit) so HP drops at least every 3-4 seconds, and reject simulation runs with a no-damage gap over about 5 seconds. _(seen 1×)_
