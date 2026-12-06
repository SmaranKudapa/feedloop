-- Full detail for each agent step (ideas considered, specs, playbooks, code attempts...)
alter table agent_events add column if not exists detail jsonb;
create index if not exists agent_events_run on agent_events (run_id, id);

-- System health: one row per thing that can break (LLM login, API keys, vault, platforms, storage...)
create table if not exists system_checks (
  key         text primary key,               -- e.g. 'llm', 'youtube_api', 'vault', 'platform:<channel>:tiktok'
  area        text not null,                  -- group shown on the dashboard
  status      text not null check (status in ('ok','warn','error')),
  message     text not null,
  fix         text,                           -- what to do about it, in words
  channel_id  uuid references channels(id) on delete cascade,
  updated_at  timestamptz not null default now()
);
alter table system_checks enable row level security;
