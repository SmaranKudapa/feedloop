'use client';

import { useRouter } from 'next/navigation';
import { Icon } from './icons';
import { useCallback, useActionState, useEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import { accountAction, addRef, createUserPost, deleteChannel, editComic, editVideo, formatAction, lessonAction, postAction, refAction, runAgentNow, runWorkerNow, retireChannel, setChannelFlag, useIteration, setStrictness, setOverseer, overseerAction, setSingleFormat, setReviewer } from '@/app/actions';
import type { OverseerKey } from '@/lib/types';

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

/** Reviewer on/off for a channel (style.reviewer.enabled). */
export function ReviewerSwitch({ channelId, value }: { channelId: string; value: boolean }) {
  const [optimistic, setOptimistic] = useState(value);
  const [pending, start] = useTransition();
  useEffect(() => setOptimistic(value), [value]);
  return (
    <button type="button" role="switch" aria-checked={optimistic} className="switch" disabled={pending}
      onClick={() => { const next = !optimistic; setOptimistic(next); start(() => setReviewer(channelId, next)); }}>
      <span className="track" aria-hidden="true" />
      Reviewer
    </button>
  );
}

export function PauseButton({ channelId, paused }: { channelId: string; paused: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button className={`btn ${paused ? 'primary' : ''}`} disabled={pending} onClick={() => start(() => setChannelFlag(channelId, { status: paused ? 'active' : 'paused' }))}>
      <Icon name={paused ? 'play' : 'pause'} size={16} fill={paused} />{paused ? 'Resume' : 'Pause'}
    </button>
  );
}

export function ComposeNext({ channelId }: { channelId: string }) {
  const [state, action, pending] = useActionState(createUserPost.bind(null, channelId), { error: null as string | null, ok: false });
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) form.current?.reset(); }, [state]);
  return (
    <form action={action} ref={form}>
      <h2><label htmlFor="prompt">Make a video</label></h2>
      <textarea id="prompt" name="prompt" rows={2} placeholder="6 most-searched snacks in a battle royale" required minLength={8} />
      <div className="row" style={{ marginTop: 12, justifyContent: 'space-between' }}>
        <div className="seg" role="radiogroup" aria-label="When to post">
          <label><input type="radio" name="when" value="slot" defaultChecked /><span>Next slot</span></label>
          <label><input type="radio" name="when" value="now" /><span>When ready</span></label>
        </div>
        <button className="btn primary" disabled={pending}>{pending ? 'Queuing…' : 'Queue video'}</button>
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.ok && <p className="form-ok" role="status">Queued. It’s next in line.</p>}
    </form>
  );
}

export function AgentButton({ channelId, type, children }: { channelId: string; type: 'scout_now' | 'analyze_now' | 'vault_sync' | 'strategize_now' | 'invent_format'; children: React.ReactNode }) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  return (
    <button className="btn sm" disabled={pending || sent} onClick={() => start(async () => { await runAgentNow(channelId, type); setSent(true); setTimeout(() => setSent(false), 8000); })}>
      {sent ? <><Icon name="check" size={16} />Sent</> : children}
    </button>
  );
}

/** What should be different about this video, in his own words. */
function EditVideo({ postId, onDone }: { postId: string; onDone: () => void }) {
  const [state, action, pending] = useActionState(editVideo.bind(null, postId), { error: null as string | null, ok: false });
  useEffect(() => { if (state.ok) onDone(); }, [state, onDone]);
  return (
    <form action={action} className="qedit">
      <textarea name="ask" aria-label="What should change" rows={2} placeholder="Hold the dance longer, and make the sea darker" required minLength={4} autoFocus />
      <button className="btn primary" disabled={pending}>{pending ? 'Sending…' : 'Change it'}</button>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
    </form>
  );
}

export function PostButtons({ postId, status, hasVideo, editable = false }: { postId: string; status: string; hasVideo: boolean; editable?: boolean }) {
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const close = useCallback(() => setEditing(false), []);
  const canEdit = editable && hasVideo && ['scheduled', 'awaiting_approval', 'failed', 'rejected'].includes(status);
  const act = (a: Parameters<typeof postAction>[1]) => start(() => postAction(postId, a));
  return (<>
    <div className="actions">
      {canEdit && <button className="btn sm" aria-expanded={editing} onClick={() => setEditing(!editing)}>Edit</button>}
      {(status === 'scheduled' || status === 'awaiting_approval') && <button className="btn sm" disabled={pending} onClick={() => act('publish_now')}>Post now</button>}
      {status === 'failed' && <button className="btn sm" disabled={pending} onClick={() => act('retry')}>{hasVideo ? 'Retry posting' : 'Retry'}</button>}
      {status === 'scheduled' && <button className="btn ghost sm" disabled={pending} onClick={() => act('reject')}>Don’t post</button>}
      {(status === 'queued' || status === 'rejected' || status === 'failed') && <button className="btn ghost sm" disabled={pending} onClick={() => act('delete')}>Remove</button>}
    </div>
    {canEdit && editing && <EditVideo postId={postId} onDone={close} />}
  </>);
}

/** Edit a finished comic TV video: tap what the reviewer noticed or say it in your own words; title and caption are saved at once. */
export function EditComic({ postId, title, caption, noticed, example = 'Put the phone in Gary’s hand', promise = 'Only the shots that change are drawn again.' }: { postId: string; title: string; caption: string; noticed: string[]; example?: string; promise?: string }) {
  const [state, action, pending] = useActionState(editComic.bind(null, postId), { error: null as string | null, ok: false as false | 'text' | 'video' });
  const [note, setNote] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const redraw = !!note.trim() || picked.length > 0;
  useEffect(() => { if (state.ok === 'video') { setNote(''); setPicked([]); } }, [state]);
  return (
    <details className="iters">
      <summary>Edit<Icon name="chevron" size={16} /></summary>
      <form action={action} className="editvid">
        <label className="sr-only" htmlFor={`n-${postId}`}>What should change?</label>
        <textarea id={`n-${postId}`} name="note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={`What should change? ${example}`} />
        {noticed.length > 0 && <fieldset><legend>Or fix what the reviewer saw</legend>
          {noticed.map((x) => <label key={x}><input type="checkbox" name="fix" value={x} checked={picked.includes(x)} onChange={(e) => setPicked((v) => (e.target.checked ? [...v, x] : v.filter((y) => y !== x)))} /><span>{x}</span></label>)}
        </fieldset>}
        <label>Title<input name="title" defaultValue={title} maxLength={90} required /></label>
        <label>Caption<textarea name="caption" rows={2} defaultValue={caption} maxLength={1000} /></label>
        <div className="row"><button className="btn primary sm" disabled={pending}>{pending ? 'Saving…' : redraw ? 'Change the video' : 'Save text'}</button>
          {state.error ? <p className="form-error" role="alert">{state.error}</p> : state.ok && !pending ? <p className="form-ok" role="status">{state.ok === 'video' ? `On it. ${promise}` : 'Saved.'}</p> : null}</div>
      </form>
    </details>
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
        <input id="url" name="url" type="url" placeholder="YouTube, TikTok or Reels link" />
      </div>
      <div className="field">
        <label htmlFor="notes">What to take from it</label>
        <textarea id="notes" name="notes" rows={2} placeholder="The bass hit when a ring breaks" />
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
    <div className="row tight">
      <button className={`iconbtn ${pinned ? 'on' : ''}`} disabled={pending} aria-pressed={pinned} aria-label={pinned ? 'Unpin' : 'Pin'} title={pinned ? 'Unpin' : 'Pin'} onClick={() => start(() => refAction(refId, pinned ? 'unpin' : 'pin'))}><Icon name="pin" size={18} fill={pinned} /></button>
      <button className="iconbtn" disabled={pending} onClick={() => start(() => refAction(refId, 'remove'))} aria-label="Remove reference" title="Remove"><Icon name="close" size={18} /></button>
    </div>
  );
}

export function AccountControls({ accountId, enabled, platform, privacy }: { accountId: string; enabled: boolean; platform: string; privacy: string | null }) {
  const [pending, start] = useTransition();
  const options = platform === 'tiktok' ? [['SELF_ONLY', 'Private'], ['PUBLIC_TO_EVERYONE', 'Public']]
    : platform === 'youtube' ? [['public', 'Public'], ['unlisted', 'Unlisted'], ['private', 'Private']] : null;
  return (
    <div className="row">
      {options && (
        <select aria-label={`${platform} visibility`} style={{ width: 'auto' }} defaultValue={privacy ?? options[0][0]} disabled={pending}
          onChange={(e) => start(() => accountAction(accountId, 'privacy', e.target.value))}>
          {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      )}
      <button className="btn sm" disabled={pending} onClick={() => start(() => accountAction(accountId, enabled ? 'disable' : 'enable'))}>{enabled ? 'Turn off' : 'Turn on'}</button>
      <button className="btn ghost sm danger" disabled={pending} onClick={() => start(() => accountAction(accountId, 'disconnect'))}>Disconnect</button>
    </div>
  );
}

export function RetireButton({ channelId, retired }: { channelId: string; retired: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button className={`btn ${retired ? 'primary' : ''}`} disabled={pending} onClick={() => start(() => retireChannel(channelId, !retired))}>
      <Icon name={retired ? 'sync' : 'archive'} size={16} />{retired ? 'Bring back' : 'Retire'}
    </button>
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
export function FormatButtons({ channelId, formatId, status, locked, label }: { channelId: string; formatId: string; status: string; locked: boolean; label: string }) {
  const [pending, start] = useTransition();
  const sure = useRef<HTMLDialogElement>(null);
  const act = (a: 'retire' | 'restore' | 'lock' | 'unlock' | 'gone') => start(() => formatAction(channelId, formatId, a));
  return status === 'retired'
    ? <>
        <button className="btn ghost sm" disabled={pending} onClick={() => act('restore')}>Try again</button>
        <button className="btn ghost sm" disabled={pending} onClick={() => sure.current?.showModal()}>Retire for good</button>
        <dialog ref={sure}>
          <form method="dialog" className="stack" style={{ gap: 14 }}>
            <h3>Retire {label} for good?</h3>
            <p className="muted">It never makes another video here, and no agent can bring it back. This can’t be undone from the dashboard.</p>
            <div className="row"><button className="btn danger" onClick={() => act('gone')}>Retire for good</button><button className="btn ghost">Cancel</button></div>
          </form>
        </dialog>
      </>
    : <>
        <button className={`btn sm ${locked ? 'primary' : 'ghost'}`} disabled={pending} aria-pressed={locked} onClick={() => act(locked ? 'unlock' : 'lock')}
          title={locked ? 'Locked in: results can promote it but never fade or retire it. Click to let results decide again.' : 'Keep this format no matter how its first videos do. Results can still promote it.'}>
          <Icon name="lock" size={15} />{locked ? 'Locked in' : 'Lock in'}
        </button>
        <button className="btn ghost sm" disabled={pending} onClick={() => act('retire')}>Retire</button>
      </>;
}

/** An overseer's two switches. */
export function OverseerSwitch({ who, flag, value, label }: { who: OverseerKey; flag: 'on' | 'act'; value: boolean; label: React.ReactNode }) {
  const [on, setOn] = useOptimistic(value);
  const [pending, start] = useTransition();
  return (
    <button type="button" role="switch" aria-checked={on} className="switch" disabled={pending} onClick={() => start(async () => { setOn(!on); await setOverseer(who, { [flag]: !on }); })}>
      <span className="track" aria-hidden="true" />{label}
    </button>
  );
}

/** A button on an overseer's case. Work the agents do says it started, because the change shows a few minutes later. */
export function CaseButton({ caseId, action, index, primary, children }: { caseId: string; action: 'act' | 'undo' | 'mine' | 'theirs' | 'done'; index?: number; primary?: boolean; children: React.ReactNode }) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  const slow = action === 'act' || action === 'undo';
  return <button className={`btn sm ${primary ? 'primary' : 'ghost'}`} disabled={pending || sent} onClick={() => start(async () => { await overseerAction(caseId, action, index); if (slow) setSent(true); })}>{sent ? 'Started' : children}</button>;
}

/** Starts the worker immediately instead of waiting for the hourly run. */
export function RunNowButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="row" style={{ gap: 8 }}>
      <button className="btn sm primary" disabled={pending} onClick={() => start(async () => { const r = await runWorkerNow(); setMsg(r.started ? 'Started' : 'Needs GITHUB_TOKEN; runs hourly without it'); setTimeout(() => setMsg(null), 10000); })}><Icon name="bolt" size={16} fill />Run now</button>
      {msg && <span className="muted" style={{ fontSize: 12.5 }}>{msg}</span>}
    </span>
  );
}

export function LessonRemove({ channelId, lessonId }: { channelId: string; lessonId: string }) {
  const [pending, start] = useTransition();
  return <button className="iconbtn" disabled={pending} onClick={() => start(() => lessonAction(channelId, lessonId, 'remove'))} aria-label="Remove this rule" title="Remove"><Icon name="close" size={18} /></button>;
}

export function LessonAllow({ channelId, lessonId }: { channelId: string; lessonId: string }) {
  const [pending, start] = useTransition();
  return <button className="iconbtn" disabled={pending} onClick={() => start(() => lessonAction(channelId, lessonId, 'allow'))} aria-label="Not a problem: the reviewer stops flagging this" title="Not a problem: the reviewer stops flagging this"><Icon name="check" size={18} /></button>;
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
    </div>
  );
}

export function LessonAdd({ channelId }: { channelId: string }) {
  const [pending, start] = useTransition();
  const [v, setV] = useState('');
  return (
    <form className="row" style={{ marginTop: 12, flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); if (!v.trim()) return; start(async () => { await lessonAction(channelId, null, 'add', v); setV(''); }); }}>
      <input type="text" value={v} onChange={(e) => setV(e.target.value)} placeholder="Add a rule" aria-label="New rule" />
      <button className="btn sm" disabled={pending || !v.trim()}>Add</button>
    </form>
  );
}
