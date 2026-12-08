---
type: "format"
niche: "2D Simulations"
status: "active"
engine: "scoop_crusher"
tags: ["format", "active", "crusher"]
---
# Scoop crusher

**What it is:** Curved steel arms with spiked tips spin around a centre gear (no gravity). A caught ball is flung along the arm into the spikes or the wedge between the tip and the rim and popped (x4); the gear grinds too. Spikes added Dec 7 so pops are obvious; they sit on the arm's leading side, and the arms turn faster than the balls move.

**State in Dec 2026:** Built-in engine `scoop_crusher` (family `crush-sim`), added Dec 7 2026 from Smaran's references. Starts active on Crush Labs.

**How our engine plays it:**
- Starts with one ball (optionally a named hero ball with a tagline under the arena).
- A ball is crushed only when two machine parts (or a part and the rim) squeeze it from opposite sides, so dodging is real chance.
- The engine tries several seeds and machine speeds and keeps the run that explodes at ~86% of the planned length.
- House style from `crush-core.ts`: no top text, no end card, counter under the arena, explosion ending.
- Knobs: custom.arms 2-4, plus the shared ones (multiply, startBalls, ballSize, hero/heroColor/tagline).

**Hooks:** [[Hook - Hero ball tagline]], [[Hook - Guess the count]]

**Reference:** [[The Scoop Ball Crusher]]
