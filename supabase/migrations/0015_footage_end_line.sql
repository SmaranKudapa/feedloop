-- A line some campaigns want at the end of every clip ("Play Knife Rivals on Roblox"), drawn over the last seconds.
alter table public.footage add column if not exists end_line text;
