'use client';
import { useActionState, useEffect, useState, useTransition } from 'react';
import { Icon } from './icons';
import { connectTelegram, setTelegramMessages } from '@/app/actions';

type State = { error: string | null; ok: boolean };

function MessageSwitch({ kind, value, label }: { kind: 'posts' | 'paid'; value: boolean; label: string }) {
  const [on, setOn] = useState(value);
  const [pending, start] = useTransition();
  useEffect(() => setOn(value), [value]);
  return (
    <button type="button" role="switch" aria-checked={on} className="switch" disabled={pending}
      onClick={() => { const next = !on; setOn(next); start(async () => { try { await setTelegramMessages(kind, next); } catch { setOn(!next); } }); }}>
      <span className="track" aria-hidden="true" />
      {label}
    </button>
  );
}

/** Telegram: alerts as things happen, and the morning summary (worker/src/digest.ts). */
export function AlertsForm({ telegram }: { telegram: { bot: string | null; connected: boolean; posts: boolean; paid: boolean } }) {
  const [tg, tgAction, tgPending] = useActionState(connectTelegram, { error: null, ok: false } as State);
  return (
    <details className="alerts">
      <summary><Icon name="bell" size={18} />Telegram alerts <span className={`tag ${telegram.connected ? 'live' : ''}`}>{telegram.connected ? 'On' : 'Off'}</span></summary>
      <form action={tgAction} className="alertsform">
        {telegram.connected && telegram.bot && <p className="muted">Sent by @{telegram.bot}. Alerts as they happen, and a summary at 8 AM.</p>}
        {!telegram.connected && (
          <ol className="hint" style={{ paddingLeft: 18, margin: '4px 0' }}>
            <li>In Telegram, open <a href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a>, send <code>/newbot</code>, and pick a name.</li>
            <li>Open your new bot and press <b>Start</b>.</li>
            <li>Paste its token below.</li>
          </ol>
        )}
        {telegram.connected && <div className="stack" style={{ gap: 4, margin: '8px 0 14px' }}>
          <MessageSwitch kind="posts" value={telegram.posts} label="When a video posts" />
          <MessageSwitch kind="paid" value={telegram.paid} label="When a paid clip needs submitting" />
        </div>}
        <label htmlFor="telegram_token">{telegram.connected ? 'Replace bot token' : 'Bot token'}</label>
        <input id="telegram_token" name="telegram_token" type="password" placeholder={telegram.connected ? 'Saved' : '123456789:AAH…'} autoComplete="off" spellCheck={false} />
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          <button className="btn sm" disabled={tgPending}>{tgPending ? 'Connecting…' : telegram.connected ? 'Send a test' : 'Connect'}</button>
          {telegram.connected && <button className="btn sm ghost" name="disconnect" value="1" disabled={tgPending}>Disconnect</button>}
        </div>
        {tg.ok && <p className="form-ok" role="status">Done. Check Telegram.</p>}
        {tg.error && <p className="form-error" role="alert">{tg.error}</p>}
      </form>
    </details>
  );
}
