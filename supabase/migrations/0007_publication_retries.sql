-- A platform that failed for an already-published video is retried a few times (e.g. after fixing a setting)
alter table publications add column if not exists attempts int not null default 0;
alter table publications add column if not exists failed_at timestamptz;
