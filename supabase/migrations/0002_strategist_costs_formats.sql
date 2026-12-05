-- Strategist agent, cost tracking, format catalogue
alter table agent_runs drop constraint if exists agent_runs_agent_check;
alter table agent_runs add constraint agent_runs_agent_check check (agent in ('scout','ideator','renderer','publisher','analyst','planner','strategist'));
alter table commands drop constraint if exists commands_type_check;
alter table commands add constraint commands_type_check check (type in ('scout_now','analyze_now','publish_now','retry_post','vault_sync','strategize_now'));
alter table refs drop constraint if exists refs_source_check;
alter table refs add constraint refs_source_check check (source in ('agent','user','vault'));

create table if not exists costs (
  id          bigserial primary key,
  channel_id  uuid references channels(id) on delete cascade,
  post_id     uuid references posts(id) on delete set null,
  kind        text not null check (kind in ('llm','render','tts','storage','api','hosting')),
  provider    text,
  units       numeric,
  unit_label  text,
  usd         numeric not null default 0,
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists costs_channel_time on costs (channel_id, created_at);
create index if not exists costs_post on costs (post_id);
alter table costs enable row level security;

create table if not exists formats (
  id          text primary key,
  family      text not null,
  label       text not null,
  pitch       text not null,
  tags        text[] not null default '{}',
  updated_at  timestamptz not null default now()
);
alter table formats enable row level security;
