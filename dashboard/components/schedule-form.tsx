'use client';

import { useActionState, useEffect, useState } from 'react';
import { updateSchedule } from '@/app/actions';
import type { Channel } from '@/lib/types';

const ZONES = ['America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'Europe/London', 'Europe/Berlin', 'Asia/Kolkata', 'Asia/Tokyo', 'Australia/Sydney', 'UTC'];

/** Posts per day + the times they go out. One time per post; extra times are spare slots. */
export function ScheduleForm({ channel }: { channel: Channel }) {
  const [state, action, pending] = useActionState(updateSchedule.bind(null, channel.id), { error: null, ok: false } as { error: string | null; ok: boolean; started?: boolean; times?: string[]; moved?: number });
  const [n, setN] = useState(channel.posts_per_day);
  const [times, setTimes] = useState<string[]>(channel.post_times.length ? channel.post_times : ['09:00']);
  useEffect(() => { if (state.ok && state.times) setTimes(state.times); }, [state]);
  const setCount = (k: number) => {
    const v = Math.max(0, Math.min(24, k));
    setN(v);
    // keep one time per post: add evenly spread times, or drop the extras
    if (v > times.length) {
      const add = Array.from({ length: v - times.length }, (_, i) => `${String(Math.round(9 + ((i + times.length) * 13) / Math.max(1, v)) % 24).padStart(2, '0')}:00`);
      setTimes([...times, ...add]);
    } else if (v > 0 && v < times.length) setTimes(times.slice(0, v));
  };
  return (
    <form action={action} className="sched">
      <div className="sched-row">
        <div>
          <label htmlFor="ppd">Videos per day</label>
          <div className="stepper">
            <button type="button" className="btn sm" onClick={() => setCount(n - 1)} aria-label="One fewer per day">−</button>
            <input id="ppd" name="posts_per_day" type="number" min={0} max={24} value={n} onChange={(e) => setCount(Number(e.target.value))} />
            <button type="button" className="btn sm" onClick={() => setCount(n + 1)} aria-label="One more per day">+</button>
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 220 }}>
          <label>Posting times</label>
          <div className="times">
            {times.map((t, i) => (
              <span key={i} className="time">
                <input type="time" aria-label={`Posting time ${i + 1}`} value={t} onChange={(e) => setTimes(times.map((x, j) => (j === i ? e.target.value : x)))} />
                {times.length > 1 && <button type="button" className="x" aria-label={`Remove ${t}`} onClick={() => { setTimes(times.filter((_, j) => j !== i)); if (n > times.length - 1) setN(times.length - 1); }}>×</button>}
              </span>
            ))}
            {times.length < 24 && <button type="button" className="btn ghost sm" onClick={() => { setTimes([...times, '12:00']); setN(Math.max(n, times.length + 1)); }}>+ time</button>}
          </div>
          <input type="hidden" name="post_times" value={times.join(',')} />
        </div>
        <div>
          <label htmlFor="tz">Time zone</label>
          <select id="tz" name="timezone" defaultValue={channel.timezone} style={{ width: 'auto' }}>{ZONES.map((z) => <option key={z}>{z}</option>)}</select>
        </div>
      </div>
      <div className="row" style={{ marginTop: 14, justifyContent: 'space-between' }}>
        <p className="hint" style={{ margin: 0 }}>{n === 0 ? 'Paused: only videos you ask for get made.' : `${n} video${n > 1 ? 's' : ''} a day. On the free GitHub runner, posts go out within about an hour of each time.`}</p>
        <button className="btn primary sm" disabled={pending}>{pending ? 'Saving…' : 'Save schedule'}</button>
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.ok && <p className="form-ok" role="status">{state.moved ? `Saved. Moved ${state.moved} waiting video${state.moved > 1 ? 's' : ''} onto the new times. ` : 'Saved. '}{state.started ? 'The worker just started and is making any new videos now (a few minutes each).' : 'The worker makes any new videos at its next hourly run.'}</p>}
    </form>
  );
}
