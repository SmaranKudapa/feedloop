-- Formats are created, tested, faded and retired automatically.
-- formats: the global catalogue (built-in code formats, remixes of an engine, and AI-written engines).
alter table formats add column if not exists origin text not null default 'builtin' check (origin in ('builtin','variant','generated'));
alter table formats add column if not exists base text;                 -- variants: which engine they remix
alter table formats add column if not exists recipe jsonb;              -- variants: fixed spec fields + limits
alter table formats add column if not exists code text;                 -- generated: renderer source (runs sandboxed)
alter table formats add column if not exists guide text;                -- instructions for the ideator
alter table formats add column if not exists min_competitors int;
alter table formats add column if not exists max_competitors int;
alter table formats add column if not exists countries boolean not null default false;
alter table formats add column if not exists sample_url text;           -- test render made when it was invented
alter table formats add column if not exists broken boolean not null default false;
alter table formats add column if not exists notes text;                -- why it was invented
alter table formats add column if not exists created_by_channel uuid references channels(id) on delete set null;
alter table formats add column if not exists created_at timestamptz not null default now();

-- channel_formats: each channel's own lifecycle for each format, driven by its results.
create table if not exists channel_formats (
  channel_id    uuid not null references channels(id) on delete cascade,
  format_id     text not null references formats(id) on delete cascade,
  status        text not null check (status in ('experimental','active','faded','retired')),
  weight        real not null default 0,      -- share of upcoming videos
  videos        int not null default 0,
  avg_views     real,
  lift          real,                         -- score vs channel average (shrunk); >0 = better
  reason        text,                         -- last status change, in words
  locked        boolean not null default false, -- owner override: strategist won't change status
  status_since  timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (channel_id, format_id)
);
alter table channel_formats enable row level security;

alter table agent_runs drop constraint if exists agent_runs_agent_check;
alter table agent_runs add constraint agent_runs_agent_check check (agent in ('scout','ideator','renderer','publisher','analyst','planner','strategist','inventor'));
alter table commands drop constraint if exists commands_type_check;
alter table commands add constraint commands_type_check check (type in ('scout_now','analyze_now','publish_now','retry_post','vault_sync','strategize_now','invent_format'));

-- no human approval step any more
update channels set require_approval = false;
update posts set status = 'scheduled', scheduled_for = null where status = 'awaiting_approval';
