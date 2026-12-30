---
type: "format"
niche: "Math ball fights"
status: "active"
engine: "math_boss"
locked: true
tags: ["format", "active", "math"]
---
# Boss fight

**What it is:** One big boss ball (bigger, more HP: the one exception to 100 HP) vs 2-3 challengers who team up. Only balls that already debuted.

**State in Dec 2026:** Built-in engine `math_boss` (family `math-duel`, `worker/src/render/math-duel.ts`), added Dec 7 2026. **Locked in** by Smaran: results are still analysed, but it can't be faded or retired.

**How our engine plays it:**
- Fighters come from the saved roster (`worker/src/math/roster.ts`, table `math_balls`); abilities are built from 17 math-flavoured pieces (shot, graph curve, zone, dash, summon, grow, shrink, heal, shield, teleport, orbit, beam, gravity, multiply, invert, drain, wall), so new balls need no code.
- Everyone starts at 100 HP (the boss gets more); the fight is tuned to end by knockout at ~80% of the video, close.
- End screen: the boss + WINS + its win-loss record; if the challengers win, all of them side by side (knocked-out ones too) with TEAM WINS and a record under each, because they share the win (Dec 30 2026).

- After the restart (see [[Math War]]): one attack per ball, records from 0-0, titles in plain English, dark green chalkboard look.

**Ideas that fit:** An "overpowered" boss (eˣ, n!, ∞, ∫) vs the things that tame it.
