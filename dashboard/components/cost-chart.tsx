'use client';

import { useEffect, useRef, useState } from 'react';

import { KIND_COLOR, KIND_LABEL, type DayCost } from '@/lib/cost-kinds';

const usdFmt = (n: number) => (n >= 1 ? `$${n.toFixed(2)}` : `$${n.toFixed(3)}`);
const pctFmt = (n: number) => (n === 0 ? '0%' : n < 1 ? `${n.toFixed(2)}%` : n < 10 ? `${n.toFixed(1)}%` : `${Math.round(n)}%`);
const tokFmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(Math.round(n)));

/** Daily spend as stacked bars (one per day, segments by cost type), with a hover tooltip. */
export function CostChart({ days, kinds, unit = 'usd', labels, colors, secondary }: { days: DayCost[]; kinds: string[]; unit?: 'usd' | 'tokens' | 'pct'; labels?: Record<string, string>; colors?: Record<string, string>; secondary?: Record<string, string> }) {
  const color = (k: string) => colors?.[k] ?? KIND_COLOR[k] ?? '#8a8f80';
  const money = unit === 'tokens' ? tokFmt : unit === 'pct' ? pctFmt : usdFmt;
  const label = (k: string) => labels?.[k] ?? KIND_LABEL[k] ?? k;
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(720);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const H = 220, padL = 46, padB = 26, padT = 8;
  const max = Math.max(0.01, ...days.map((d) => d.total));
  const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); const m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; })();
  const plotW = w - padL - 4, bw = plotW / days.length, barW = Math.max(3, Math.min(26, bw - 4));
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / nice);
  const ticks = [0, nice / 2, nice];
  const every = Math.ceil(days.length / Math.max(2, Math.floor(plotW / 64)));
  const h = hover != null ? days[hover] : null;
  return (
    <div className="chart" ref={box}>
      <div className="legend">{kinds.map((k) => <span key={k}><i className="swatch" style={{ background: color(k), height: 10, width: 10, borderRadius: 2 }} />{label(k)}</span>)}</div>
      <svg width={w} height={H} role="img" aria-label={unit === 'pct' ? 'Estimated share of the weekly Claude limit used per day for the last 30 days' : unit === 'tokens' ? 'Claude tokens used per day for the last 30 days' : 'Spend per day for the last 30 days, split by cost type'} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}><line x1={padL} x2={w} y1={y(t)} y2={y(t)} stroke="var(--rule)" strokeDasharray={t ? '2 4' : undefined} />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--faint)">{money(t)}</text></g>
        ))}
        {days.map((d, i) => {
          const x = padL + i * bw + (bw - barW) / 2;
          let acc = 0;
          const segs = kinds.filter((k) => d.byKind[k]).map((k) => { const y0 = y(acc), y1 = y(acc + d.byKind[k]); acc += d.byKind[k]; return { k, y: y1, h: Math.max(0, y0 - y1) }; });
          return (
            <g key={d.day} className="barup" style={{ '--i': i } as React.CSSProperties} opacity={hover == null || hover === i ? 1 : 0.45}>
              {segs.map((s, j) => {
                const top = j === segs.length - 1;
                const gap = j > 0 ? 1 : 0;
                return top
                  ? <path key={s.k} d={`M${x},${s.y + s.h - gap} V${s.y + Math.min(3, s.h / 2)} Q${x},${s.y} ${x + 3},${s.y} H${x + barW - 3} Q${x + barW},${s.y} ${x + barW},${s.y + Math.min(3, s.h / 2)} V${s.y + s.h - gap} Z`} fill={color(s.k)} />
                  : <rect key={s.k} x={x} y={s.y} width={barW} height={Math.max(0, s.h - gap)} fill={color(s.k)} />;
              })}
              <rect x={padL + i * bw} y={padT} width={bw} height={H - padT - padB} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={-1} />
              {i % every === 0 && <text x={padL + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--faint)">{d.label}</text>}
            </g>
          );
        })}
      </svg>
      {h && hover != null && (
        <div className="tip" style={{ left: Math.min(w - 90, Math.max(90, padL + hover * bw + bw / 2)), top: y(h.total) - 6 }}>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>{h.label}</div>
          {kinds.filter((k) => h.byKind[k]).map((k) => <div className="r" key={k}><span><i className="pdot" style={{ background: color(k), marginRight: 6 }} />{label(k)}</span><span className="num">{money(h.byKind[k])}</span></div>)}
          <div className="r" style={{ borderTop: '1px solid var(--rule)', marginTop: 4, paddingTop: 4 }}><span>Total · {h.videos} video{h.videos === 1 ? '' : 's'}</span><span className="num">{money(h.total)}</span></div>
          {secondary?.[h.day] && <div className="r faint"><span /><span className="num">{secondary[h.day]}</span></div>}
        </div>
      )}
    </div>
  );
}
