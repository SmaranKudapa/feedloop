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
  paid         boolean not null default false,   -- we get paid for these clips: the video and its caption say so
  pay_site     text check (pay_site in ('content-rewards', 'metaclip', 'other')),  -- where the clips are handed in
  pay_campaign text,                             -- the campaign's name there; its link is proof_url
  pay_rates    jsonb not null default '{}',      -- dollars per 1,000 views, e.g. {"youtube": 1}; platforms left out don't pay
  pay_cap      numeric check (pay_cap > 0),      -- most one clip can earn
  status       text not null default 'new' check (status in ('new', 'ready', 'used_up', 'error', 'removed')),
  error        text,
  duration     numeric,
  moments      jsonb,                            -- found once by worker/src/clips/moments.ts
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (channel_id, url),
  constraint footage_has_permission check (permission = 'own' or (coalesce(creator, '') <> '' and coalesce(proof_url, '') ~ '^https?://')),
  constraint footage_paid_by check (not paid or (pay_site is not null and coalesce(pay_campaign, '') <> ''))
);
create index if not exists footage_channel on footage (channel_id, status);
alter table footage enable row level security;

-- Which posted clip belongs to which campaign, and how far its money is (worker/src/clips/payouts.ts adds the rows, the
-- owner moves them along on the dashboard). The campaign is copied in, so editing or removing footage never changes it.
create table if not exists payouts (
  id           uuid primary key default gen_random_uuid(),
  channel_id   uuid references channels(id) on delete set null,   -- money records outlive the channel and the video
  post_id      uuid references posts(id) on delete set null,
  platform     text not null,
  title        text,
  clip_url     text,
  site         text not null,
  campaign     text not null,
  campaign_url text not null,
  rate         numeric,                          -- dollars per 1,000 views when the clip was planned
  cap          numeric,
  posted_at    timestamptz not null,
  submit_by    timestamptz,                      -- null = no known time limit
  status       text not null default 'to_submit' check (status in ('to_submit', 'submitted', 'approved', 'rejected', 'paid', 'skipped')),
  received     numeric not null default 0 check (received >= 0),  -- dollars, typed in by the owner
  submitted_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (post_id, platform)
);
create index if not exists payouts_channel on payouts (channel_id, posted_at desc);
alter table payouts enable row level security;
