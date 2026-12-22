import Link from 'next/link';
import { getOverseers, listChannels } from '@/lib/data';
import { ago, clock } from '@/lib/format';
import { getTimezone } from '@/lib/settings';
import type { OverseerCase, OverseerKey } from '@/lib/types';
import { CaseButton, LiveRefresh, OverseerSwitch } from '@/components/client';
import { Icon, type IconName } from '@/components/icons';
import { Empty, Fold, Info } from '@/components/ui';

const WHO: Record<OverseerKey, { name: string; job: string; icon: IconName; about: string; act: string }> = {
  channel: { name: 'Channel overseer', job: 'Views and subscribers', icon: 'growth', act: 'Step in if it lasts',
    about: 'Watches every running channel. When views fall, videos aren’t shown or subscribers don’t come, you get a message with what could be wrong. If it lasts 3 more days it makes up to 3 small changes, then checks the new videos 5 days later. After 3 tries it hands over to you. It never posts more, changes your rules or touches locked formats.' },
  engine: { name: 'Engine overseer', job: 'Video drawing', icon: 'render', act: 'Write fixes',
    about: 'Takes over when a format can’t be drawn and self-repair gave up, when a format keeps breaking, or when videos keep crashing. It writes a fix and tests it on the videos that failed; the Merge overseer takes it from there.' },
  workflow: { name: 'Workflow overseer', job: 'Agents and plans', icon: 'sync', act: 'Fix what it can',
    about: 'Notices agents that keep failing or stop, stuck videos and empty queues. Once a week per channel it reads everything the agents are told and looks for instructions that contradict each other.' },
  merge: { name: 'Merge overseer', job: 'Fixes that go live', icon: 'shuffle', act: 'Merge by itself',
    about: 'Checks every fix the other overseers write before it goes live: does the code hold together, does the worker start, do all video formats still look right, and does a second look find any harm. Good fixes merge without you. Each one is watched for two days and taken out again if something breaks. Switch “Merge by itself” off to approve fixes yourself.' },
};
const STATUS: Record<OverseerCase['status'], [label: string, cls: string]> = { needs_you: ['Needs you', 'wait'], working: ['Working on it', 'live'], open: ['Watching', 'test'], yours: ['You have it', ''], resolved: ['Solved', ''] };
const ORDER: OverseerCase['status'][] = ['needs_you', 'working', 'open', 'yours'];

/** What happens next, in one line. */
function next(c: OverseerCase, acts: boolean, tz: string) {
  const day = (at: string) => new Date(at).toLocaleDateString('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' });
  if (c.fix?.state === 'requested' || c.fix?.state === 'running') return `Writing a fix: ${c.fix.title}.`;
  if (c.fix?.state === 'undoing') return 'Taking the fix out again: it broke something.';
  if (c.status === 'open') return !acts ? 'Only telling you: changes are switched off.' : c.act_at ? (Date.parse(c.act_at) > Date.now() ? `Steps in ${day(c.act_at)} if it’s still like this.` : 'Steps in on the next run.') : null;
  if (c.status === 'working' && c.check_at) return `Checks the result ${day(c.check_at)}.`;
  return null;
}

function Case({ c, channel, acts, tz }: { c: OverseerCase; channel?: string; acts: boolean; tz: string }) {
  const [label, cls] = STATUS[c.status], a = c.analysis, closed = c.status === 'resolved', then = next(c, acts, tz);
  return (
    <li className="case">
      <details open={c.status === 'needs_you'}>
        <summary>
          <span className="case-t"><b>{c.title}</b><span className="faint">{closed ? `${c.outcome ?? 'Solved'} ${ago(c.resolved_at ?? c.opened_at)} ago` : a?.headline ?? c.signal.text}</span></span>
          {!closed && <span className={`tag ${cls}`}>{label}</span>}
          <span className="chev"><Icon name="chevron" size={18} /></span>
        </summary>
        <div className="case-more">
          <p>{c.signal.text ?? a?.happening}</p>
          {!!a?.causes.length && <section><h3>What could be wrong</h3><ul>{a.causes.map((x) => <li key={x.cause}>{x.cause} <span className="faint">({x.confidence}) {x.evidence}</span></li>)}</ul></section>}
          {!closed && c.status === 'open' && !!a?.plan.length && <section><h3>Plan if it lasts</h3><ul>{a.plan.map((x) => <li key={x}>{x}</li>)}</ul></section>}
          {c.actions.length > 0 && <section><h3>What it changed</h3><ul className="did">{c.actions.map((x, i) => (
            <li key={i} className={x.undone ? 'undone' : ''}><span>{x.text} <span className="faint">{ago(x.at)} ago</span></span>{x.undone ? <span className="faint">Undone</span> : x.undo && c.channel_id ? <CaseButton caseId={c.id} action="undo" index={i}>Undo</CaseButton> : null}</li>
          ))}</ul></section>}
          {!closed && !!a?.owner_todo.length && <section><h3>What you can do</h3><ul>{a.owner_todo.map((x) => <li key={x}>{x}</li>)}</ul></section>}
          {!closed && (c.outcome || then) && <p className="muted">{[c.outcome, then].filter(Boolean).join(' ')}</p>}
          <div className="row">
            {c.fix?.url && <a className={`btn sm ${c.fix.state === 'proposed' && c.status === 'needs_you' ? 'primary' : ''}`} href={c.fix.url} target="_blank" rel="noreferrer"><Icon name="external" size={15} />{c.fix.state === 'proposed' && c.status === 'needs_you' ? 'Look at the fix' : 'The fix'}</a>}
            {c.overseer === 'channel' && ['open', 'needs_you'].includes(c.status) && <CaseButton caseId={c.id} action="act" primary>Step in now</CaseButton>}
            {c.status === 'yours' && c.overseer === 'channel' && <CaseButton caseId={c.id} action="theirs">Give it back</CaseButton>}
            {!closed && c.status !== 'yours' && <CaseButton caseId={c.id} action="mine">I’ll handle it</CaseButton>}
            {!closed && c.key.startsWith('plan:') && <CaseButton caseId={c.id} action="done">Done</CaseButton>}
            {c.channel_id && channel && <Link className="btn ghost sm" href={`/channels/${c.channel_id}`}>{channel}</Link>}
          </div>
        </div>
      </details>
    </li>
  );
}

/** What the Merge overseer has in hand: fixes being checked, watched after merging, or taken out again. */
function Merges({ cases }: { cases: OverseerCase[] }) {
  const say = (c: OverseerCase): [string, string, string] => {
    const f = c.fix!;
    if (f.state === 'proposed') return c.status === 'needs_you' ? ['Needs you', 'wait', 'Waiting for you to merge it'] : ['Checking', 'live', 'Merges by itself if it passes'];
    if (f.state === 'undoing') return ['Taking out', 'wait', 'It broke something'];
    return ['Watching', 'test', `Merged ${f.self ? 'by itself' : 'by you'}${f.merged_at ? ` ${ago(f.merged_at)} ago` : ''}, nothing broken so far`];
  };
  return (
    <ul className="cases">{cases.map((c) => {
      const [label, cls, text] = say(c), body = <><span className="case-t"><b>{c.fix!.title}</b><span className="faint">{text}</span></span><span className={`tag ${cls}`}>{label}</span></>;
      return <li key={c.id} className="case">{c.fix!.url ? <a className="case-a" href={c.fix!.url} target="_blank" rel="noreferrer">{body}<Icon name="external" size={16} /></a> : <div className="case-a">{body}</div>}</li>;
    })}</ul>
  );
}

export default async function Overseers() {
  const [{ ready, cases, state }, channels, tz] = await Promise.all([getOverseers(), listChannels(), getTimezone()]);
  const channel = (c: OverseerCase) => channels.find((x) => x.id === c.channel_id)?.name;
  const solved = cases.filter((c) => c.status === 'resolved');
  const merges = cases.filter((c) => c.fix && (['proposed', 'undoing'].includes(c.fix.state) || (c.fix.state === 'merged' && !c.fix.watched)));
  return (
    <div className="page stack">
      <LiveRefresh every={20000} />
      <h1>Overseers</h1>
      {!ready && <p className="banner">The overseers start once their database update is in.</p>}
      {(Object.keys(WHO) as OverseerKey[]).map((k) => {
        const w = WHO[k], on = state.switches?.[k]?.on !== false, acts = state.switches?.[k]?.act !== false;
        const mine = cases.filter((c) => c.overseer === k && c.status !== 'resolved').sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
        const seen = state.checked?.[k];
        return (
          <section key={k} className={`panel seer-panel ${on ? '' : 'off'}`} aria-labelledby={`seer-${k}`}>
            <div className="panel-head">
              <span className="seer-ic"><Icon name={w.icon} /></span>
              <h2 id={`seer-${k}`}>{w.name}</h2><Info id={`i-seer-${k}`} title={w.name}>{w.about}</Info>
              <OverseerSwitch who={k} flag="on" value={on} label={<span className="sr-only">{w.name} on</span>} />
            </div>
            {k === 'merge' && merges.length ? <Merges cases={merges} /> : mine.length ? <ul className="cases">{mine.map((c) => <Case key={c.id} c={c} channel={channel(c)} acts={acts} tz={tz} />)}</ul>
              : on ? <p className="seer-ok"><span className="okdot"><Icon name="check" size={14} /></span>{w.job}: all good</p> : <Empty icon="pause">Not watching.</Empty>}
            {on && <div className="seer-foot"><OverseerSwitch who={k} flag="act" value={acts} label={w.act} /><span className="faint num">{seen ? `Looked ${clock(seen, tz)}` : 'First look on the next run'}</span></div>}
          </section>
        );
      })}
      {solved.length > 0 && <Fold title="Solved" icon="check" meta={solved.length}><ul className="cases">{solved.map((c) => <Case key={c.id} c={c} channel={channel(c)} acts tz={tz} />)}</ul></Fold>}
    </div>
  );
}
