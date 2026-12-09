---
type: "principle"
scope: "shared"
tags: ["principle", "series"]
---
# Series post in order

A series is a run of videos that belong together: a Math War tournament (quarterfinals, semifinals, final), or a multi-part story (planned for Guru Tales). Smaran's rules (Dec 8 2026), enforced by the worker (`worker/src/series.ts`):

- Episodes always post in order. The next episode is only made once the one before it is posted, and an episode never goes out before the one before it.
- A series never takes over the channel. Episodes are mixed in with normal videos and never come two in a row. Normal formats keep their usual share.
- At most ONE post of a given series per day (channel time zone), no matter what. Days that already have an episode are skipped when slotting, and an episode whose day already has one (after "post now" or a manual re-time) moves to the next free day.
- A failed or removed episode doesn't count; that part is simply made again.
- Progress shows on the Strategy tab (Series), and every episode is tagged "<series> · part X of N" in the Queue.

How to use it: a tournament runs as a series automatically. For other formats, mark the format `series: true` (e.g. Guru Tales story formats). The ideator then sees the running series and can continue one or start a new one (2–8 parts). Most videos stay stand-alone.
