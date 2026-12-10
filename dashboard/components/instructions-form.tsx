'use client';

import { useActionState } from 'react';
import { updateInstructions } from '@/app/actions';
import { AGENT_KEYS, AGENT_LABEL, type ChannelInstructions } from '@/lib/types';

/** The owner's instructions for one channel: the single place channel taste lives (worker/src/instructions.ts). */
export function InstructionsForm({ channelId, value }: { channelId: string; value: ChannelInstructions }) {
  const [state, action, pending] = useActionState(updateInstructions.bind(null, channelId), { error: null as string | null, ok: false });
  return (
    <form action={action}>
      <div className="field">
        <label htmlFor="house">House rules (one per line)</label>
        <textarea id="house" name="house" rows={Math.min(14, Math.max(5, value.house.length + 2))} defaultValue={value.house.join('\n')} placeholder={'Minimal text on screen\nNo mascot'} />
        <p className="hint">Every agent follows these first, the reviewer included. They beat format guides, engine notes and learned lessons.</p>
      </div>
      <details className="field" open={Object.keys(value.agents).length > 0}>
        <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 14 }}>Extra instructions for a single agent (optional)</summary>
        <p className="hint" style={{ marginTop: 8 }}>For rules that only matter to one job, like how the ideator should plan and write videos, or what the reviewer should let pass. Only that agent sees them. Most channels don’t need any.</p>
        {AGENT_KEYS.map((k) => (
          <div className="field" key={k}>
            <label htmlFor={`agent_${k}`}>{AGENT_LABEL[k]}</label>
            <textarea id={`agent_${k}`} name={`agent_${k}`} rows={2} defaultValue={value.agents[k] ?? ''} />
          </div>
        ))}
      </details>
      <div className="row" style={{ marginTop: 16, gap: 12 }}>
        <button className="btn primary" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
        {value.updated_at && <span className="faint" style={{ fontSize: 12.5 }}>Last changed {new Date(value.updated_at).toLocaleString()}</span>}
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.ok && <p className="form-ok" role="status">Saved. The agents use it from the next run, and it’s copied to the vault.</p>}
    </form>
  );
}
