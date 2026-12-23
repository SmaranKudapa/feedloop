---
type: "format"
niche: "Math ball fights"
status: "active"
engine: "math_duel"
locked: true
tags: ["format", "active", "math"]
---
# Math duel

**What it is:** 1v1: two math balls fight with abilities based on what they do in math. The core of the channel, and the ONLY format where a new ball debuts.

**State in Dec 2026:** Built-in engine `math_duel` (family `math-duel`, `worker/src/render/math-duel.ts`), added Dec 7 2026. **Locked in** by Smaran: results are still analysed, but it can't be faded or retired.

**How our engine plays it:**
- Fighters come from the saved roster (`worker/src/math/roster.ts`, table `math_balls`); abilities are built from 17 math-flavoured pieces (shot, graph curve, zone, dash, summon, grow, shrink, heal, shield, teleport, orbit, beam, gravity, multiply, invert, drain, wall), so new balls need no code.
- Everyone starts at 100 HP; the fight is tuned to end by knockout at ~80% of the video, close.
- End screen: winner + WINS + its win-loss record.

- After the restart (see [[Math War]]): one attack per ball, records from 0-0, titles in plain English, dark green chalkboard look.

**Ideas that fit:** Rivals, famous clashes, the right counter, a new challenger.
