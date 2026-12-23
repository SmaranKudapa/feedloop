'use client';

import { useState, useTransition } from 'react';
import { payoutAction } from '@/app/actions';
import { Icon } from '@/components/icons';
import { clock, compact, usd } from '@/lib/format';
import { PAY_SITES, PLATFORM_LABEL, payoutEstimate, type Payout, type PayoutStatus } from '@/lib/types';

const STATUS: Record<PayoutStatus, string> = { to_submit: 'Not submitted yet', submitted: 'Submitted, waiting for approval', approved: 'Approved, earning', rejected: 'Turned down', paid: 'Paid', skipped: 'Not submitted' };
const siteName = (id: string) => PAY_SITES.find((s) => s.id === id)?.label ?? id;
const dollars = (n: number) => usd(n, 2);

function Row({ p, tz }: { p: Payout; tz: string }) {
  const [pending, start] = useTransition();
  const [money, setMoney] = useState<string | null>(null);
  const go = (s: PayoutStatus, received?: number) => start(async () => { await payoutAction(p.id, s, received); setMoney(null); });
  const est = payoutEstimate(p), amount = Number((money ?? '').replace(/[$,]/g, ''));
  const facts = [PLATFORM_LABEL[p.platform], p.views != null && `${compact(p.views)} views`, p.received > 0 ? `${dollars(p.received)} received` : est != null && `about ${dollars(est)} before fees`].filter(Boolean).join(', ');
  return (
    <li className="ref" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <div>
        <h3>{p.clip_url ? <a href={p.clip_url} target="_blank" rel="noreferrer">{p.title ?? 'Clip'}</a> : p.title ?? 'Clip'}</h3>
        <p className="muted num">{facts}</p>
        <p className="faint">{STATUS[p.status]}{p.status === 'to_submit' && p.submit_by ? `. Submit by ${clock(p.submit_by, tz, true)}` : ''}</p>
      </div>
      {money != null ? (
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (amount >= 0) go('paid', amount); }}>
          <input aria-label="Dollars received so far for this clip" inputMode="decimal" autoFocus value={money} onChange={(e) => setMoney(e.target.value)} placeholder="Total $ received so far" style={{ flex: '1 1 160px' }} />
          <button className="btn sm primary" disabled={pending || !money.trim() || !(amount >= 0)}>Save</button>
          <button type="button" className="btn sm" onClick={() => setMoney(null)}>Cancel</button>
        </form>
      ) : (
        <div className="row">
          {p.status === 'to_submit' && <>
            <a className="btn sm primary" href={p.campaign_url} target="_blank" rel="noreferrer">Open campaign</a>
            <button className="btn sm" disabled={pending} onClick={() => go('submitted')}>I submitted it</button>
            <button className="btn sm" disabled={pending} onClick={() => go('skipped')}>Skip</button>
          </>}
          {p.status === 'submitted' && <>
            <button className="btn sm" disabled={pending} onClick={() => go('approved')}>Approved</button>
            <button className="btn sm" disabled={pending} onClick={() => go('rejected')}>Turned down</button>
          </>}
          {(p.status === 'approved' || p.status === 'paid') && <button className="btn sm" disabled={pending} onClick={() => setMoney(p.received ? String(p.received) : '')}>{p.status === 'paid' ? 'Change amount' : 'I got paid'}</button>}
          {p.status !== 'to_submit' && <button className="btn sm" disabled={pending} onClick={() => go(p.status === 'paid' ? 'approved' : p.status === 'approved' || p.status === 'rejected' ? 'submitted' : 'to_submit')}>Undo</button>}
        </div>
      )}
    </li>
  );
}

/** Paid clips, grouped by the campaign that pays for them. */
export function PayoutPanel({ rows, waiting, tz }: { rows: Payout[]; waiting: { id: string; title: string | null; campaign: string }[]; tz: string }) {
  const key = (p: Payout) => `${p.site} ${p.campaign_url}`;
  const groups = [...new Set(rows.map(key))].map((k) => rows.filter((p) => key(p) === k));
  const names = new Set(rows.map((p) => p.campaign));
  const sum = (l: Payout[], f: (p: Payout) => number) => l.reduce((s, p) => s + f(p), 0);
  const soon = [...new Set(waiting.map((w) => w.campaign))];
  return (
    <section className="panel" aria-labelledby="pay-h">
      <div className="panel-head"><h2 id="pay-h">Payouts</h2><span className="muted num">{dollars(sum(rows, (p) => p.received))} received</span></div>
      {groups.map((l) => {
        const g = l[0], todo = l.filter((p) => p.status === 'to_submit').length;
        const open = l.filter((p) => p.status === 'submitted' || p.status === 'approved');
        const next = waiting.filter((w) => w.campaign === g.campaign).length;
        return (
          <details className="fold" key={key(g)} open={todo > 0}>
            <summary><Icon name="videos" /><h3>{g.campaign}</h3><span className="fold-meta">{todo ? `${todo} to submit` : l.length}</span><span className="chev"><Icon name="chevron" /></span></summary>
            <div className="fold-body">
              <p className="muted num">On <a href={g.campaign_url} target="_blank" rel="noreferrer">{siteName(g.site)}</a>: {l.length} {l.length === 1 ? 'clip' : 'clips'}, {dollars(sum(l, (p) => p.received))} received{open.length ? `, about ${dollars(sum(open, (p) => payoutEstimate(p) ?? 0))} coming before fees` : ''}{next ? `, ${next} waiting to post` : ''}.</p>
              <ul className="refs">{l.map((p) => <Row key={p.id} p={p} tz={tz} />)}</ul>
            </div>
          </details>
        );
      })}
      {soon.filter((c) => !names.has(c)).map((c) => <p className="muted" key={c}>{c}: {waiting.filter((w) => w.campaign === c).length} waiting to post</p>)}
    </section>
  );
}
