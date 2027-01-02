---
type: "format"
niche: "Math ball fights"
status: "active"
engine: "math_tournament"
locked: true
tags: ["format", "active", "math"]
---
# Tournament

**What it is:** An 8-ball bracket played one 1v1 match per video (quarterfinals, semifinals, final). Stage chip on top; after the winner screen the bracket shows the winner moving on. Needs 8 balls that already debuted; matches are picked automatically in order.

**State in Dec 2026:** Built-in engine `math_tournament` (family `math-duel`, `worker/src/render/math-duel.ts`), added Dec 7 2026. **Locked in** by Smaran: results are still analysed, but it can't be faded or retired.

**How our engine plays it:**
- Fighters come from the saved roster (`worker/src/math/roster.ts`, table `math_balls`); abilities are built from 17 math-flavoured pieces (shot, graph curve, zone, dash, summon, grow, shrink, heal, shield, teleport, orbit, beam, gravity, multiply, invert, drain, wall), so new balls need no code.
- Everyone starts at 100 HP; the fight is tuned to end by knockout at ~80% of the video, close, and without long stretches where nobody is hurt (see Pacing in [[Math War]]).
- End screen: winner + WINS + its win-loss record, then the bracket; the video ends on the bracket ~4.6 s after the knockout.

- After the restart (see [[Math War]]): one attack per ball, records from 0-0, titles in plain English, dark green chalkboard look.

**Ideas that fit:** "Quarterfinal 3: π vs i", "The final: eˣ vs n!".
