---
type: "format"
niche: "2D Simulations"
status: "experimental"
engine: "smash_through"
tags: ["format", "experimental", "concept"]
---
# Smash through

**What it is:** One steel ball smashes down through rows of blocks that get tougher; every gold block releases another ball; at the bottom a thick steel plate has to break. The counter counts hits.

**State in Dec 2026:** Built-in concept `smash_through` (`crush-scene.ts`), added Dec 21 2026.

**How our engine plays it:** the engine tries several seeds and block strengths and keeps the run that breaks out nearest the planned length. Knobs: `rows`, hero ball + tagline.

**Hooks:** "How many hits until it breaks out?", [[Hook - Guess the count]]
