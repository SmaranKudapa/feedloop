-- Series (Dec 8 2026): a run of videos that belong together and must post in order, e.g. a Math War
-- tournament (QF -> SF -> Final) or a multi-part Guru Tales story. Episodes are ordinary posts linked by
-- series_id + episode. Rules live in worker/src/series.ts: one unposted episode per series at a time,
-- never two episodes of the same series back to back, and an episode never publishes before the one
-- before it.
create table if not exists series (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references channels(id) on delete cascade,
  kind text not null default 'story',          -- tournament | story | ...
  title text not null,
  format_id text,
  status text not null default 'active' check (status in ('active', 'done', 'stopped')),
  total_episodes int,                           -- null = open-ended
  data jsonb not null default '{}'::jsonb,      -- kind-specific (tournament seeding, story outline...)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists series_channel on series(channel_id, status);
alter table series enable row level security;

alter table posts add column if not exists series_id uuid references series(id) on delete set null;
alter table posts add column if not exists episode int;
create index if not exists posts_series on posts(series_id, episode);
