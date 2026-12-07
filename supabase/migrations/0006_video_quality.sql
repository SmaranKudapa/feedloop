-- Quality signals beyond views (YouTube Analytics; other platforms leave them null).
alter table publications
  add column if not exists engaged_views bigint,      -- viewed past the first frame (Shorts: not swiped away at once)
  add column if not exists avg_view_pct  numeric,     -- average % of the video watched; over 100 = rewatched
  add column if not exists avg_view_sec  numeric,     -- average seconds watched
  add column if not exists subs_gained   bigint;      -- subscribers gained from this video

-- The strategist's verdict per video: { score, reach, quality, potential, signals: {...} }, see worker/src/scoring.ts.
alter table posts add column if not exists perf jsonb;
