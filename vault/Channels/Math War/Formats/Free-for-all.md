---
type: "format"
niche: "Math ball fights"
status: "active"
engine: "math_ffa"
locked: true
tags: ["format", "active", "math"]
---
# Free-for-all

**What it is:** 3-4 math balls, everyone for themselves, last one standing wins. Only balls that already debuted.

**State in Dec 2026:** Built-in engine `math_ffa` (family `math-duel`, `worker/src/render/math-duel.ts`), added Dec 7 2026. **Locked in** by Smaran: results are still analysed, but it can't be faded or retired.

**How our engine plays it:**
- Fighters come from the saved roster (`worker/src/math/roster.ts`, table `math_balls`); abilities are built from 17 math-flavoured pieces (shot, graph curve, zone, dash, summon, grow, shrink, heal, shield, teleport, orbit, beam, gravity, multiply, invert, drain, wall), so new balls need no code.
- Everyone starts at 100 HP; the fight is tuned to end by knockout at ~80% of the video, close.
- End screen: winner + WINS + its win-loss record.

- After the restart (see [[Math War]]): one attack per ball, records from 0-0, titles in plain English, dark green chalkboard look.

**Ideas that fit:** A family (trig functions, constants, operators) or "which is the strongest?".
