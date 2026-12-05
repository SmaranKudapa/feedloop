-- Feedloop: multi-channel autonomous short-video poster
-- Run in the Supabase SQL editor (or `supabase db push`).

create extension if not exists pgcrypto;

-- One row per channel (a "brand" that posts to one or more platforms).
create table channels (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  niche            text not null,
  twist            text,                                  -- the channel's unique angle
  style            jsonb not null default '{}'::jsonb,    -- palette, font, sound preset
  autopilot        boolean not null default true,         -- agent creates posts on its own
  require_approval boolean not null default false,        -- hold renders for a human OK
  posts_per_day    int not null default 2 check (posts_per_day between 0 and 24),
  post_times       text[] not null default '{"09:00","17:30"}',
  timezone         text not null default 'America/Los_Angeles',
  status           text not null default 'active' check (status in ('active','paused')),
  created_at       timestamptz not null default now()
);

-- Platform logins for a channel. credentials holds OAuth tokens (server-only).
create table platform_accounts (
  id          uuid primary key default gen_random_uuid(),
  channel_id  uuid not null references channels(id) on delete cascade,
  platform    text not null check (platform in ('youtube','tiktok','instagram')),
  handle      text,
  external_id text,
  credentials jsonb not null default '{}'::jsonb,
  enabled     boolean not null default true,
  privacy     text,                                       -- e.g. TikTok SELF_ONLY while unaudited
  created_at  timestamptz not null default now(),
  unique (channel_id, platform)
);

-- Reference library: trending videos found by the scout + references you add.
create table refs (
  id           uuid primary key default gen_random_uuid(),
  channel_id   uuid not null references channels(id) on delete cascade,
  source       text not null check (source in ('agent','user','vault')),
  platform     text,
  url          text,
  title        text,
  notes        text,
  views        bigint,
  likes        bigint,
  comments     bigint,
  published_at timestamptz,
  velocity     numeric,       -- views per hour since publish
  score        numeric,       -- 0-100 viral-potential score
  pinned       boolean not null default false,  -- pinned refs are always shown to the ideator
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (channel_id, url)
);

-- A post moves through: queued -> ideating -> rendering -> awaiting_approval|scheduled
--                      -> publishing -> published   (or failed / rejected)
create table posts (
  id            uuid primary key default gen_random_uuid(),
  channel_id    uuid not null references channels(id) on delete cascade,
  origin        text not null default 'agent' check (origin in ('agent','user')),
  prompt        text,                    -- your own prompt when origin = 'user'
  post_now      boolean not null default false,
  priority      int not null default 0,  -- user prompts jump the queue
  status        text not null default 'queued' check (status in
                ('queued','ideating','rendering','awaiting_approval','scheduled',
                 'publishing','published','failed','rejected')),
  title         text,
  hook          text,
  caption       text,
  hashtags      text[],
  idea          jsonb,                   -- full idea + virality reasoning
  spec          jsonb,                   -- simulation spec the renderer used
  predicted_score numeric,
  video_url     text,
  thumbnail_url text,
  scheduled_for timestamptz,
  published_at  timestamptz,
  error         text,
  locked_by     text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index posts_channel_status on posts (channel_id, status);

create table publications (
  id           uuid primary key default gen_random_uuid(),
  post_id      uuid not null references posts(id) on delete cascade,
  channel_id   uuid not null references channels(id) on delete cascade,
  platform     text not null,
  external_id  text,
  url          text,
  status       text not null default 'pending' check (status in ('pending','published','failed')),
  error        text,
  views        bigint default 0,
  likes        bigint default 0,
  comments     bigint default 0,
  shares       bigint default 0,
  published_at timestamptz,
  stats_at     timestamptz,
  unique (post_id, platform)
);

-- Time series for growth charts (one row per channel/platform per analyst pass).
create table metrics (
  id          bigserial primary key,
  channel_id  uuid not null references channels(id) on delete cascade,
  platform    text not null,
  followers   bigint,
  total_views bigint,
  captured_at timestamptz not null default now()
);
create index metrics_channel_time on metrics (channel_id, captured_at);

-- What each agent is doing, for the live pipeline view.
create table agent_runs (
  id          uuid primary key default gen_random_uuid(),
  channel_id  uuid references channels(id) on delete cascade,
  post_id     uuid references posts(id) on delete set null,
  agent       text not null check (agent in ('scout','ideator','renderer','publisher','analyst','planner')),
  status      text not null default 'running' check (status in ('running','succeeded','failed')),
  summary     text,
  started_at  timestamptz not null default now(),
  finished_at timestamptz
);
create index agent_runs_channel_time on agent_runs (channel_id, started_at desc);

create table agent_events (
  id          bigserial primary key,
  run_id      uuid references agent_runs(id) on delete cascade,
  channel_id  uuid references channels(id) on delete cascade,
  agent       text,
  level       text not null default 'info' check (level in ('info','warn','error')),
  message     text not null,
  created_at  timestamptz not null default now()
);
create index agent_events_channel_time on agent_events (channel_id, created_at desc);

-- Dashboard -> worker instructions ("scout now", "publish now", "retry").
create table commands (
  id          uuid primary key default gen_random_uuid(),
  channel_id  uuid references channels(id) on delete cascade,
  type        text not null check (type in ('scout_now','analyze_now','publish_now','retry_post','vault_sync')),
  payload     jsonb not null default '{}'::jsonb,
  status      text not null default 'pending' check (status in ('pending','done','failed')),
  created_at  timestamptz not null default now(),
  done_at     timestamptz
);

-- Worker heartbeat so the dashboard can show online/offline.
create table worker_heartbeats (
  worker_id  text primary key,
  seen_at    timestamptz not null default now(),
  info       jsonb not null default '{}'::jsonb
);

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger posts_touch before update on posts for each row execute function touch_updated_at();

-- Atomically claim the next queued post (safe with several workers).
create or replace function claim_next_post(worker text) returns setof posts
language sql as $$
  update posts set status = 'ideating', locked_by = worker
  where id = (
    select p.id from posts p join channels c on c.id = p.channel_id
    where p.status = 'queued' and c.status = 'active'
    order by p.priority desc, p.created_at
    for update skip locked limit 1
  )
  returning *;
$$;

-- Lock everything down: only the service role (dashboard server + worker) can read/write.
alter table channels          enable row level security;
alter table platform_accounts enable row level security;
alter table refs              enable row level security;
alter table posts             enable row level security;
alter table publications      enable row level security;
alter table metrics           enable row level security;
alter table agent_runs        enable row level security;
alter table agent_events      enable row level security;
alter table commands          enable row level security;
alter table worker_heartbeats enable row level security;

-- Public bucket for rendered videos (Instagram and YouTube need a fetchable file).
insert into storage.buckets (id, name, public) values ('videos', 'videos', true)
on conflict (id) do nothing;
