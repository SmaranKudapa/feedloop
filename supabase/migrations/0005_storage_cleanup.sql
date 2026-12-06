-- Real usage of the "videos" bucket, for the worker's cleanup and the dashboard's storage meter.
-- (The old meter summed every upload ever logged in costs, so it never went down after a delete.)
create or replace function public.video_storage_objects()
returns table (name text, bytes bigint, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select o.name, coalesce((o.metadata->>'size')::bigint, 0), o.created_at
  from storage.objects o where o.bucket_id = 'videos' order by o.name;
$$;

create or replace function public.video_storage_bytes()
returns bigint
language sql stable security definer set search_path = ''
as $$
  select coalesce(sum((o.metadata->>'size')::bigint), 0)::bigint from storage.objects o where o.bucket_id = 'videos';
$$;

revoke all on function public.video_storage_objects() from public, anon, authenticated;
revoke all on function public.video_storage_bytes() from public, anon, authenticated;
grant execute on function public.video_storage_objects() to service_role;
grant execute on function public.video_storage_bytes() to service_role;
