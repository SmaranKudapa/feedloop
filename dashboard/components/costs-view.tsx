import Link from 'next/link';
import { CostChart } from '@/components/cost-chart';
import { KIND_COLOR, KIND_LABEL } from '@/lib/cost-kinds';
import { byDay, KINDS, summary } from '@/lib/costs';
import { ago, compact, templateName, usd } from '@/lib/format';
import { AGENTS } from '@/lib/game';
import type { Channel, Cost, PlanUsage, Post } from '@/lib/types';

const ACTIONS_FREE_MIN = 2000; // GitHub Free: included Actions minutes per month (private repos)
const STORAGE_FREE_BYTES = 1024 ** 3; // Supabase Free: 1 GB file storage
// validated categorical palette (dataviz check); agents beyond 4 fold into "Other"
const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#8a8f80'];
const tok = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(Math.round(n)));
const agentOf = (c: Cost) => c.meta?.agent ?? 'other';
const agentName = (k: string) => AGENTS.find((a) => a.key === k)?.name ?? (k === 'other' ? 'Other' : k);

function Meter({ label, value, pct, note, tone }: { label: string; value: string; pct: number | null; note: React.ReactNode; tone?: 'ok' | 'warn' | 'error' }) {
  const t = tone ?? (pct == null ? 'ok' : pct >= 90 ? 'error' : pct >= 70 ? 'warn' : 'ok');
  return (
    <div className={`kpi meter ${t}`}>
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {pct != null && <div className="mbar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}><i style={{ width: `${Math.min(100, Math.max(1, pct))}%` }} /></div>}
      <div className="delta">{note}</div>
    </div>
  );
}

/** Usage of your plans (Claude subscription, GitHub Actions, Supabase) for one channel or all of them. */
export function CostsView({ costs, posts, tz, channels, usage }: { costs: Cost[]; posts: Post[]; tz: string; channels?: Channel[]; usage: PlanUsage }) {
  const llm = costs.filter((c) => c.kind === 'llm');
  const now = Date.now();
  const tokensSince = (ms: number) => llm.filter((c) => now - +new Date(c.created_at) < ms).reduce((s, c) => s + Number(c.units), 0);
  const t5h = tokensSince(5 * 3600_000), t7d = tokensSince(7 * 86400_000), t30 = tokensSince(30 * 86400_000);

  // agents ranked by usage -> top 4 get their own colour, the rest is "Other"
  const byAgent = new Map<string, number>();
  for (const c of llm) byAgent.set(agentOf(c), (byAgent.get(agentOf(c)) ?? 0) + Number(c.units));
  const ranked = [...byAgent.entries()].sort((a, b) => b[1] - a[1]);
  const top = ranked.slice(0, 4).map(([k]) => k);
  const seriesKey = (c: Cost) => (top.includes(agentOf(c)) ? agentOf(c) : 'other');
  const keys = [...top, ...(ranked.length > 4 ? ['other'] : [])];
  const colors: Record<string, string> = Object.fromEntries(keys.map((k, i) => [k, SERIES[k === 'other' ? 4 : i]]));
  const labels = Object.fromEntries(keys.map((k) => [k, agentName(k)]));
  const days = byDay(llm, tz, 30, 'units', seriesKey);
  const colorOf = (k: string) => colors[top.includes(k) ? k : 'other'] ?? SERIES[4];

  const perVideo = new Map<string, number>();
  for (const c of llm) if (c.post_id) perVideo.set(c.post_id, (perVideo.get(c.post_id) ?? 0) + Number(c.units));
  const videos = posts.filter((p) => perVideo.has(p.id)).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, 12);
  const avgPerVideo = perVideo.size ? [...perVideo.values()].reduce((s, v) => s + v, 0) / perVideo.size : 0;

  const pi = usage.planInfo;
  const planTone = usage.plan?.status === 'error' ? 'error' : usage.plan?.status === 'warn' ? 'warn' : 'ok';
  const resets = pi?.resets_at ? new Date(pi.resets_at) : null;
  const paid = costs.some((c) => Number(c.usd) > 0);
  const s = summary(costs, posts, tz);
  const minPct = (usage.minutesMonth / ACTIONS_FREE_MIN) * 100, stPct = (usage.storageBytes / STORAGE_FREE_BYTES) * 100;

  return (
    <div className="stack">
      <div className="kpis">
        <Meter label="Claude plan" tone={planTone} pct={pi?.pct ?? null}
          value={pi?.pct != null ? `${pi.pct}% used` : planTone === 'warn' ? (/reached/.test(usage.plan?.message ?? '') ? 'Limit reached' : 'Near limit') : usage.plan ? 'Has room' : 'No data yet'}
          note={<>{usage.plan ? usage.plan.message.replace(/^Your Claude plan( has room)?:?\s*/, '') : 'Shows up after the next AI request.'}{resets && !isNaN(+resets) ? ` Window resets ${resets.toLocaleString('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', minute: '2-digit' })}.` : ''} <a href="https://claude.ai/settings/usage" target="_blank" rel="noreferrer">Exact % ↗</a></>} />
        <Meter label="Feedloop’s Claude use" pct={null} value={`${tok(t5h)} tokens`} note={<>last 5 hours · {tok(t7d)} this week · ~{tok(avgPerVideo)} per video</>} />
        <Meter label="GitHub Actions (free runner)" pct={minPct} value={`${Math.round(minPct)}%`} note={<>{Math.round(usage.minutesMonth)} of {ACTIONS_FREE_MIN.toLocaleString()} free minutes this month</>} />
        <Meter label="Supabase storage" pct={stPct} value={`${Math.round(stPct)}%`} note={<>{(usage.storageBytes / 1024 ** 2).toFixed(0)} MB of 1 GB free (videos + thumbnails)</>} />
      </div>
      <p className="hint" style={{ marginTop: -8 }}>
        Claude Code doesn’t give background runs your exact plan percentage, only whether the plan has room, is close to its limit, or is limited until a reset. Feedloop records that on every request; the exact number is on claude.ai. Everything else runs on free tiers ($0).
      </p>

      <section className="panel" aria-labelledby="tk-h">
        <div className="panel-head"><h2 id="tk-h">Claude tokens per day</h2><span className="muted" style={{ fontSize: 13 }}>{tok(t30)} in the last 30 days · hover a day for the breakdown</span></div>
        {llm.length ? <CostChart days={days} kinds={keys} unit="tokens" labels={labels} colors={colors} /> : <p className="muted">No AI usage recorded yet.</p>}
      </section>

      <div className="grid-2">
        <section className="panel" aria-labelledby="ag-h">
          <div className="panel-head"><h2 id="ag-h">Which agents use it</h2></div>
          {ranked.length ? <ul className="kindbars">
            {ranked.map(([k, v]) => (
              <li key={k}>
                <span className="row" style={{ gap: 8 }}><i className="pdot" style={{ background: colorOf(k) }} />{agentName(k)}</span>
                <span className="kb"><i style={{ width: `${t30 ? (v / t30) * 100 : 0}%`, background: colorOf(k) }} /></span>
                <span className="num r">{Math.round(t30 ? (v / t30) * 100 : 0)}%</span>
              </li>
            ))}
          </ul> : <p className="muted">Nothing yet.</p>}
          <p className="hint" style={{ marginTop: 12 }}>Each video costs one ideator and one reviewer request (more if the reviewer sends it back). The Format Lab is the biggest single job but runs about once a week.</p>
        </section>

        {channels ? (
          <section className="panel" aria-labelledby="cc-h">
            <div className="panel-head"><h2 id="cc-h">By channel</h2></div>
            <div className="table-scroll"><table>
              <thead><tr><th>Channel</th><th className="r">Videos made</th><th className="r">Tokens, 30 days</th><th className="r">Per video</th></tr></thead>
              <tbody>{channels.map((c) => {
                const mine = llm.filter((x) => x.channel_id === c.id);
                const total = mine.reduce((a, x) => a + Number(x.units), 0);
                const vids = new Set(mine.filter((x) => x.post_id).map((x) => x.post_id)).size;
                return <tr key={c.id}><td><Link href={`/channels/${c.id}/costs`}>{c.name}</Link></td><td className="r">{vids}</td><td className="r">{tok(total)}</td><td className="r">{vids ? tok(total / vids) : '-'}</td></tr>;
              })}</tbody>
            </table></div>
          </section>
        ) : (
          <section className="panel" aria-labelledby="pv-h">
            <div className="panel-head"><h2 id="pv-h">Per video</h2></div>
            {videos.length ? <div className="table-scroll"><table>
              <thead><tr><th>Video</th><th>Format</th><th className="r">Tries</th><th className="r">Tokens</th></tr></thead>
              <tbody>{videos.map((p) => (
                <tr key={p.id}><td style={{ minWidth: 200 }}>{p.title ?? p.prompt ?? 'Untitled'}</td><td className="muted">{templateName(p.spec?.template)}</td><td className="r">{(p.iterations?.length ?? 0) + (p.video_url ? 1 : 0) || '-'}</td><td className="r">{tok(perVideo.get(p.id) ?? 0)}</td></tr>
              ))}</tbody>
            </table></div> : <p className="muted">No videos made yet.</p>}
          </section>
        )}
      </div>

      {paid && (
        <section className="panel" aria-labelledby="paid-h">
          <div className="panel-head"><h2 id="paid-h">Paid usage</h2><span className="muted" style={{ fontSize: 13 }}>Only if a pay-per-use key or paid hosting is used</span></div>
          <div className="kpis" style={{ marginBottom: 0 }}>
            <div className="kpi"><div className="label">Spent, last 30 days</div><div className="value">{usd(s.total, 2)}</div><div className="delta">{usd(s.spentToday, 2)} today</div></div>
            <div className="kpi"><div className="label">Per video</div><div className="value">{usd(s.perVideo)}</div><div className="delta">{s.made} videos</div></div>
            <div className="kpi"><div className="label">Projected this month</div><div className="value">{usd(s.monthly, 2)}</div><div className="delta">At the last 30 days’ pace</div></div>
          </div>
          <ul className="kindbars" style={{ marginTop: 16 }}>
            {KINDS.filter((k) => s.byKind[k] > 0).map((k) => (
              <li key={k}><span className="row" style={{ gap: 8 }}><i className="pdot" style={{ background: KIND_COLOR[k] }} />{KIND_LABEL[k]}</span><span className="kb"><i style={{ width: `${s.total ? (s.byKind[k] / s.total) * 100 : 0}%`, background: KIND_COLOR[k] }} /></span><span className="num r">{usd(s.byKind[k], 2)}</span></li>
            ))}
          </ul>
        </section>
      )}
      {usage.plan && <p className="faint" style={{ fontSize: 12 }}>Plan status last updated {ago(usage.plan.updated_at)} ago · {compact(llm.length)} AI requests in 30 days</p>}
    </div>
  );
}
