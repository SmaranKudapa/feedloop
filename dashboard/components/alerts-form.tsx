'use client';
import { useActionState } from 'react';
import { connectTelegram } from '@/app/actions';

type State = { error: string | null; ok: boolean };

/** Telegram alerts when System health breaks and when it's fixed. */
export function AlertsForm({ telegram }: { telegram: { bot: string | null; connected: boolean } }) {
  const [tg, tgAction, tgPending] = useActionState(connectTelegram, { error: null, ok: false } as State);
  return (
    <details className="alerts" open={!telegram.connected}>
      <summary>Telegram alerts {telegram.connected ? 'on' : 'off'}</summary>
      <p className="hint" style={{ marginTop: 8 }}>One message when something here breaks (Claude plan pause, failed posts, the failure pause, an expired YouTube sign-in, the worker stopping) and one when it’s fixed. Never every hour.</p>

      <form action={tgAction} className="alertsform">
        <b>Telegram {telegram.connected ? <span className="form-ok" style={{ margin: 0 }}>· connected{telegram.bot ? ` to @${telegram.bot}` : ''}</span> : ''}</b>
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

    </details>
  );
}
