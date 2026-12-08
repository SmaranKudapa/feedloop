-- Math War roster (Dec 7 2026): every math ball is saved and reused. The ideator can invent new balls while
-- planning a video; they are saved here for later videos. ball = the MathBall JSON (worker/src/math/roster.ts).
create table if not exists math_balls (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references channels(id) on delete cascade,
  key text not null,
  ball jsonb not null,
  wins int not null default 0,
  losses int not null default 0,
  uses int not null default 0,
  created_by text not null default 'seed', -- seed | ideator | owner
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (channel_id, key)
);
create index if not exists math_balls_channel on math_balls(channel_id);
alter table math_balls enable row level security;
