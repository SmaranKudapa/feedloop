-- Guru Tales characters (Dec 8 2026): every character is a saved design that the story renderer draws the same
-- way in every video (worker/src/story/characters.ts). The seed cast is added the first time a story is planned;
-- characters the ideator designs while planning are saved here and reused. character = the CharDesign JSON.
create table if not exists story_characters (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references channels(id) on delete cascade,
  key text not null,
  character jsonb not null,
  uses int not null default 0,
  created_by text not null default 'seed', -- seed | ideator | owner
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (channel_id, key)
);
create index if not exists story_characters_channel on story_characters(channel_id);
alter table story_characters enable row level security;
