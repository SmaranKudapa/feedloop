'use client';
import { useActionState } from 'react';
import { setPlanCalibration } from '@/app/actions';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Type in the weekly % from claude.ai once; Feedloop scales every request's estimate from it. */
export function PlanCalibrationForm({ compact }: { compact?: boolean }) {
  const [state, action, pending] = useActionState(setPlanCalibration, { error: null, ok: false } as { error: string | null; ok: boolean });
  return (
    <form action={action} className="tzform" id="calibrate">
      <label htmlFor="cal-pct">{compact ? 'Recalibrate: weekly %' : 'Weekly limit used on claude.ai'}</label>
      <input id="cal-pct" name="pct" inputMode="decimal" placeholder="e.g. 34" required style={{ width: 80 }} aria-describedby="cal-hint" />
      <label htmlFor="cal-day" className="sr-only">Resets on</label>
      <select id="cal-day" name="reset_day" defaultValue="">
        <option value="">Resets: not sure</option>
        {DAYS.map((d, i) => <option key={d} value={i}>Resets {d}</option>)}
      </select>
      <button className="btn sm" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
      {state.ok && <span className="form-ok" role="status">Saved. Estimates updated.</span>}
      {state.error && <span className="form-error" role="alert">{state.error}</span>}
    </form>
  );
}
