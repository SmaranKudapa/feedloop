import { Icon, type IconName } from './icons';

/** A number whose digits roll into place. Only digits that change roll again when live data refreshes. */
export function Roll({ value }: { value: string }) {
  return (
    <span className="roll num">
      <span className="sr-only">{value}</span>
      {[...value].map((c, i) => <span key={`${i}${c}`} aria-hidden="true" className="roll-c" style={{ '--i': i } as React.CSSProperties}>{c}</span>)}
    </span>
  );
}

/** A section that opens on tap: the title says what's inside, the rest stays out of the way. */
export function Fold({ title, icon, meta, open, id, children }: { title: string; icon?: IconName; meta?: React.ReactNode; open?: boolean; id?: string; children: React.ReactNode }) {
  return (
    <details className="panel fold" open={open} id={id}>
      <summary>
        {icon && <Icon name={icon} />}
        <h2>{title}</h2>
        {meta != null && <span className="fold-meta">{meta}</span>}
        <span className="chev"><Icon name="chevron" /></span>
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}

/** A share of something as a ring that fills up. */
export function Ring({ pct, size = 64, tone = 'ok', label, children }: { pct: number; size?: number; tone?: 'ok' | 'warn' | 'error'; label: string; children?: React.ReactNode }) {
  return (
    <span className={`ring ${tone}`} style={{ width: size, height: size }} role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" pathLength="100" /><circle className="ring-on" cx="20" cy="20" r="16" pathLength="100" strokeDasharray={`${Math.min(100, Math.max(1.5, pct))} 100`} /></svg>
      <span className="ring-in">{children}</span>
    </span>
  );
}

/** The few explanations worth having: behind a small button instead of on the page. */
export function Info({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <>
      <button type="button" className="iconbtn quiet" popoverTarget={id} aria-label={`About ${title.toLowerCase()}`}><Icon name="info" size={17} /></button>
      <div id={id} popover="auto" className="sheet"><h3>{title}</h3><p>{children}</p></div>
    </>
  );
}

export function Empty({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return <p className="nothing"><Icon name={icon} size={22} /><span>{children}</span></p>;
}
