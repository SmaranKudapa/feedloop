'use client';

import { useActionState, useState } from 'react';
import { updateBrand } from '@/app/actions';
import { Mascot } from '@/components/avatars';
import type { Brand } from '@/lib/types';

/** The channel's signature without words: the host mascot in the corner of every video, plus a jingle. */
export function BrandForm({ channelId, brand }: { channelId: string; brand: Brand }) {
  const [state, action, pending] = useActionState(updateBrand.bind(null, channelId), { error: null as string | null, ok: false });
  const [b, setB] = useState({ primary: brand.primary, secondary: brand.secondary, mascot: brand.mascot.name, handle: brand.handle ?? '' });
  const set = (k: keyof typeof b) => (e: React.ChangeEvent<HTMLInputElement>) => setB({ ...b, [k]: e.target.value });
  return (
    <form action={action} className="brandkit">
      <div className="bk-preview" aria-label="Preview: the host sits in the bottom-left corner of every video">
        <div className="bk-hook">Which country wins?</div>
        <div className="bk-arena" />
        <div className="bk-host"><Mascot color={b.primary} accent={b.secondary} size={64} /></div>
      </div>
      <div>
        <input type="hidden" name="brand_name" value={brand.name} />
        <div className="fields-2">
          <div><label htmlFor="mascot_name">Host’s name</label><input id="mascot_name" name="mascot_name" type="text" maxLength={16} value={b.mascot} onChange={set('mascot')} /></div>
          <div><label htmlFor="handle">Handle</label><input id="handle" name="handle" type="text" maxLength={30} value={b.handle} onChange={set('handle')} placeholder="@funsims (blank until you have one)" /><p className="hint">Shown on this dashboard and used for profile links. Not drawn on videos.</p></div>
        </div>
        <div className="fields-2 field">
          <div><label htmlFor="primary">Host colour</label><div className="colorpick"><input id="primary" name="primary" type="color" value={b.primary} onChange={set('primary')} /><span className="mono">{b.primary}</span></div></div>
          <div><label htmlFor="secondary">Accent colour</label><div className="colorpick"><input id="secondary" name="secondary" type="color" value={b.secondary} onChange={set('secondary')} /><span className="mono">{b.secondary}</span></div></div>
        </div>
        <div className="field row" style={{ gap: 24 }}>
          <label className="check"><input type="checkbox" name="mascot" defaultChecked={brand.mascot.enabled} /><span>Host appears and reacts</span></label>
          <label className="check"><input type="checkbox" name="intro" defaultChecked={brand.intro} /><span>Jingle at the start (sound only)</span></label>
        </div>
        <div className="row" style={{ marginTop: 20 }}><button className="btn primary" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button></div>
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        {state.ok && <p className="form-ok" role="status">Saved. The next video uses it.</p>}
      </div>
    </form>
  );
}
