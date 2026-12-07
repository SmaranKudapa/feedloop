---
type: "format"
niche: "2D Simulations"
status: "active"
engine: "hydraulic_press"
tags: ["format", "active", "crusher"]
---
# Hydraulic press

**What it is:** Two plates on piston rods slide in from left and right, then press together (no gravity). Caught balls are crushed (x3); balls near the open sides escape by luck.

**State in Dec 2026:** Built-in engine `hydraulic_press` (family `crush-sim`), added Dec 7 2026 from Smaran's references. Starts active on Crush Labs.

**How our engine plays it:**
- Starts with one ball (optionally a named hero ball with a tagline under the arena).
- A ball is crushed only when two machine parts (or a part and the rim) squeeze it from opposite sides, so dodging is real chance.
- The engine tries several seeds and machine speeds and keeps the run that explodes at ~86% of the planned length.
- House style from `crush-core.ts`: no top text, no end card, counter under the arena, explosion ending.
- Knobs: the shared ones (multiply, startBalls, ballSize, hero/heroColor/tagline).

**Hooks:** [[Hook - Hero ball tagline]], [[Hook - Guess the count]]

**Reference:** [[The Scoop Ball Crusher]] (part 2)
