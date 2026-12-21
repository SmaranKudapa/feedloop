---
type: "format"
niche: "2D Simulations"
status: "experimental"
engine: "crusher_gauntlet"
tags: ["format", "experimental", "concept"]
---
# Crusher gauntlet

**What it is:** 100 balls drop through a shaft of 5-9 crushers (press plates, gears, a spinning bar, stamps), one gate at a time. Crushed balls are gone. The count of balls left is the answer.

**State in Dec 2026:** Built-in concept `crusher_gauntlet` (`crush-scene.ts`), added Dec 21 2026.

**How our engine plays it:** a ball is crushed only when a moving machine squeezes it, so surviving is real chance. The engine tries several seeds and prefers a run where every stage crushes some balls and a few make it. Knobs: `stages`, `balls`, hero ball + tagline.

**Hooks:** "100 balls vs 8 crushers. How many survive?", [[Hook - Hero ball tagline]]
