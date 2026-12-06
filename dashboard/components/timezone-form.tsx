'use client';
import { useActionState, useEffect, useState } from 'react';
import { setTimezone } from '@/app/actions';

/** Dashboard-wide time zone. Defaults the list to your browser's zone if it isn't saved yet. */
export function TimezoneForm({ current, zones }: { current: string; zones: string[] }) {
  const [state, action, pending] = useActionState(setTimezone, { error: null, ok: false } as { error: string | null; ok: boolean; moved?: number });
  const [browser, setBrowser] = useState<string | null>(null);
  useEffect(() => { try { setBrowser(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { /* ignore */ } }, []);
  const list = browser && !zones.includes(browser) ? [browser, ...zones] : zones;
  const label = (z: string) => z.replace(/_/g, ' ').replace('/', ' · ');
  return (
    <form action={action} className="tzform" id="timezone">
      <label htmlFor="tz-global">Time zone</label>
      <select id="tz-global" name="timezone" defaultValue={current}>
        {list.map((z) => <option key={z} value={z}>{label(z)}{z === browser ? ' (this device)' : ''}</option>)}
      </select>
      <button className="btn sm" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
      {state.ok && <span className="form-ok" role="status">Saved{state.moved ? `, ${state.moved} waiting video${state.moved > 1 ? 's' : ''} re-timed` : ''}.</span>}
      {state.error && <span className="form-error" role="alert">{state.error}</span>}
      {browser && browser !== current && !state.ok && <span className="hint">This device is on {label(browser)}.</span>}
    </form>
  );
}
