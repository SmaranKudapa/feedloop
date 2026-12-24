-- Adds one posting time to a channel every few days (state in worker_state 'ramp:<channel id>').
-- Stops by itself at the end of its list, and as soon as the owner changes posts per day or pauses the channel.
create or replace function public.posting_ramp(p_today date default null) returns integer
language plpgsql set search_path = '' as $$
declare r record; c record; v_today date; n int; done int := 0;
begin
  for r in select key, value from public.worker_state where key like 'ramp:%' and coalesce((value->>'on')::boolean, false) loop
    select * into c from public.channels where id = substring(r.key from 6)::uuid;
    if not found then continue; end if;
    v_today := coalesce(p_today, (now() at time zone c.timezone)::date);
    n := (r.value->>'n')::int;
    if c.posts_per_day <> n or c.status <> 'active' or not c.autopilot then
      update public.worker_state set value = value || '{"on": false, "stopped": "the owner changed the schedule"}'::jsonb where key = r.key;
      continue;
    end if;
    if v_today < (r.value->>'next')::date then continue; end if;
    n := n + 1;
    update public.channels set posts_per_day = n,
      post_times = (select array_agg(t order by t) from (select t from jsonb_array_elements_text(r.value->'times') with ordinality x(t, i) where i <= n) y)
      where id = c.id;
    update public.worker_state set value = value || jsonb_build_object('n', n, 'next', v_today + (value->>'every')::int, 'on', n < jsonb_array_length(value->'times')) where key = r.key;
    done := done + 1;
  end loop;
  return done;
end $$;
revoke execute on function public.posting_ramp(date) from public, anon, authenticated;
-- pg_cron, once a day just after midnight Pacific: select cron.schedule('feedloop-posting-ramp', '10 8 * * *', 'select public.posting_ramp()');
