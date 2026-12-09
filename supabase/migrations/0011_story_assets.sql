-- Guru Tales story library: anything a story needed that the engine didn't have (weapons and objects, props,
-- places, colour moods, poses, animations, crowds), designed by the ideator as data and saved for reuse.
-- Characters live in story_characters (0010). Apply by hand after the PR is merged.
create table if not exists story_assets (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references channels(id) on delete cascade,
  kind text not null check (kind in ('items', 'props', 'scenes', 'moods', 'poses', 'acts', 'crowds')),
  key text not null,
  asset jsonb not null,
  uses int not null default 0,
  created_by text not null default 'ideator',
  created_post uuid,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (channel_id, kind, key)
);
alter table story_assets enable row level security;
