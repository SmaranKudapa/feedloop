'use client';
import { useActionState } from 'react';
import { saveAlerts } from '@/app/actions';

/** Phone push (ntfy) and/or email when System health breaks and when it's fixed. */
export function AlertsForm({ topic, email }: { topic: string | null; email: string | null }) {
  const [state, action, pending] = useActionState(saveAlerts, { error: null, ok: false } as { error: string | null; ok: boolean; tested?: boolean });
  const on = !!(topic || email);
  return (
    <details className="alerts" open={!on}>
      <summary>Alerts {on ? `on: ${[topic && 'phone', email && 'email'].filter(Boolean).join(' + ')}` : 'off'}</summary>
      <form action={action} className="alertsform">
        <p className="hint">You get one message when something here breaks (including the Claude plan pause, failed posts, the failure pause, an expired YouTube sign-in or the worker stopping) and one when it’s fixed. Free, through ntfy.sh, no account.</p>
        <p className="hint"><b>Phone:</b> install the <a href="https://ntfy.sh" target="_blank" rel="noreferrer">ntfy</a> app, tap +, subscribe to a long random topic name you make up, and enter the same name here. Anyone who knows the name can read the alerts, so make it unguessable.</p>
        <label htmlFor="ntfy_topic">ntfy topic</label>
        <input id="ntfy_topic" name="ntfy_topic" defaultValue={topic ?? ''} placeholder="e.g. feedloop-7k2q9x4m1p" autoComplete="off" spellCheck={false} />
        <label htmlFor="alert_email">Email (optional, problems only)</label>
        <input id="alert_email" name="email" type="email" defaultValue={email ?? ''} placeholder="you@example.com" />
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          <button className="btn sm" name="test" value="1" disabled={pending}>{pending ? 'Saving…' : 'Save and send a test'}</button>
          <button className="btn sm ghost" disabled={pending}>Save</button>
        </div>
        {state.ok && <p className="form-ok" role="status">Saved{state.tested ? '. Test sent: check your phone or inbox (email can land in spam the first time).' : '.'}</p>}
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
      </form>
    </details>
  );
}
