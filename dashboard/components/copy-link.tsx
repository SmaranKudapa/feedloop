'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';

/** Copies a clip's link, ready to paste into the campaign's submit form. */
export function CopyLink({ url, title }: { url: string; title: string | null }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
  useEffect(() => {
    if (state === 'idle') return;
    const t = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(t);
  }, [state]);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setState('done'); } catch { setState('failed'); } };
  return (
    <button type="button" className="btn sm" onClick={copy} aria-label={state === 'idle' ? `Copy the link to ${title ?? 'this clip'}` : undefined}>
      <Icon name={state === 'done' ? 'check' : 'copy'} size={16} />
      <span aria-live="polite">{state === 'done' ? 'Copied' : state === 'failed' ? 'Couldn\u2019t copy' : 'Copy link'}</span>
    </button>
  );
}
