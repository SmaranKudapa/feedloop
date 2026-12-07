---
type: "format"
niche: "2D Simulations"
status: "active"
engine: "bracket_pistons"
tags: ["format", "active", "crusher"]
---
# Bracket pistons

**What it is:** Two bracket-shaped pistons turn around the ring and slam into a closed box in the middle. Balls trapped in the box are crushed (x5).

**State in Dec 2026:** Built-in engine `bracket_pistons` (family `crush-sim`), added Dec 7 2026 from Smaran's references. Starts active on Crush Labs.

**How our engine plays it:**
- Starts with one ball (optionally a named hero ball with a tagline under the arena).
- A ball is crushed only when two machine parts (or a part and the rim) squeeze it from opposite sides, so dodging is real chance.
- The engine tries several seeds and machine speeds and keeps the run that explodes at ~86% of the planned length.
- House style from `crush-core.ts`: no top text, no end card, counter under the arena, explosion ending.
- Knobs: the shared ones (multiply, startBalls, ballSize, hero/heroColor/tagline).

**Hooks:** [[Hook - Hero ball tagline]], [[Hook - Guess the count]]

**Reference:** [[Satisfying ball crusher - bracket pistons]]
