---
type: "format"
niche: "Hinduism Visual Stories"
status: "active"
engine: "story"
locked: true
tags: ["format", "active", "story"]
---
# Hanuman Chalisa

**What it is:** the Hanuman Chalisa explained verse by verse: a 43-part series (2 opening dohas, 40 chaupais, the closing doha), strictly in order. Smaran asked for it, Dec 8 2026.

**Locked in:** the strategist can't fade or retire it. Runs as a series (worker/src/series.ts): the next part is only made once the previous one is published, never two parts back to back.

**Structure:** the verse recited in Hindi with the Devanagari text and transliteration on screen → the meaning in simple English → the Ramayana story that shows it → the lesson, ending on the verse's key phrase. The verses and a story idea for each are in `worker/src/story/sagas.ts`.
