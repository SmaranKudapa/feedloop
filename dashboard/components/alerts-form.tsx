'use client';
import { useActionState } from 'react';
import { connectTelegram, saveAlerts } from '@/app/actions';

type State = { error: string | null; ok: boolean; tested?: boolean };

/** Phone alerts when System health breaks and when it's fixed: Telegram (recommended) or ntfy. */
export function AlertsForm({ topic, email, telegram }: { topic: string | null; email: string | null; telegram: { bot: string | null; connected: boolean } }) {
  const [tg, tgAction, tgPending] = useActionState(connectTelegram, { error: null, ok: false } as State);
  const [state, action, pending] = useActionState(saveAlerts, { error: null, ok: false } as State);
  const on = [telegram.connected && 'Telegram', topic && 'ntfy', email && 'email'].filter(Boolean);
  return (
    <details className="alerts" open={!on.length}>
      <summary>Alerts {on.length ? `on: ${on.join(' + ')}` : 'off'}</summary>
      <p className="hint" style={{ marginTop: 8 }}>One message when something here breaks (Claude plan pause, failed posts, the failure pause, an expired YouTube sign-in, the worker stopping) and one when it’s fixed. Never every hour.</p>

      <form action={tgAction} className="alertsform">
        <b>Telegram {telegram.connected ? <span className="form-ok" style={{ margin: 0 }}>· connected{telegram.bot ? ` to @${telegram.bot}` : ''}</span> : '(recommended)'}</b>
        {!telegram.connected && (
          <ol className="hint" style={{ paddingLeft: 18, margin: '4px 0' }}>
            <li>In Telegram, open <a href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a>, send <code>/newbot</code>, and pick any name and username.</li>
            <li>Tap the link to your new bot BotFather sends, and press <b>Start</b>.</li>
            <li>Copy the token BotFather gave you, paste it below, and press Connect.</li>
          </ol>
        )}
        <label htmlFor="telegram_token">{telegram.connected ? 'Replace bot token (optional)' : 'Bot token'}</label>
        <input id="telegram_token" name="telegram_token" type="password" placeholder={telegram.connected ? 'Saved' : '123456789:AAH…'} autoComplete="off" spellCheck={false} />
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          <button className="btn sm" disabled={tgPending}>{tgPending ? 'Connecting…' : telegram.connected ? 'Send a test' : 'Connect and send a test'}</button>
          {telegram.connected && <button className="btn sm ghost" name="disconnect" value="1" disabled={tgPending}>Disconnect</button>}
        </div>
        {tg.ok && <p className="form-ok" role="status">Done. Check Telegram.</p>}
        {tg.error && <p className="form-error" role="alert">{tg.error}</p>}
      </form>

      <details style={{ marginTop: 14 }}>
        <summary className="hint">Other ways: ntfy app, email</summary>
        <form action={action} className="alertsform">
          <p className="hint">ntfy: install the ntfy app, subscribe to a long random topic name, and enter it here. On iPhone it can need a manual refresh. Email through ntfy.sh only works for addresses verified on an ntfy account.</p>
          <label htmlFor="ntfy_topic">ntfy topic</label>
          <input id="ntfy_topic" name="ntfy_topic" defaultValue={topic ?? ''} placeholder="e.g. feedloop-7k2q9x4m1p" autoComplete="off" spellCheck={false} />
          <label htmlFor="alert_email">Email</label>
          <input id="alert_email" name="email" type="email" defaultValue={email ?? ''} placeholder="you@example.com" />
          <div className="row" style={{ gap: 8, marginTop: 10 }}>
            <button className="btn sm" name="test" value="1" disabled={pending}>{pending ? 'Saving…' : 'Save and send a test'}</button>
            <button className="btn sm ghost" disabled={pending}>Save</button>
          </div>
          {state.ok && <p className="form-ok" role="status">Saved{state.tested ? '. Test sent.' : '.'}</p>}
          {state.error && <p className="form-error" role="alert">{state.error}</p>}
        </form>
      </details>
    </details>
  );
}
