'use client';

import { useEffect, useState, useTransition } from 'react';
import { payoutAction } from '@/app/actions';
import { CopyLink } from '@/components/copy-link';
import { Icon } from '@/components/icons';
import { Ring } from '@/components/ui';
import type { Payout, WaitingPayout } from '@/lib/types';

const WINDOW = 30 * 60_000;
/** Deadlines are shown in the time zone of the phone or computer in your hand, whatever zone the channel posts in. */
const at = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const day = (iso: string, now: number) => {
  const d = new Date(iso), diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86400_000);
  return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'long' });
};

function Due({ p, now }: { p: Payout; now: number }) {
  const [pending, start] = useTransition();
  const left = p.submit_by ? new Date(p.submit_by).getTime() - now : null, late = left != null && left <= 0;
  const min = left == null ? null : Math.ceil(left / 60_000), tone = late || (min != null && min <= 10) ? 'error' : 'warn';
  return (
    <li className={`due ${tone}`} role={late ? undefined : 'alert'}>
      <Ring pct={left == null ? 100 : late ? 0 : (left / WINDOW) * 100} size={56} tone={tone} label={late ? 'Time is up' : 'Time left to submit'}>
        {late ? <Icon name="close" size={20} /> : min == null ? <Icon name="check" size={20} /> : <b className="num">{min}<small>m</small></b>}
      </Ring>
      <div>
        <h3>{p.clip_url ? <a href={p.clip_url} target="_blank" rel="noreferrer">{p.title ?? 'Clip'}</a> : p.title ?? 'Clip'}</h3>
        <p className="muted num">{late ? `Was due ${day(p.submit_by!, now).toLowerCase()} at ${at(p.submit_by!)}` : p.submit_by ? `Submit by ${at(p.submit_by)}` : 'Submit any time'}</p>
      </div>
      <div className="row">
        {p.clip_url && <CopyLink url={p.clip_url} title={p.title} />}
        <a className="btn sm primary" href={p.campaign_url} target="_blank" rel="noreferrer">Open campaign</a>
        <button className="btn sm" disabled={pending} onClick={() => start(async () => { await payoutAction(p.id, 'submitted'); })}>I submitted it</button>
        {late && <button className="btn sm" disabled={pending} onClick={() => start(async () => { await payoutAction(p.id, 'skipped'); })}>Missed it</button>}
      </div>
    </li>
  );
}

/** What to submit right now (with the minutes left), and when each queued paid clip will need it. */
export function SubmitClock({ open, waiting }: { open: Payout[]; waiting: WaitingPayout[] }) {
  const [now, setNow] = useState<number | null>(null); // set in the browser only: the server doesn't know the owner's time zone
  useEffect(() => { const tick = () => setNow(Date.now()); tick(); const t = setInterval(tick, 10_000); return () => clearInterval(t); }, []);
  if (now == null || (!open.length && !waiting.length)) return null;
  // the one running out first, then the ones without a limit, then the ones already late
  const rank = (p: Payout) => { const t = p.submit_by ? new Date(p.submit_by).getTime() : null; return t == null ? 1e15 : t > now ? t : 3e15 - t; };
  const urgent = [...open].sort((a, b) => rank(a) - rank(b));
  const next = waiting.filter((w) => w.at).sort((a, b) => a.at!.localeCompare(b.at!)), days = [...new Set(next.map((w) => day(w.at!, now)))];
  return (
    <div className="submit">
      {urgent.length > 0 && <ul className="dues">{urgent.map((p) => <Due key={p.id} p={p} now={now} />)}</ul>}
      {days.map((d) => (
        <section key={d} aria-label={`Clips to submit ${d.toLowerCase()}`}>
          <h3 className="submit-day">{d}</h3>
          <ol className="submit-line">
            {next.filter((w) => day(w.at!, now) === d).map((w) => (
              <li key={w.id}>
                <time className="num" dateTime={w.at!}>{at(w.at!)}</time>
                <div><b>{w.title ?? 'Clip'}</b><span className="muted num">{w.due ? `Submit by ${at(w.due)}` : 'Submit any time'}</span></div>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {waiting.some((w) => !w.at) && <p className="muted">{waiting.filter((w) => !w.at).length} more without a time yet</p>}
    </div>
  );
}
