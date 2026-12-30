---
type: "lessons"
channel: "Fun Sims"
niche: "2D Simulations"
updated: "2026-12-30"
tags: ["lessons", "qa"]
---
# Lessons learned (Fun Sims)

Rules the reviewer agent learned from bad videos, plus your own. The ideator and reviewer follow every one. Edit or delete them on the dashboard (Strategy tab).

## All videos
- Plan a tight vertical layout: no big empty areas or dead track stretches. Make competitors large relative to the arena or track width, and make flags readable on a phone. _(caught 204×)_
  - e.g. merged from earlier reviews
- Title and caption name only the actual competitors, with a single call to action. Don't hint at the winner or answer, and don't use giant, tiny or underdog wording. For guess-the-shape videos, leave the answer's name and flag emoji out of the title and caption. _(caught 104×)_
  - e.g. merged from earlier reviews
- The hook, title and caption must name the same stat the fighters are sized by (e.g. "Does the biggest country win?" for land area). Never write a hook about a different stat than the data. _(caught 2×)_
  - e.g. The hook says "Does the biggest population win?" and the title says "Population Arena". The sizes and the final leaderboard are LAND AREA. Viewers guess on population and then see a land-area board, and they feel cheated or confused. Vietnam wins with the smallest area, and its population is not the
- Never reuse a melody that appeared in any format in the last 14 days, especially in a guess-the-song video. _(caught 1×)_
  - e.g. The melody is korobeiniki, already used in Song string art on 2026-12-30 ("You Know This Tune...") and 2026-12-26 ("Which Note Gives This Song Away?"), and in Escape & Multiply #9 on 2026-12-29. Returning viewers will know the answer at once, so there is nothing left to guess.

## Elimination race
- Pick a stat where the race placing matches the stat ordering, or make the reason for any difference obvious. Avoid stats with many ties (e.g. three countries with 1 language). Never pair a pure-luck physics race with a value column. _(caught 121×)_
  - e.g. merged from earlier reviews
- Pick an Elimination race setup or seed where the lead changes hands several times and a rival stays visibly close to the leader until the final stretch. _(caught 3×)_
  - e.g. NZ is in first from the second sampled frame (about 2s) to the end, and is often the only marble on screen (the three frames from about 8s to 11s, plus the one before the lines section). There is no visible challenger or lead change, so viewers can call the winner early and scroll away.
- Choose a seed where the lead changes several times and a rival stays close until the final stretch (lesson 5). _(caught 2×)_
  - e.g. Ireland is 1st in every sampled frame from the second (about 2s in) to the finish. In most mid-race frames it runs alone, with the chasers far behind, faded at the top edge or off screen. A viewer knows the answer early and has no reason to keep watching.
- Use a seed where the lead changes several times and a rival stays close until the finish (lessons 5 and 6). _(caught 1×)_
  - e.g. Japan is first in the top-3 board from frame 2 through frame 10. In frames 4 and 7 it is alone on screen with no rival near it. The 'which gets there first' guess is effectively settled within a few seconds.

## Data showdown
- Pick a stat with a spread of distinct values (no ties or near-ties) so every place follows from the data. Pick a setup where the result never contradicts the title or hook. If the biggest might not win, phrase the hook as a question ("Does the biggest population win?") or frame it clearly as an upset. _(caught 102×)_
  - e.g. merged from earlier reviews
- Plan each elimination as a large, clear fall off the edge. Keep survivors from overlapping and the pace tight. _(caught 48×)_
  - e.g. merged from earlier reviews

## Will it fit?
- Zoom the camera on the final piece, show it dropping in and completing the shape, then hold a beat before the end card. On the end card keep the finished shape bright and visible, and place the country label and flag so they don't cover it. _(caught 50×)_
  - e.g. merged from earlier reviews
- Scale and center the target shape to fill at least 70% of the frame width or height. Rotate or crop elongated shapes so the silhouette is recognisable at a glance. Give the hole and pieces strong contrast against the wood and each other, so every placement reads on a phone. _(caught 43×)_
  - e.g. merged from earlier reviews

## Escape & multiply
- In Escape & multiply, never claim every ring adds balls alongside the ring total, because the final ring adds none and the implied sum comes out wrong. _(caught 1×)_
  - e.g. The title says "30 Rings, 3 New Balls Each" and the caption says "3 new balls for every ring broken", starting from one ball. That works out to 91, but the counter and end card show 88 (1 + 29×3), because the last ring adds no balls. A viewer who does the sum will think the count is wrong and feel c

## Engine problems (need a code fix, the ideator can't avoid them)
- [Data showdown] Data showdown zoom must keep every fighter on the platform inside the frame _(seen 4×)_
- [Will it fit?] Scale and center the target shape to fill at least 70% of the frame. Rotate elongated shapes so they are recognisable, and use a coarse enough grid that the outline reads (e.g. Chile laid on its side, or choose a more recognisable country). _(seen 2×)_
- [Elimination race] The camera must follow the true first-place marble, and the marble shown must match leaderboard rank 1 on every frame. _(seen 1×)_
- [Elimination race] Show the winner crossing a clear finish line, or show the final elimination, before the end card (lessons 5 and 6). _(seen 1×)_
- [Elimination race] End the race right after the winner crosses the line. Don't keep filming trailing marbles, and don't show stray marbles under the winner card. _(seen 1×)_
- [Elimination race] Make competitors large relative to the track width. Scale sizes strongly by the data so the flags are readable and the winner follows from the stat. _(seen 1×)_
- [Elimination race] Keep the first-place marble visibly in frame and clearly identifiable, and make sure the leaderboard matches the marble the camera shows. _(seen 1×)_
- [Elimination race] Always keep the camera framing the actual first-place marble, and keep it out from under the hook text. _(seen 1×)_
- [Data showdown] Show the final elimination as a large, clear fall, and keep the pace tight with no long stalls between eliminations. _(seen 1×)_
- [Data showdown] Show the winning moment cleanly. Don't draw the winner banner over the arena while fighters are still visible. Avoid duplicate sprites. _(seen 1×)_
- [Data showdown] Keep the counter and competitor labels from overlapping: put the counter in a reserved strip outside the platform and fighters, or move or hide the name label when it would collide. _(seen 1×)_
- [String battle] The final elimination must be shown as a clear, readable event, and the leader on the live count must not lose without a visible reason. _(seen 1×)_
- [String battle] After the string-adding cutoff, counts must only fall. Make sure the end state resolves visibly toward the winner. _(seen 1×)_
- [Escape & multiply] If the hook asks viewers to guess something, the final answer card must reveal every part of it. Either add the song title to the answer or drop the song question from the hook. _(seen 1×)_
- [Will it fit?] Give the hole and pieces strong contrast against the wood and each other, and make pieces large enough to read on a phone. _(seen 1×)_
- [Will it fit?] Plan a tight vertical layout with no large empty areas, and make the pieces large. _(seen 1×)_
- [Which side is heavier?] Scale the arena to fill the vertical frame, with larger pans and balls, so there is no big dead area and the flags are readable on a phone. _(seen 1×)_
- [Which side is heavier?] Anchor Pip to the true bottom-left corner of the frame, clear of the arena, counters and leaderboard. _(seen 1×)_
- [Which side is heavier?] Scale the balance scene to fill the vertical frame, with larger pans and balls, so no big empty areas remain. _(seen 1×)_
- [Elimination race] Show the winner moment as soon as first place crosses a visible finish line, then cut or heavily shorten the remaining finishers and go to the full leaderboard. _(seen 1×)_
- [Elimination race] Show the winner crossing the finish line, or the final elimination, on screen before the end card. The marble leaderboard-1st must be visible then (lessons 2 and 5). _(seen 1×)_
- [Elimination race] Cut to the winner card right when the first marble crosses the finish (or within about 1 s), then show the full standings. Compute the remaining places off screen instead of filming them. _(seen 1×)_
- [Elimination race] Make marbles large relative to the track width. Scale their size strongly by the data, and keep the flags and labels readable. _(seen 1×)_
