-- Gameplay clips (Dec 23 2026): recordings the clips family may cut from (worker/src/clips/). Every row says whose it is
-- and why we may use it; without that the database refuses it. The files stay where they are: only their link is saved.
create table if not exists footage (
  id           uuid primary key default gen_random_uuid(),
  channel_id   uuid not null references channels(id) on delete cascade,
  url          text not null,                    -- the file itself (Google Drive, Dropbox or a direct link)
  title        text not null,
  creator      text,                             -- who to credit
  game         text,
  permission   text not null check (permission in ('campaign', 'written', 'cc-by', 'own')),
  proof_url    text,                             -- the campaign page, the message, or the CC BY video
  rules        text,                             -- what the campaign or creator asks for; the ideator and reviewer follow it
  caption_line text,                             -- added to every caption as is (tags a campaign wants, or a link to our own game)
  paid         boolean not null default false,   -- we get paid for these clips: captions say so
  status       text not null default 'new' check (status in ('new', 'ready', 'used_up', 'error', 'removed')),
  error        text,
  duration     numeric,
  moments      jsonb,                            -- found once by worker/src/clips/moments.ts
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (channel_id, url),
  constraint footage_has_permission check (permission = 'own' or (coalesce(creator, '') <> '' and coalesce(proof_url, '') ~ '^https?://'))
);
create index if not exists footage_channel on footage (channel_id, status);
alter table footage enable row level security;
