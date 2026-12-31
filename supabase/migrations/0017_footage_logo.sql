-- A logo some campaigns want on screen for the whole clip: a link to its picture (PNG), drawn low on the left (worker/src/render/clip.ts).
alter table public.footage add column if not exists logo_url text;
