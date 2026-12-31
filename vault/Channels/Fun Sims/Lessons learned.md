---
type: "lessons"
channel: "Fun Sims"
niche: "2D Simulations"
updated: "2026-12-31"
tags: ["lessons", "qa"]
---
# Lessons learned (Fun Sims)

Rules the reviewer agent learned from bad videos, plus your own. The ideator and reviewer follow every one. Edit or delete them on the dashboard (Strategy tab).

## All videos
- In data formats, pick a stat with clearly distinct values, avoiding ties and near-ties, so the placings can be read from the data. _(caught 223×)_
  - e.g. merged from earlier reviews
- Plan a tight vertical layout with no dead space or empty track stretches. Make competitors large relative to the arena or track, with flags readable on a phone. _(caught 205×)_
  - e.g. merged from earlier reviews
- Title and caption name only actual competitors and use one call to action. Don't hint at the winner or answer, or use giant, tiny or underdog wording. For guess-the-shape videos, leave out the answer's name and flag emoji. _(caught 108×)_
  - e.g. merged from earlier reviews
- Hook, title and caption must name the same stat the data uses, and the result must never contradict them. If the biggest value might not win, make the hook a question ("Does the biggest population win?") or clearly frame an upset. _(caught 105×)_
  - e.g. merged from earlier reviews
- Never reuse a melody used in any format in the last 14 days, especially for guess-the-song videos. _(caught 1×)_
  - e.g. merged from earlier reviews

## Elimination race
- Race placings should match the stat order, or the reason for any difference must be obvious. Never show a value column for a pure-luck physics race. _(caught 121×)_
  - e.g. merged from earlier reviews
- Choose a setup or seed where the lead changes several times and a rival stays visibly close to the leader until the final stretch. _(caught 10×)_
  - e.g. merged from earlier reviews
- Pick a seed where a rival stays on screen with the leader and can still pass it until the final stretch. _(caught 4×)_
  - e.g. From about frame 5 to frame 9, roughly 40% of the video, Panama is the only marble in clear view as it drops through bars and pegs with no rival nearby. Anyone who picked another flag has no reason to keep watching. The lead changes early (Guatemala, Panama, Jamaica, Panama) and then not again.
- Choose a seed where a rival is visibly beside the leader until the last obstacle before the finish. _(caught 2×)_
  - e.g. Guatemala takes the lead around mid-video and pulls far clear. In frame 8 (about 15s) it is alone on screen, with Cuba only a faded shape up under the hook, so no visible rival can challenge it in the final stretch.
- Reject race seeds where one marble leads alone from the early section; a rival must stay beside the leader and be able to pass it until the last obstacle (lessons 6, 7 and 9). _(caught 1×)_
  - e.g. Greece takes the lead within the first few seconds and holds it to the finish. In the 4th, 5th and 9th frames it is completely alone on screen. In the other mid-race frames a rival is usually well behind it, so there is nothing left to wait for.

## Will it fit?
- Center the shape at 70% or more of frame width or height, rotating or cropping elongated shapes so they're recognisable at a glance. Keep hole, pieces and wood high-contrast. Zoom on the final drop, hold a beat, then show the finished shape bright and uncovered by the flag and name. _(caught 93×)_
  - e.g. merged from earlier reviews

## Data showdown
- Choose a setup with a tight pace, where each elimination is a large, clear fall off the edge and survivors don't bunch into an unreadable overlap. _(caught 48×)_
  - e.g. merged from earlier reviews

## Escape & multiply
- Never say every ring adds balls while also giving the ring total: the final ring adds none, so the implied count is wrong. _(caught 1×)_
  - e.g. merged from earlier reviews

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
- [Elimination race] Cut to the winner card within about a second of the first marble crossing the finish, instead of following the trailing marbles. _(seen 1×)_
- [Will it fit?] Plan a tight vertical layout with no large empty areas, and make the pieces large. _(seen 1×)_
- [Which side is heavier?] Scale the arena to fill the vertical frame, with larger pans and balls, so there is no big dead area and the flags are readable on a phone. _(seen 1×)_
- [Which side is heavier?] Anchor Pip to the true bottom-left corner of the frame, clear of the arena, counters and leaderboard. _(seen 1×)_
- [Which side is heavier?] Scale the balance scene to fill the vertical frame, with larger pans and balls, so no big empty areas remain. _(seen 1×)_
- [Elimination race] Show the winner moment as soon as first place crosses a visible finish line, then cut or heavily shorten the remaining finishers and go to the full leaderboard. _(seen 1×)_
- [Elimination race] Cut to the winner card right when the first marble crosses the finish (or within about 1 s), then show the full standings. Compute the remaining places off screen instead of filming them. _(seen 1×)_
- [Elimination race] Show the winner crossing the finish line, or the final elimination, on screen before the end card. The marble leaderboard-1st must be visible then (lessons 2 and 5). _(seen 1×)_
- [Elimination race] When the first marble crosses the line, hold the camera on it and show the winner card at once, then cut to the full leaderboard; fill the remaining places from the simulation without filming the stragglers. _(seen 1×)_
- [Elimination race] Make marbles large relative to the track width. Scale their size strongly by the data, and keep the flags and labels readable. _(seen 1×)_
