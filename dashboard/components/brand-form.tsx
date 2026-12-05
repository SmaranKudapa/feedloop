'use client';

import { useActionState, useState } from 'react';
import { updateBrand, updateFormats } from '@/app/actions';
import { Mascot } from '@/components/avatars';
import type { Brand, FormatInfo } from '@/lib/types';

export function BrandForm({ channelId, brand }: { channelId: string; brand: Brand }) {
  const [state, action, pending] = useActionState(updateBrand.bind(null, channelId), { error: null as string | null, ok: false });
  const [b, setB] = useState({ name: brand.name, catchphrase: brand.catchphrase, primary: brand.primary, secondary: brand.secondary, mascot: brand.mascot.name, handle: brand.handle ?? '' });
  const set = (k: keyof typeof b) => (e: React.ChangeEvent<HTMLInputElement>) => setB({ ...b, [k]: e.target.value });
  return (
    <form action={action} className="brandkit">
      <div className="bk-preview" aria-label="Preview of how the brand shows on videos" style={{ '--p': b.primary, '--s': b.secondary } as React.CSSProperties}>
        <div className="bk-sting">{b.name.toUpperCase() || 'YOUR CHANNEL'}</div>
        <div className="bk-host">
          <Mascot color={b.primary} accent={b.secondary} size={68} />
          <span className="bk-bubble">Pick one!</span>
        </div>
        <div className="bk-tag">{b.name.toUpperCase()}</div>
        <div className="bk-end">{b.name.toUpperCase()} · {b.catchphrase}</div>
        {b.handle && <div className="bk-handle">{b.handle.replace(/^([^@])/, '@$1')}</div>}
      </div>
      <div>
        <div className="fields-2">
          <div><label htmlFor="brand_name">Name on videos</label><input id="brand_name" name="brand_name" type="text" maxLength={28} value={b.name} onChange={set('name')} required /></div>
          <div><label htmlFor="handle">Handle</label><input id="handle" name="handle" type="text" maxLength={30} value={b.handle} onChange={set('handle')} placeholder="@funsims (leave blank until you have one)" /></div>
        </div>
        <div className="field"><label htmlFor="catchphrase">Catchphrase</label><input id="catchphrase" name="catchphrase" type="text" maxLength={48} value={b.catchphrase} onChange={set('catchphrase')} /><p className="hint">Shown on every end card.</p></div>
        <div className="fields-2 field">
          <div><label htmlFor="primary">Main colour</label><div className="colorpick"><input id="primary" name="primary" type="color" value={b.primary} onChange={set('primary')} /><span className="mono">{b.primary}</span></div></div>
          <div><label htmlFor="secondary">Accent colour</label><div className="colorpick"><input id="secondary" name="secondary" type="color" value={b.secondary} onChange={set('secondary')} /><span className="mono">{b.secondary}</span></div></div>
        </div>
        <div className="field"><label htmlFor="mascot_name">Host’s name</label><input id="mascot_name" name="mascot_name" type="text" maxLength={16} value={b.mascot} onChange={set('mascot')} /></div>
        <div className="field row" style={{ gap: 24 }}>
          <label className="check"><input type="checkbox" name="intro" defaultChecked={brand.intro} /><span>Intro sting + jingle</span></label>
          <label className="check"><input type="checkbox" name="mascot" defaultChecked={brand.mascot.enabled} /><span>Host reacts on screen</span></label>
        </div>
        <div className="row" style={{ marginTop: 20 }}><button className="btn primary" disabled={pending}>{pending ? 'Saving…' : 'Save brand kit'}</button></div>
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
        {state.ok && <p className="form-ok" role="status">Saved. The next video uses it.</p>}
      </div>
    </form>
  );
}

export function FormatsForm({ channelId, formats, enabled }: { channelId: string; formats: FormatInfo[]; enabled: string[] }) {
  const [state, action, pending] = useActionState(updateFormats.bind(null, channelId), { error: null as string | null, ok: false });
  const families = [...new Set(formats.map((f) => f.family))];
  return (
    <form action={action}>
      {families.map((fam) => (
        <fieldset key={fam} className="formats">
          <legend>{fam.replace(/-/g, ' ')}</legend>
          {formats.filter((f) => f.family === fam).map((f) => (
            <label key={f.id} className="fmt">
              <input type="checkbox" name="formats" value={f.id} defaultChecked={enabled.includes(f.id)} />
              <span><b>{f.label}</b>{f.tags.includes('legacy') && <span className="tag" style={{ marginLeft: 8 }}>Older</span>}<span className="hint" style={{ display: 'block', marginTop: 2 }}>{f.pitch}</span></span>
            </label>
          ))}
        </fieldset>
      ))}
      <div className="row" style={{ marginTop: 16 }}><button className="btn primary" disabled={pending}>{pending ? 'Saving…' : 'Save formats'}</button></div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.ok && <p className="form-ok" role="status">Saved. The strategist only picks from these.</p>}
    </form>
  );
}
