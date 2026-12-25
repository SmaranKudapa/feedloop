'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useOptimistic, useTransition } from 'react';
import { setOperator } from '@/app/actions';
import type { Operator } from '@/lib/operator';

const MODES: [Operator['mode'], string, string][] = [
  ['claude', 'Claude', 'Only Claude. At your plan limit, new videos wait for the reset.'],
  ['auto', 'Auto', 'Claude, with Duet taking over at your plan limit.'],
  ['duet', 'Duet', 'Only Duet. When it’s away, new videos wait for it.'],
];

/** One marble is Claude, two are Duet, an empty one is nobody. */
function Marbles({ who }: { who: Operator['who'] }) {
  return <span className={`op-m ${who}`} aria-hidden="true"><i /><i /></span>;
}

/** Always in the top bar: who is thinking for the videos right now. Tap it to switch. */
export function OperatorPill({ op, back, last }: { op: Operator; back: string | null; last: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mode, pick] = useOptimistic(op.mode);
  // some pages don't refresh by themselves; this one thing must never be old
  useEffect(() => {
    const look = () => { if (document.visibilityState === 'visible') router.refresh(); };
    const t = setInterval(look, 30_000);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, [router]);
  const name = op.who === 'claude' ? 'Claude' : op.who === 'duet' ? (op.ready ? 'Duet' : 'Duet away') : 'Nobody';
  const now = op.who === 'nobody' ? `Nobody. Claude is back ${back}.` : op.who === 'duet' && !op.ready ? 'Duet’s turn, but it hasn’t checked in.' : `${name} is running the videos.`;
  return (
    <>
      <button type="button" className={`op ${op.ready ? '' : 'away'}`} popoverTarget="operator" aria-label={`Operator: ${now} Change`}><Marbles who={op.who} /><span>{name}</span></button>
      <div id="operator" popover="auto" className="sheet op-sheet">
        <div className="op-now" role="status"><Marbles who={op.who} /><h3>{now}</h3></div>
        <div className="seg" role="group" aria-label="Who runs the videos">
          {MODES.map(([m, label]) => <button key={m} type="button" aria-pressed={mode === m} disabled={pending} onClick={() => start(async () => { pick(m); await setOperator(m); })}>{label}</button>)}
        </div>
        <p>{MODES.find(([m]) => m === mode)![2]}</p>
        <p className="faint">{last ? `Last answer: ${last}. ` : ''}Strategy, new formats and code fixes always use Claude.</p>
      </div>
    </>
  );
}
