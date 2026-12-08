---
type: "format"
niche: "2D Simulations"
status: "active"
engine: "hook_trap"
tags: ["format", "active", "crusher"]
---
# Hook trap

**What it is:** Two L-shaped bars turn slowly, slide together into a closed box and squeeze it flat every ~3 s. Caught balls are crushed (x6). Made for hero mode.

**State in Dec 2026:** Built-in engine `hook_trap` (family `crush-sim`), added Dec 7 2026 from Smaran's references. Starts active on Crush Labs.

**How our engine plays it:**
- Starts with one ball (optionally a named hero ball with a tagline under the arena).
- A ball is crushed only when two machine parts (or a part and the rim) squeeze it from opposite sides, so dodging is real chance.
- The engine tries several seeds and machine speeds and keeps the run that explodes at ~86% of the planned length.
- House style from `crush-core.ts`: no top text, no end card, counter under the arena, explosion ending.
- Knobs: the shared ones (multiply, startBalls, ballSize, hero/heroColor/tagline).

**Hooks:** [[Hook - Hero ball tagline]], [[Hook - Guess the count]]

**Reference:** [[Satisfying ball crusher - This green ball is Messi Prime]]
