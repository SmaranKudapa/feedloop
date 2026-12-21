-- Overseers (Smaran, Dec 21 2026): agents that watch every channel, the engines and the workflows, tell the owner
-- when something is wrong and why, and step in when it lasts. One row per problem. See worker/src/overseers/.
create table if not exists overseer_cases (
  id          uuid primary key default gen_random_uuid(),
  overseer    text not null check (overseer in ('channel', 'engine', 'workflow')),
  channel_id  uuid references channels(id) on delete cascade,
  key         text not null,                     -- what it is about, e.g. 'views:<channel>'; one open case per key
  status      text not null default 'open' check (status in ('open', 'working', 'needs_you', 'yours', 'resolved')),
                                                 -- open = told the owner, waiting; working = acted, measuring; yours = the owner took it over
  title       text not null,
  signal      jsonb not null default '{}'::jsonb, -- the numbers that opened it
  analysis    jsonb,                             -- what is happening, likely causes, plan, what only the owner can do
  actions     jsonb not null default '[]'::jsonb, -- everything done about it, with what is needed to undo it
  fix         jsonb,                             -- a code fix proposed as a pull request
  rounds      int not null default 0,            -- how many times it has stepped in
  act_at      timestamptz,                       -- when it steps in if the problem is still there
  acted_at    timestamptz,
  check_at    timestamptz,                       -- when the result of the last step is measured
  outcome     text,
  opened_at   timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index if not exists overseer_cases_open on overseer_cases (key) where status <> 'resolved';
create index if not exists overseer_cases_recent on overseer_cases (opened_at desc);
alter table overseer_cases enable row level security;

alter table agent_runs drop constraint if exists agent_runs_agent_check;
alter table agent_runs add constraint agent_runs_agent_check check (agent in ('scout','ideator','renderer','publisher','analyst','planner','strategist','inventor','reviewer','overseer'));
alter table commands drop constraint if exists commands_type_check;
alter table commands add constraint commands_type_check check (type in ('scout_now','analyze_now','publish_now','retry_post','vault_sync','strategize_now','invent_format','overseer_act','overseer_undo'));

-- "Retire for good" (Smaran, Dec 21 2026): the format never runs on this channel again. Nothing automatic can undo it,
-- whatever an agent that loaded the row earlier writes back.
alter table channel_formats add column if not exists gone boolean not null default false;
create or replace function keep_gone_formats() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.gone then new.status := 'retired'; new.weight := 0; new.locked := false; new.reason := 'Retired for good by you'; end if;
  return new;
end $$;
drop trigger if exists keep_gone_formats on channel_formats;
create trigger keep_gone_formats before insert or update on channel_formats for each row execute function keep_gone_formats();
