-- Character portraits for the dashboard (Dec 9 2026): the worker draws each saved story character standing and
-- uploads it to the videos bucket (characters/<channel>/<key>.png); the URL ends with ?v=<hash of the design>.
alter table story_characters add column if not exists portrait_url text;
