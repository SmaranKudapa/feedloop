'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { addFootage, footageAction } from '@/app/actions';
import { Icon } from '@/components/icons';
import { Empty, Fold } from '@/components/ui';
import { PAY_SITES, PERMISSIONS, PLATFORM_LABEL, PLATFORMS, type Footage, type Permission } from '@/lib/types';

const STATUS: Record<Footage['status'], string> = { new: 'Waiting to be searched', ready: 'Has moments left', used_up: 'Every good moment is used', error: 'Can’t be used', removed: '' };

function AddFootage({ channelId }: { channelId: string }) {
  const [state, action, pending] = useActionState(addFootage.bind(null, channelId), { error: null as string | null, ok: false });
  const [permission, setPermission] = useState<Permission>('campaign');
  const [paid, setPaid] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) { form.current?.reset(); setPermission('campaign'); setPaid(false); } }, [state]);
  const kind = PERMISSIONS.find((p) => p.id === permission)!;
  return (
    <form action={action} ref={form}>
      <div className="field">
        <label htmlFor="f-url">Video file link</label>
        <input id="f-url" name="url" type="url" required placeholder="Google Drive, Dropbox or a direct .mp4 link" />
      </div>
      <div className="field">
        <label htmlFor="f-title">What it is</label>
        <input id="f-title" name="title" required maxLength={120} placeholder="Rivals stream, December 20" />
      </div>
      <div className="field">
        <label htmlFor="f-perm">Why you may use it</label>
        <select id="f-perm" name="permission" value={permission} onChange={(e) => setPermission(e.target.value as Permission)}>
          {PERMISSIONS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </div>
      {permission !== 'own' && <>
        <div className="field">
          <label htmlFor="f-creator">Creator to credit</label>
          <input id="f-creator" name="creator" required maxLength={40} placeholder="@creator" />
        </div>
        <div className="field">
          <label htmlFor="f-proof">{kind.proof}</label>
          <input id="f-proof" name="proof_url" type="url" required placeholder="https://" />
        </div>
        <div className="field">
          <label htmlFor="f-rules">Their rules (optional)</label>
          <textarea id="f-rules" name="rules" rows={3} maxLength={2000} placeholder="Paste what the campaign asks for" />
        </div>
      </>}
      <div className="field">
        <label htmlFor="f-game">Game (optional)</label>
        <input id="f-game" name="game" maxLength={60} />
      </div>
      <div className="field">
        <label htmlFor="f-line">Add to every caption (optional)</label>
        <input id="f-line" name="caption_line" maxLength={200} placeholder="A tag the campaign wants, or a link to your game" />
      </div>
      <div className="field">
        <label htmlFor="f-end">Show at the end of every clip (optional)</label>
        <input id="f-end" name="end_line" maxLength={60} placeholder="Play Knife Rivals on Roblox" />
      </div>
      {permission === 'campaign' && <label className="row" style={{ marginTop: 12, flexWrap: 'nowrap' }}><input type="checkbox" name="paid" checked={paid} onChange={(e) => setPaid(e.target.checked)} style={{ width: 'auto', flex: 'none' }} /> <span>I get paid for these clips (labels them as an ad)</span></label>}
      {permission === 'campaign' && paid && <>
        <div className="field" style={{ marginTop: 16 }}>
          <label htmlFor="f-site">Where you submit clips</label>
          <select id="f-site" name="pay_site" defaultValue="content-rewards">{PAY_SITES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
        </div>
        <div className="field">
          <label htmlFor="f-camp">Campaign name</label>
          <input id="f-camp" name="pay_campaign" required maxLength={80} placeholder="The same name for all of its recordings" />
        </div>
        {PLATFORMS.map((p) => (
          <div className="field" key={p}>
            <label htmlFor={`f-rate-${p}`}>{PLATFORM_LABEL[p]}: $ per 1,000 views</label>
            <input id={`f-rate-${p}`} name={`rate_${p}`} inputMode="decimal" placeholder="Empty if it doesn’t pay there" />
          </div>
        ))}
        <div className="field">
          <label htmlFor="f-cap">Most one clip can earn, in $ (optional)</label>
          <input id="f-cap" name="pay_cap" inputMode="decimal" />
        </div>
      </>}
      <div className="row" style={{ marginTop: 12 }}><button className="btn primary" disabled={pending}>{pending ? 'Adding…' : 'Add footage'}</button></div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
    </form>
  );
}

function Row({ f }: { f: Footage }) {
  const [pending, start] = useTransition();
  return (
    <li className="ref">
      <span className="refic"><Icon name="videos" size={18} /></span>
      <div>
        <h3>{f.title}</h3>
        <p className="muted">{[f.creator, PERMISSIONS.find((p) => p.id === f.permission)?.label, f.paid && `pays through ${f.pay_campaign}`].filter(Boolean).join(', ')}</p>
        <p className="faint">{STATUS[f.status]}{f.moments?.length ? `, ${f.moments.length} moments found` : ''}{f.error ? `: ${f.error}` : ''}</p>
      </div>
      <div className="row tight">
        {f.status === 'error' && <button className="btn sm" disabled={pending} onClick={() => start(() => footageAction(f.id, 'retry'))}>Try again</button>}
        <button className="iconbtn" disabled={pending} onClick={() => start(() => footageAction(f.id, 'remove'))} aria-label={`Stop using ${f.title}`} title="Stop using"><Icon name="close" size={18} /></button>
      </div>
    </li>
  );
}

/** Clip channels only: the recordings their videos are cut from. */
export function FootagePanel({ channelId, rows }: { channelId: string; rows: Footage[] }) {
  return (
    <>
      <Fold title="Add footage" icon="plus" open={!rows.length}><AddFootage channelId={channelId} /></Fold>
      <section className="panel" aria-labelledby="footage-h">
        <div className="panel-head"><h2 id="footage-h">Footage</h2></div>
        {rows.length ? <ul className="refs">{rows.map((f) => <Row key={f.id} f={f} />)}</ul> : <Empty icon="videos">No footage yet. This channel makes videos once it has some.</Empty>}
      </section>
    </>
  );
}
