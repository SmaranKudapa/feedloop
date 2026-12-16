---
type: "lessons"
channel: "Fun Sims"
niche: "2D Simulations"
updated: "2026-12-16"
tags: ["lessons", "qa"]
---
# Lessons learned (Fun Sims)

Rules the reviewer agent learned from bad videos, plus your own. The ideator and reviewer follow every one. Edit or delete them on the dashboard (Strategy tab).

## All videos
- Plan a tight vertical layout with no big empty areas or dead track stretches. Make competitors large relative to the arena or track width, and make flags readable on a phone. _(caught 154×)_
  - e.g. merged from earlier reviews
- Title and caption name only the actual competitors, with a single call to action. Don't hint at the winner or the answer, and don't use giant, tiny or underdog wording. _(caught 37×)_
  - e.g. merged from earlier reviews

## Elimination race
- Pick a stat where race placing matches the stat ordering, or make the reason for any difference obvious. Avoid stats with many ties (e.g. three countries with 1 language) and never pair a pure-luck physics race with a number column. _(caught 114×)_
  - e.g. merged from earlier reviews
- Plan each elimination as a large, clear physical exit. Keep survivors from overlapping and the pace tight. _(caught 46×)_
  - e.g. merged from earlier reviews
- Pick a stat where the race placing matches the stat ordering, or make the reason for any difference obvious; never pair a pure-luck physics race with a number column. _(caught 3×)_
  - e.g. The final leaderboard ranks Indonesia 1st (285.7M), India 2nd (1.46B), USA 3rd (341.8M), Brazil 4th, Pakistan 5th and China 6th (1.41B). Placing has no link to population, so the number column looks arbitrary and the race feels luck-based.
- For elimination races with a stat, choose a stat or ordering where the finish order matches the stat, or don't show a value column. Don't pair a luck race with numbers. _(caught 1×)_
  - e.g. The final leaderboard ranks Russia (143.5M) 1st, Japan (123.4M) 2nd, China (1.41B) 3rd, India (1.46B) 4th, USA 5th and Brazil 6th. The population values run in no order, so a viewer sees the ranking as wrong or cheating. The result is a pure-luck physics race paired with a number column.

## Data showdown
- Pick a stat and setup where the result never contradicts the title or hook. Scale competitor sizes visibly by the data so the winner clearly follows from the stat. If the biggest might not win, phrase the hook as a question ("Does the biggest population win?") or frame it clearly as an upset. _(caught 98×)_
  - e.g. merged from earlier reviews
- Plan each elimination as a large, clear physical fall or exit. Keep survivors from overlapping and the pace tight. _(caught 48×)_
  - e.g. merged from earlier reviews
- Pick a stat with a spread of distinct values across competitors; avoid ties and near-ties, so every place follows from the data and the winner isn't obvious. _(caught 1×)_
  - e.g. Four of the five countries have 1 official language and Pakistan has 2. Four fighters are the same tiny size and Pakistan is the only big one. The 'prediction' is obvious in the first second and there is no tension. The elimination order of the four equal 1-language countries (Egypt 2nd, Turkey 3rd,

## Will it fit?
- Scale and center the target shape to fill at least 70% of the frame width or height. Rotate or crop elongated shapes so the silhouette is recognisable at a glance. Give the hole and the pieces strong contrast against the wood and each other, so every placement reads on a phone. _(caught 41×)_
  - e.g. merged from earlier reviews
- Zoom the camera on the final piece. Show it dropping in and completing the shape, then hold for a beat before the end card. _(caught 31×)_
  - e.g. merged from earlier reviews
- For guess-the-shape videos, leave the answer's name and flag emoji out of the title and caption. _(caught 26×)_
  - e.g. merged from earlier reviews
- On the end card, keep the completed shape bright and visible. Place the country label and flag so they don't cover it. _(caught 17×)_
  - e.g. merged from earlier reviews

## Engine problems (need a code fix, the ideator can't avoid them)
- [Data showdown] Data showdown zoom must keep every fighter on the platform inside the frame _(seen 4×)_
- [Elimination race] Make marbles large relative to the track width. Scale their size strongly by the data, and keep the flags and labels readable. _(seen 1×)_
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
- [Elimination race] Show the winner crossing the finish line, or the final elimination, on screen before the end card. The marble leaderboard-1st must be visible then (lessons 2 and 5). _(seen 1×)_
- [Escape & multiply] If the hook asks viewers to guess something, the final answer card must reveal every part of it. Either add the song title to the answer or drop the song question from the hook. _(seen 1×)_
