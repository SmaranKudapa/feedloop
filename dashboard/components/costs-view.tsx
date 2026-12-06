import Link from 'next/link';
import { CostChart } from '@/components/cost-chart';
import { KIND_COLOR, KIND_LABEL } from '@/lib/cost-kinds';
import { byDay, KINDS, summary } from '@/lib/costs';
import { ago, compact, templateName, usd } from '@/lib/format';
import { AGENTS } from '@/lib/game';
import { capacityOf, fmtPct, pctOf, videoWeights, weightOf, type PlanCalibration } from '@/lib/plan';
import { PlanCalibrationForm } from '@/components/plan-calibration-form';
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
export function CostsView({ costs, posts, tz, channels, usage, cal }: { costs: Cost[]; posts: Post[]; tz: string; channels?: Channel[]; usage: PlanUsage; cal: PlanCalibration | null }) {
  const llm = costs.filter((c) => c.kind === 'llm');
  const now = Date.now();
  const tokensSince = (ms: number) => llm.filter((c) => now - +new Date(c.created_at) < ms).reduce((s, c) => s + Number(c.units), 0);
  const t5h = tokensSince(5 * 3600_000), t7d = tokensSince(7 * 86400_000), t30 = tokensSince(30 * 86400_000);

  // plan estimate: each request's weight, scaled by the calibration to % of the weekly limit
  const cap = capacityOf(cal);
  const pct = (w: number) => pctOf(w, cap);
  const weightSince = (ms: number) => llm.filter((c) => now - +new Date(c.created_at) < ms).reduce((s, c) => s + weightOf(c), 0);
  const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: tz });
  const tToday = llm.filter((c) => new Date(c.created_at).toLocaleDateString('en-CA', { timeZone: tz }) === todayKey).reduce((s, c) => s + Number(c.units), 0);
  const wToday = llm.filter((c) => new Date(c.created_at).toLocaleDateString('en-CA', { timeZone: tz }) === todayKey).reduce((s, c) => s + weightOf(c), 0);
  const w7d = weightSince(7 * 86400_000), w30 = weightSince(30 * 86400_000);
  // measure everything by plan weight; before calibration the bars show tokens instead
  const measure = (c: Cost) => (cap ? (weightOf(c) / cap) * 100 : Number(c.units));

  // agents ranked by usage -> top 4 get their own colour, the rest is "Other"
  const byAgent = new Map<string, number>();
  const tokByAgent = new Map<string, number>();
  for (const c of llm) { byAgent.set(agentOf(c), (byAgent.get(agentOf(c)) ?? 0) + weightOf(c)); tokByAgent.set(agentOf(c), (tokByAgent.get(agentOf(c)) ?? 0) + Number(c.units)); }
  const ranked = [...byAgent.entries()].sort((a, b) => b[1] - a[1]);
  const top = ranked.slice(0, 4).map(([k]) => k);
  const seriesKey = (c: Cost) => (top.includes(agentOf(c)) ? agentOf(c) : 'other');
  const keys = [...top, ...(ranked.length > 4 ? ['other'] : [])];
  const colors: Record<string, string> = Object.fromEntries(keys.map((k, i) => [k, SERIES[k === 'other' ? 4 : i]]));
  const labels = Object.fromEntries(keys.map((k) => [k, agentName(k)]));
  const days = byDay(llm, tz, 30, measure, seriesKey);
  const dayTokens = Object.fromEntries(byDay(llm, tz, 30, 'units').map((d) => [d.day, `${tok(d.total)} tokens`]));
  const colorOf = (k: string) => colors[top.includes(k) ? k : 'other'] ?? SERIES[4];

  // per video: its own requests (ideator, reviewer, revisions); everything else is overhead shared by all videos
  const { byVideo, overhead } = videoWeights(llm);
  const perVideoTok = new Map<string, number>();
  for (const c of llm) if (c.post_id) perVideoTok.set(c.post_id, (perVideoTok.get(c.post_id) ?? 0) + Number(c.units));
  const videos = posts.filter((p) => byVideo.has(p.id)).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, 15);
  const direct = [...byVideo.values()];
  const avgDirect = direct.length ? direct.reduce((s, v) => s + v, 0) / direct.length : 0;
  const overheadShare = direct.length ? overhead / direct.length : 0;
  const avgTok = perVideoTok.size ? [...perVideoTok.values()].reduce((s, v) => s + v, 0) / perVideoTok.size : 0;
  const madeThisWeek = new Set(llm.filter((c) => c.post_id && now - +new Date(c.created_at) < 7 * 86400_000).map((c) => c.post_id)).size;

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
        {cap ? <>
          <Meter label="Feedloop today" pct={null} value={`≈${fmtPct(pct(wToday))}`} note={<>of your weekly limit · {tok(tToday)} tokens today · {fmtPct(pct(w7d))} ({tok(t7d)} tokens) over the last 7 days</>} />
          <Meter label="Per video" pct={null} value={`≈${fmtPct(pct(avgDirect + overheadShare))}`} note={<>of your weekly limit · ~{tok(avgTok)} tokens: {fmtPct(pct(avgDirect))} making it + {fmtPct(pct(overheadShare))} shared overhead · {madeThisWeek} made this week</>} />
        </> : <Meter label="Feedloop’s Claude use" pct={null} value={`${tok(t5h)} tokens`} note={<>last 5 hours · {tok(t7d)} this week · ~{tok(avgTok)} per video. <a href="#calibrate">Turn this into plan %</a></>} />}
        <Meter label="GitHub Actions (free runner)" pct={minPct} value={`${Math.round(minPct)}%`} note={<>{Math.round(usage.minutesMonth)} of {ACTIONS_FREE_MIN.toLocaleString()} free minutes this month</>} />
        <Meter label="Supabase storage" pct={stPct} value={`${Math.round(stPct)}%`} note={<>{(usage.storageBytes / 1024 ** 2).toFixed(0)} MB of 1 GB free (videos + thumbnails; old files are cleaned up automatically)</>} />
      </div>
      {cap ? (
        <details className="hint" style={{ marginTop: -8 }}>
          <summary>How accurate are these %? Good estimates, not exact readings. Based on {cal!.source === 'claude' ? 'a weekly' : 'your weekly'} {fmtPct(cal!.pct)} on {new Date(cal!.at).toLocaleDateString('en-US', { timeZone: tz, month: 'short', day: 'numeric' })}.</summary>
          <p style={{ marginTop: 8 }}>
            Claude Code doesn’t tell background runs how much of your plan each request used. So Feedloop weighs every request by its tokens (cache reads count much less than fresh input and output, as they do for Anthropic’s compute), then scales the weights using one real reading of your weekly limit: {cal!.source === 'claude' ? 'one Claude Code reported itself' : 'the one you typed in'}.
            If you used Claude yourself in that same week, your use was in that reading too, so Feedloop’s numbers read high (the safe direction). Recalibrating after a quiet week makes them sharper. All % are of the <b>weekly</b> limit; the 5-hour limit is separate. Requests from before Dec 6 only had token totals, so they’re rougher.
          </p>
          <PlanCalibrationForm compact />
        </details>
      ) : (
        <section className="panel" aria-labelledby="cal-h">
          <div className="panel-head"><h2 id="cal-h">See usage as % of your plan</h2><span className="muted" style={{ fontSize: 13 }}>One-time setup, about 10 seconds</span></div>
          <p>Open <a href="https://claude.ai/settings/usage" target="_blank" rel="noreferrer">claude.ai/settings/usage ↗</a> and type the <b>weekly</b> % and the day it resets. Best on a week you haven’t used Claude much yourself.</p>
          <PlanCalibrationForm />
          <p className="hint" style={{ marginTop: 8 }}>Claude Code doesn’t give background runs a per-request %, so Feedloop pairs that one reading with what it used this week, then estimates each video and day from its tokens. Everything else runs on free tiers.</p>
        </section>
      )}

      <section className="panel" aria-labelledby="tk-h">
        <div className="panel-head"><h2 id="tk-h">{cap ? 'Weekly limit used per day' : 'Claude tokens per day'}</h2><span className="muted" style={{ fontSize: 13 }}>{cap ? `≈${fmtPct(pct(w30))} (${tok(t30)} tokens)` : tok(t30)} in the last 30 days · hover a day for the breakdown</span></div>
        {llm.length ? <CostChart days={days} kinds={keys} unit={cap ? 'pct' : 'tokens'} labels={labels} colors={colors} secondary={cap ? dayTokens : undefined} /> : <p className="muted">No AI usage recorded yet.</p>}
        {cap && <p className="hint" style={{ marginTop: 8 }}>Each bar is the share of your weekly limit Feedloop used that day. Seven days of bars add up to its share of a week.</p>}
      </section>

      <div className="grid-2">
        <section className="panel" aria-labelledby="ag-h">
          <div className="panel-head"><h2 id="ag-h">Which agents use it</h2></div>
          {ranked.length ? <ul className="kindbars">
            {ranked.map(([k, v]) => (
              <li key={k}>
                <span className="row" style={{ gap: 8 }}><i className="pdot" style={{ background: colorOf(k) }} />{agentName(k)}</span>
                <span className="kb"><i style={{ width: `${w30 ? (v / w30) * 100 : 0}%`, background: colorOf(k) }} /></span>
                <span className="num r">{cap ? <>{fmtPct(pct(v))} <span className="faint">· {tok(tokByAgent.get(k) ?? 0)}</span></> : `${Math.round(w30 ? (v / w30) * 100 : 0)}% · ${tok(tokByAgent.get(k) ?? 0)}`}</span>
              </li>
            ))}
          </ul> : <p className="muted">Nothing yet.</p>}
          <p className="hint" style={{ marginTop: 12 }}>{cap ? 'Share of your weekly limit, last 30 days. ' : 'Share of Feedloop’s Claude use, last 30 days. '}Each video costs one ideator and one reviewer request, more for each revision. Scout, Format Lab, strategist and rule editing aren’t tied to one video, so they count as shared overhead.</p>
        </section>

        {channels ? (
          <section className="panel" aria-labelledby="cc-h">
            <div className="panel-head"><h2 id="cc-h">By channel</h2></div>
            <div className="table-scroll"><table>
              <thead><tr><th>Channel</th><th className="r">Videos made</th><th className="r">{cap ? 'Plan · tokens, 30 days' : 'Tokens, 30 days'}</th><th className="r">Per video</th></tr></thead>
              <tbody>{channels.map((c) => {
                const mine = llm.filter((x) => x.channel_id === c.id);
                const w = mine.reduce((a, x) => a + weightOf(x), 0), t = mine.reduce((a, x) => a + Number(x.units), 0);
                const show = (wt: number, tk: number) => (cap ? `${fmtPct(pct(wt))} · ${tok(tk)}` : tok(tk));
                const vids = new Set(mine.filter((x) => x.post_id).map((x) => x.post_id)).size;
                return <tr key={c.id}><td><Link href={`/channels/${c.id}/costs`}>{c.name}</Link></td><td className="r">{vids}</td><td className="r">{show(w, t)}</td><td className="r">{vids ? show(w / vids, t / vids) : '-'}</td></tr>;
              })}</tbody>
            </table></div>
          </section>
        ) : (
          <section className="panel" aria-labelledby="pv-h">
            <div className="panel-head"><h2 id="pv-h">Per video</h2></div>
            {videos.length ? <div className="table-scroll"><table>
              <thead><tr><th>Video</th><th>Format</th><th className="r">Tries</th>{cap && <th className="r">Plan used</th>}<th className="r">Tokens</th></tr></thead>
              <tbody>{videos.map((p) => (
                <tr key={p.id}><td style={{ minWidth: 200 }}>{p.title ?? p.prompt ?? 'Untitled'}</td><td className="muted">{templateName(p.spec?.template)}</td><td className="r">{(p.iterations?.length ?? 0) + (p.video_url || p.status === 'published' ? 1 : 0) || '-'}</td>{cap && <td className="r">{fmtPct(pct(byVideo.get(p.id) ?? 0))}</td>}<td className="r">{tok(perVideoTok.get(p.id) ?? 0)}</td></tr>
              ))}
              <tr><td className="muted" colSpan={3}>Not tied to one video (scout, Format Lab, strategist, rules)</td>{cap && <td className="r muted">{fmtPct(pct(overhead))}</td>}<td className="r muted">{tok(llm.filter((c) => !c.post_id).reduce((a, c) => a + Number(c.units), 0))}</td></tr>
              </tbody>
            </table></div> : <p className="muted">No videos made yet.</p>}
            {cap && videos.length > 0 && <p className="hint" style={{ marginTop: 8 }}>% of your weekly limit, last 30 days. Re-reviews of a waiting video count toward that video. Add ≈{fmtPct(pct(overheadShare))} per video for shared overhead.</p>}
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
