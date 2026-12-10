---
type: "format"
niche: "Hinduism Visual Stories"
status: "active"
engine: "story"
locked: true
tags: ["format", "active", "story"]
---
# Bhagavad Gita

**What it is:** the Bhagavad Gita explained chapter by chapter, one key verse each: an 18-part series, strictly in order. Smaran approved it, Dec 10 2026.

**Locked in:** the strategist can't fade or retire it. Runs as a series (worker/src/series.ts): the next part is only made once the previous one is published, never two parts back to back, at most one part a day.

**Structure:** the verse recited in Sanskrit with the Devanagari text and transliteration on screen → the meaning in simple English → Krishna and Arjuna on the chariot at Kurukshetra plus a story from the epics that makes the verse concrete → the lesson in one line. The 18 verses (checked against vedabase.io and holy-bhagavad-gita.org) and a story idea for each are in `worker/src/story/sagas.ts`.
