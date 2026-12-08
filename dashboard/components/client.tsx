'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { accountAction, addRef, createUserPost, deleteChannel, formatAction, lessonAction, postAction, refAction, runAgentNow, runWorkerNow, setChannelFlag, useIteration, setStrictness, setSingleFormat, setFormatFamily } from '@/app/actions';

/** Re-fetches server data on an interval so agent progress shows up live. Pauses when the tab is hidden. */
export function LiveRefresh({ every = 5000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') router.refresh(); }, every);
    return () => clearInterval(t);
  }, [router, every]);
  return null;
}

export function FlagSwitch({ channelId, flag, value, label }: { channelId: string; flag: 'autopilot' | 'require_approval'; value: boolean; label: string }) {
  const [optimistic, setOptimistic] = useState(value);
  const [pending, start] = useTransition();
  useEffect(() => setOptimistic(value), [value]);
  return (
    <button
      type="button" role="switch" aria-checked={optimistic} className="switch" disabled={pending}
      onClick={() => { const next = !optimistic; setOptimistic(next); start(() => setChannelFlag(channelId, { [flag]: next })); }}
    >
      <span className="track" aria-hidden="true" />
      {label}
    </button>
  );
}

export function PauseButton({ channelId, paused }: { channelId: string; paused: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button className={`btn ${paused ? 'primary' : ''}`} disabled={pending} onClick={() => start(() => setChannelFlag(channelId, { status: paused ? 'active' : 'paused' }))}>
      {paused ? 'Resume agents' : 'Pause agents'}
    </button>
  );
}

export function ComposeNext({ channelId }: { channelId: string }) {
  const [state, action, pending] = useActionState(createUserPost.bind(null, channelId), { error: null as string | null, ok: false });
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) form.current?.reset(); }, [state]);
  return (
    <form action={action} ref={form}>
      <label htmlFor="prompt">Make the next video yourself</label>
      <textarea id="prompt" name="prompt" placeholder="e.g. Battle royale of the 6 most-searched snacks this week. Arena shrinks at 10s. End card: which snack did you pick?" required minLength={8} />
      <p className="hint">Your brief jumps ahead of the agent’s own ideas. It still picks the template, colors and timing unless you specify them.</p>
      <div className="row" style={{ marginTop: 12, justifyContent: 'space-between' }}>
        <div className="seg" role="radiogroup" aria-label="When to post">
          <label><input type="radio" name="when" value="slot" defaultChecked /><span>Next posting slot</span></label>
          <label><input type="radio" name="when" value="now" /><span>Post when it’s ready</span></label>
        </div>
        <button className="btn primary" disabled={pending}>{pending ? 'Queuing…' : 'Queue my video'}</button>
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.ok && <p className="form-ok" role="status">Queued. It’s next in line for the ideator.</p>}
    </form>
  );
}

export function AgentButton({ channelId, type, children }: { channelId: string; type: 'scout_now' | 'analyze_now' | 'vault_sync' | 'strategize_now' | 'invent_format'; children: React.ReactNode }) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  return (
    <button className="btn sm" disabled={pending || sent} onClick={() => start(async () => { await runAgentNow(channelId, type); setSent(true); setTimeout(() => setSent(false), 8000); })}>
      {sent ? 'Sent to worker' : children}
    </button>
  );
}

export function PostButtons({ postId, status, hasVideo }: { postId: string; status: string; hasVideo: boolean }) {
  const [pending, start] = useTransition();
  const act = (a: Parameters<typeof postAction>[1]) => start(() => postAction(postId, a));
  return (
    <div className="actions">
      {(status === 'scheduled' || status === 'awaiting_approval') && <button className="btn sm" disabled={pending} onClick={() => act('publish_now')}>Post now</button>}
      {status === 'failed' && <button className="btn sm" disabled={pending} onClick={() => act('retry')}>{hasVideo ? 'Retry posting' : 'Retry'}</button>}
      {status === 'scheduled' && <button className="btn ghost sm" disabled={pending} onClick={() => act('reject')}>Don’t post</button>}
      {(status === 'queued' || status === 'rejected' || status === 'failed') && <button className="btn ghost sm" disabled={pending} onClick={() => act('delete')}>Remove</button>}
    </div>
  );
}

export function AddRef({ channelId }: { channelId: string }) {
  const [state, action, pending] = useActionState(addRef.bind(null, channelId), { error: null as string | null, ok: false });
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) form.current?.reset(); }, [state]);
  return (
    <form action={action} ref={form}>
      <div className="field">
        <label htmlFor="url">Link</label>
        <input id="url" name="url" type="url" placeholder="https://youtube.com/shorts/… or a TikTok / Reels link" />
      </div>
      <div className="field">
        <label htmlFor="notes">What should the agent take from it?</label>
        <textarea id="notes" name="notes" placeholder="e.g. the bass hit when a ring breaks, or: do more country-vs-country battles" />
        <p className="hint">Saved as a pinned note in your Obsidian vault and shown to the ideator ahead of anything the scout finds.</p>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn primary" disabled={pending}>{pending ? 'Adding…' : 'Add reference'}</button>
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
    </form>
  );
}

export function RefButtons({ refId, pinned }: { refId: string; pinned: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="row" style={{ justifyContent: 'flex-end' }}>
      <button className="btn ghost sm" disabled={pending} onClick={() => start(() => refAction(refId, pinned ? 'unpin' : 'pin'))}>{pinned ? 'Unpin' : 'Pin'}</button>
      <button className="btn ghost sm" disabled={pending} onClick={() => start(() => refAction(refId, 'remove'))} aria-label="Remove reference">Remove</button>
    </div>
  );
}

export function AccountControls({ accountId, enabled, platform, privacy }: { accountId: string; enabled: boolean; platform: string; privacy: string | null }) {
  const [pending, start] = useTransition();
  const options = platform === 'tiktok' ? [['SELF_ONLY', 'Private (until app audit)'], ['PUBLIC_TO_EVERYONE', 'Public']]
    : platform === 'youtube' ? [['public', 'Public'], ['unlisted', 'Unlisted'], ['private', 'Private']] : null;
  return (
    <div className="row">
      {options && (
        <select aria-label={`${platform} visibility`} style={{ width: 'auto' }} defaultValue={privacy ?? options[0][0]} disabled={pending}
          onChange={(e) => start(() => accountAction(accountId, 'privacy', e.target.value))}>
          {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      )}
      <button className="btn sm" disabled={pending} onClick={() => start(() => accountAction(accountId, enabled ? 'disable' : 'enable'))}>{enabled ? 'Stop posting here' : 'Resume posting'}</button>
      <button className="btn ghost sm danger" disabled={pending} onClick={() => start(() => accountAction(accountId, 'disconnect'))}>Disconnect</button>
    </div>
  );
}

export function DeleteChannel({ channelId, name }: { channelId: string; name: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button className="btn danger" onClick={() => ref.current?.showModal()}>Delete channel…</button>
      <dialog ref={ref} aria-labelledby="del-title">
        <form onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('confirm')); start(async () => { const r = await deleteChannel(channelId, v); if (r?.error) setError(r.error); }); }}>
          <h2 id="del-title">Delete “{name}”?</h2>
          <p className="muted" style={{ margin: '8px 0 16px' }}>This removes its posts, references, stats and platform connections from Feedloop. Videos already posted stay up on the platforms.</p>
          <label htmlFor="confirm">Type the channel name to confirm</label>
          <input id="confirm" name="confirm" type="text" autoComplete="off" />
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="row" style={{ marginTop: 16, justifyContent: 'flex-end' }}>
            <button type="button" className="btn ghost" onClick={() => ref.current?.close()}>Keep it</button>
            <button className="btn danger" disabled={pending}>Delete channel</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** Owner override on a format; by default the strategist decides from results. */
export function FormatButtons({ channelId, formatId, status, locked }: { channelId: string; formatId: string; status: string; locked: boolean }) {
  const [pending, start] = useTransition();
  const act = (a: 'retire' | 'restore' | 'lock' | 'unlock') => start(() => formatAction(channelId, formatId, a));
  return status === 'retired'
    ? <button className="btn ghost sm" disabled={pending} onClick={() => act('restore')}>Try again</button>
    : <>
        <button className={`btn sm ${locked ? 'primary' : 'ghost'}`} disabled={pending} aria-pressed={locked} onClick={() => act(locked ? 'unlock' : 'lock')}
          title={locked ? 'Locked in: results can promote it but never fade or retire it. Click to let results decide again.' : 'Keep this format no matter how its first videos do. Results can still promote it.'}>
          {locked ? 'Locked in' : 'Lock in'}
        </button>
        <button className="btn ghost sm" disabled={pending} onClick={() => act('retire')}>Retire</button>
      </>;
}

/** Starts the worker immediately instead of waiting for the hourly run. */
export function RunNowButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="row" style={{ gap: 8 }}>
      <button className="btn sm primary" disabled={pending} onClick={() => start(async () => { const r = await runWorkerNow(); setMsg(r.started ? 'Started. Watch the log below.' : 'Needs GITHUB_TOKEN on the dashboard; otherwise it runs hourly.'); setTimeout(() => setMsg(null), 10000); })}>Run agents now</button>
      {msg && <span className="muted" style={{ fontSize: 12.5 }}>{msg}</span>}
    </span>
  );
}

export function LessonRemove({ channelId, lessonId }: { channelId: string; lessonId: string }) {
  const [pending, start] = useTransition();
  return <button className="btn ghost sm" disabled={pending} onClick={() => start(() => lessonAction(channelId, lessonId, 'remove'))} aria-label="Remove this lesson">Remove</button>;
}

export function LessonAllow({ channelId, lessonId }: { channelId: string; lessonId: string }) {
  const [pending, start] = useTransition();
  return <button className="btn ghost sm" disabled={pending} onClick={() => start(() => lessonAction(channelId, lessonId, 'allow'))} title="The reviewer stops flagging this">Not a problem</button>;
}

export function UseIteration({ postId, iterationId }: { postId: string; iterationId: string }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  return <button className="btn sm" disabled={pending || done} onClick={() => start(async () => { await useIteration(postId, iterationId); setDone(true); })} title="Post this version anyway. The reviewer learns these issues are fine.">{done ? 'Scheduled' : pending ? 'Saving…' : 'Use this one'}</button>;
}

export function Strictness({ channelId, value }: { channelId: string; value: 'relaxed' | 'normal' | 'strict' }) {
  const [pending, start] = useTransition();
  const [v, setV] = useState(value);
  const opts = [['relaxed', 'Relaxed'], ['normal', 'Normal'], ['strict', 'Strict']] as const;
  return (
    <div className="seg" role="radiogroup" aria-label="Reviewer strictness">
      {opts.map(([k, label]) => (
        <button key={k} type="button" role="radio" aria-checked={v === k} className={v === k ? 'on' : ''} disabled={pending} onClick={() => { setV(k); start(() => setStrictness(channelId, k)); }}>{label}</button>
      ))}
    </div>
  );
}

/** Settings: Mix (several formats, Format Lab on) or Solo (one fixed format, idea themes tested instead). */
export function FormatMode({ channelId, value, formats }: { channelId: string; value: string | null; formats: { id: string; label: string }[] }) {
  const [pending, start] = useTransition();
  const [solo, setSolo] = useState(!!value);
  const [fmt, setFmt] = useState(value ?? formats[0]?.id ?? '');
  const save = (next: string | null) => start(() => setSingleFormat(channelId, next));
  return (
    <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
      <div className="seg" role="radiogroup" aria-label="Format mode">
        <button type="button" role="radio" aria-checked={!solo} className={!solo ? 'on' : ''} disabled={pending} onClick={() => { setSolo(false); save(null); }}>Mix</button>
        <button type="button" role="radio" aria-checked={solo} className={solo ? 'on' : ''} disabled={pending || !fmt} onClick={() => { setSolo(true); save(fmt); }}>Solo</button>
      </div>
      {solo && (
        <select value={fmt} disabled={pending} aria-label="The one format" onChange={(e) => { setFmt(e.target.value); save(e.target.value); }}>
          {formats.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
      )}
      <span className="faint" style={{ fontSize: 12.5 }}>{pending ? 'Saving…' : solo ? 'Every video uses this format; idea themes are tested instead.' : 'Several formats; the Format Lab invents new ones.'}</span>
    </div>
  );
}

export function FormatFamily({ channelId, value, families }: { channelId: string; value: string; families: readonly { id: string; label: string; hint: string }[] }) {
  const [pending, start] = useTransition();
  const [fam, setFam] = useState(value);
  return (
    <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
      <div className="seg" role="radiogroup" aria-label="Format family">
        {families.map((f) => (
          <button key={f.id} type="button" role="radio" aria-checked={fam === f.id} className={fam === f.id ? 'on' : ''} disabled={pending}
            onClick={() => { if (fam === f.id) return; setFam(f.id); start(() => setFormatFamily(channelId, f.id)); }}>{f.label}</button>
        ))}
      </div>
      <span className="faint" style={{ fontSize: 12.5 }}>{pending ? 'Saving…' : families.find((f) => f.id === fam)?.hint}</span>
    </div>
  );
}

export function LessonAdd({ channelId }: { channelId: string }) {
  const [pending, start] = useTransition();
  const [v, setV] = useState('');
  return (
    <form className="row" style={{ marginTop: 12, flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); if (!v.trim()) return; start(async () => { await lessonAction(channelId, null, 'add', v); setV(''); }); }}>
      <input type="text" value={v} onChange={(e) => setV(e.target.value)} placeholder="Add your own rule, e.g. Never use more than 12 countries" aria-label="New rule" />
      <button className="btn sm" disabled={pending || !v.trim()}>Add rule</button>
    </form>
  );
}
