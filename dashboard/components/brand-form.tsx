'use client';

import { useActionState, useState } from 'react';
import { updateBrand } from '@/app/actions';
import { ChannelAvatar } from '@/components/avatars';
import type { Brand } from '@/lib/types';

/** How the channel looks on this dashboard: its colours and its mascot. Nothing here changes the videos. */
export function BrandForm({ channelId, brand }: { channelId: string; brand: Brand }) {
  const [state, action, pending] = useActionState(updateBrand.bind(null, channelId), { error: null as string | null, ok: false });
  const [b, setB] = useState({ primary: brand.primary, secondary: brand.secondary, mascot: brand.mascot.name });
  const set = (k: keyof typeof b) => (e: React.ChangeEvent<HTMLInputElement>) => setB({ ...b, [k]: e.target.value });
  return (
    <form action={action}>
      <div className="row" style={{ gap: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div aria-label="Preview of the channel's picture on the dashboard"><ChannelAvatar brand={{ ...brand, secondary: b.secondary, mascot: { ...brand.mascot, color: b.primary } }} size={72} /></div>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div className="field"><label htmlFor="mascot_name">Mascot’s name</label><input id="mascot_name" name="mascot_name" type="text" maxLength={16} value={b.mascot} onChange={set('mascot')} /></div>
          <div className="fields-2 field">
            <div><label htmlFor="primary">Main colour</label><div className="colorpick"><input id="primary" name="primary" type="color" value={b.primary} onChange={set('primary')} /><span className="mono">{b.primary}</span></div></div>
            <div><label htmlFor="secondary">Accent colour</label><div className="colorpick"><input id="secondary" name="secondary" type="color" value={b.secondary} onChange={set('secondary')} /><span className="mono">{b.secondary}</span></div></div>
          </div>
          <div className="row" style={{ marginTop: 16 }}><button className="btn primary" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button></div>
          {state.error && <p className="form-error" role="alert">{state.error}</p>}
          {state.ok && <p className="form-ok" role="status">Saved.</p>}
        </div>
      </div>
    </form>
  );
}
