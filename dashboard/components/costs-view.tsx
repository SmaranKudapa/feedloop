import Link from 'next/link';
import { CostChart } from '@/components/cost-chart';
import { KIND_COLOR, KIND_LABEL } from '@/lib/cost-kinds';
import { byDay, KINDS, summary } from '@/lib/costs';
import { templateName, usd } from '@/lib/format';
import { AGENTS } from '@/lib/game';
import { capacityOf, fmtPct, pctOf, videoWeights, weightOf, type PlanCalibration } from '@/lib/plan';
import { PlanCalibrationForm } from '@/components/plan-calibration-form';
import { Fold, Ring, Roll } from '@/components/ui';
import { brandOf } from '@/lib/types';
import type { Channel, Cost, PlanUsage, Post } from '@/lib/types';

const ACTIONS_FREE_MIN = 2000; // GitHub Free: included Actions minutes per month (private repos)
const STORAGE_FREE_BYTES = 1024 ** 3; // Supabase Free: 1 GB file storage
// validated categorical palette (dataviz check); agents beyond 4 fold into "Other"
const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#8a8f80'];
const tok = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(Math.round(n)));
const agentOf = (c: Cost) => c.meta?.agent ?? 'other';
const agentName = (k: string) => AGENTS.find((a) => a.key === k)?.name ?? (k === 'other' ? 'Other' : k);

function Meter({ label, value, pct, note, tone }: { label: string; value: string; pct: number | null; note?: React.ReactNode; tone?: 'ok' | 'warn' | 'error' }) {
  const t = tone ?? (pct == null ? 'ok' : pct >= 90 ? 'error' : pct >= 70 ? 'warn' : 'ok');
  return (
    <div className={`meter ${t}`}>
      {pct != null ? <Ring pct={pct} tone={t} label={label} size={76}><b className="num">{Math.round(pct)}%</b></Ring> : <b className="meter-v"><Roll value={value} /></b>}
      <span>{label}</span>
      {note && <span className="faint num">{note}</span>}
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
  const madeThisWeek = new Set(llm.filter((c) => c.post_id && now - +new Date(c.created_at) < 7 * 86400_000).map((c) => c.post_id)).size;

  const pi = usage.planInfo;
  const planTone = usage.plan?.status === 'error' ? 'error' : usage.plan?.status === 'warn' ? 'warn' : 'ok';
  const resets = pi?.resets_at ? new Date(pi.resets_at) : null;
  const paid = costs.some((c) => Number(c.usd) > 0);
  const s = summary(costs, posts, tz);
  const minPct = (usage.minutesMonth / ACTIONS_FREE_MIN) * 100, stPct = (usage.storageBytes / STORAGE_FREE_BYTES) * 100;

  return (
    <div className="stack">
      <div className="panel meters">
        <Meter label="Claude plan" tone={planTone} pct={pi?.pct ?? null} value={planTone === 'error' || /reached/.test(usage.plan?.message ?? '') ? 'Limit hit' : planTone === 'warn' ? 'Near limit' : usage.plan ? 'OK' : '–'}
          note={resets && !isNaN(+resets) ? `resets ${resets.toLocaleString('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : undefined} />
        {cap ? <>
          <Meter label="Today" pct={null} value={fmtPct(pct(wToday))} note={`${fmtPct(pct(w7d))} in 7 days`} />
          <Meter label="Per video" pct={null} value={fmtPct(pct(avgDirect + overheadShare))} note={`${madeThisWeek} this week`} />
        </> : <Meter label="Tokens, 5 hours" pct={null} value={tok(t5h)} note={`${tok(t7d)} in 7 days`} />}
        <Meter label="GitHub minutes" pct={minPct} value="" note={`${Math.round(usage.minutesMonth).toLocaleString()} / ${ACTIONS_FREE_MIN.toLocaleString()}`} />
        <Meter label="Storage" pct={stPct} value="" note={`${(usage.storageBytes / 1024 ** 2).toFixed(0)} MB / 1 GB`} />
      </div>
      <Fold title={cap ? 'Correct the plan %' : 'Show usage as % of your plan'} icon="usage" open={!cap} id="calibrate-panel">
        <p className="muted">The plan % is estimated from one reading{cap ? ` (${fmtPct(cal!.pct)} on ${new Date(cal!.at).toLocaleDateString('en-US', { timeZone: tz, month: 'short', day: 'numeric' })})` : ''}. <a href="https://claude.ai/settings/usage" target="_blank" rel="noreferrer">Open claude.ai usage</a> and type the weekly number.</p>
        <PlanCalibrationForm />
      </Fold>

      <section className="panel" aria-labelledby="tk-h">
        <div className="panel-head"><h2 id="tk-h">{cap ? 'Weekly limit used per day' : 'Tokens per day'}</h2><span className="faint num">{cap ? fmtPct(pct(w30)) : tok(t30)} in 30 days</span></div>
        {llm.length ? <CostChart days={days} kinds={keys} unit={cap ? 'pct' : 'tokens'} labels={labels} colors={colors} secondary={cap ? dayTokens : undefined} /> : <p className="muted">No AI usage recorded yet.</p>}
      </section>

      <div className="grid-2">
        <section className="panel" aria-labelledby="ag-h">
          <div className="panel-head"><h2 id="ag-h">By agent</h2></div>
          {ranked.length ? <ul className="kindbars">
            {ranked.map(([k, v]) => (
              <li key={k}>
                <span className="row" style={{ gap: 8 }}><i className="pdot" style={{ background: colorOf(k) }} />{agentName(k)}</span>
                <span className="kb"><i style={{ width: `${w30 ? (v / w30) * 100 : 0}%`, background: colorOf(k) }} /></span>
                <span className="num r">{cap ? fmtPct(pct(v)) : tok(tokByAgent.get(k) ?? 0)}</span>
              </li>
            ))}
          </ul> : <p className="muted">Nothing yet.</p>}
        </section>

        {channels ? (
          <section className="panel" aria-labelledby="cc-h">
            <div className="panel-head"><h2 id="cc-h">By channel</h2></div>
            <ul className="kindbars">{channels.map((c) => {
              const mine = llm.filter((x) => x.channel_id === c.id);
              const w = mine.reduce((a, x) => a + weightOf(x), 0), t = mine.reduce((a, x) => a + Number(x.units), 0);
              const vids = new Set(mine.filter((x) => x.post_id).map((x) => x.post_id)).size;
              const colour = brandOf(c).primary;
              return <li key={c.id} title={`${tok(t)} tokens, ${vids} videos${vids ? `, ${cap ? fmtPct(pct(w / vids)) : tok(t / vids)} each` : ''}`}><Link href={`/channels/${c.id}/costs`}>{c.name}</Link><span className="kb"><i style={{ width: `${w30 ? (w / w30) * 100 : 0}%`, background: colour }} /></span><span className="num r">{cap ? fmtPct(pct(w)) : tok(t)}</span></li>;
            })}</ul>
          </section>
        ) : (
          <section className="panel" aria-labelledby="pv-h">
            <div className="panel-head"><h2 id="pv-h">Per video</h2></div>
            {videos.length ? <ul className="plainrows">{videos.map((p) => (
              <li key={p.id}><span>{p.title ?? p.prompt ?? 'Untitled'}</span><b className="num" title={`${tok(perVideoTok.get(p.id) ?? 0)} tokens, ${templateName(p.spec?.template)}`}>{cap ? fmtPct(pct(byVideo.get(p.id) ?? 0)) : tok(perVideoTok.get(p.id) ?? 0)}</b></li>
            ))}<li className="faint"><span>Shared work (scout, strategist, Format Lab)</span><b className="num">{cap ? fmtPct(pct(overhead)) : tok(llm.filter((c) => !c.post_id).reduce((a, c) => a + Number(c.units), 0))}</b></li></ul> : <p className="muted">No videos made yet.</p>}
          </section>
        )}
      </div>

      {paid && (
        <section className="panel" aria-labelledby="paid-h">
          <div className="panel-head"><h2 id="paid-h">Paid usage</h2></div>
          <div className="facts">
            <div><span>30 days</span><b>{usd(s.total, 2)}</b></div>
            <div><span>Per video</span><b>{usd(s.perVideo)}</b></div>
            <div><span>This month, projected</span><b>{usd(s.monthly, 2)}</b></div>
          </div>
          <ul className="kindbars" style={{ marginTop: 16 }}>
            {KINDS.filter((k) => s.byKind[k] > 0).map((k) => (
              <li key={k}><span className="row" style={{ gap: 8 }}><i className="pdot" style={{ background: KIND_COLOR[k] }} />{KIND_LABEL[k]}</span><span className="kb"><i style={{ width: `${s.total ? (s.byKind[k] / s.total) * 100 : 0}%`, background: KIND_COLOR[k] }} /></span><span className="num r">{usd(s.byKind[k], 2)}</span></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
