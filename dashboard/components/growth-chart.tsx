'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Metric, Platform } from '@/lib/types';
import { PLATFORM_LABEL } from '@/lib/types';

const COLOR: Record<Platform, string> = { youtube: 'var(--youtube)', tiktok: 'var(--tiktok)', instagram: 'var(--instagram)' };

/** Followers over time, one line per platform, one y-axis (from 0, or zoomed in on the change when the audience is already big), direct labels + legend, crosshair tooltip. */
export function GrowthChart({ metrics }: { metrics: Metric[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  // draw at the container's real pixel width so text stays legible on phones
  const [W, setW] = useState(760);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = W < 500 ? 230 : 280;
  const PAD = { l: 44, r: W < 500 ? 64 : 96, t: 12, b: 28 };

  const { series, days, max, min } = useMemo(() => {
    // one point per platform per day (latest reading that day)
    const byDay = new Map<string, Map<Platform, number>>();
    for (const m of [...metrics].sort((a, b) => +new Date(a.captured_at) - +new Date(b.captured_at))) {
      const d = m.captured_at.slice(0, 10);
      if (!byDay.has(d)) byDay.set(d, new Map());
      byDay.get(d)!.set(m.platform, m.followers ?? 0);
    }
    const days = [...byDay.keys()].sort();
    const plats = (['youtube', 'tiktok', 'instagram'] as Platform[]).filter((p) => metrics.some((m) => m.platform === p));
    const series = plats.map((p) => ({ p, pts: days.map((d) => byDay.get(d)!.get(p) ?? null) }));
    const all = series.flatMap((s) => s.pts.filter((v): v is number => v != null));
    return { series, days, max: Math.max(10, ...all), min: all.length ? Math.min(...all) : 0 };
  }, [metrics]);

  if (days.length < 2) return <p className="muted">Fills in after a day or two.</p>;

  // whole-number steps of 1, 2 or 5
  const base = min > max / 2 ? min : 0;
  const rough = Math.max(1, (max - base) / 4), p10 = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].find((m) => m * p10 >= rough)! * p10;
  const low = Math.floor(base / step) * step, top = Math.max(low + step * 4, Math.ceil(max / step) * step);
  const x = (i: number) => PAD.l + (i / (days.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - low) / (top - low)) * (H - PAD.t - PAD.b);
  const ticks = Array.from({ length: Math.round((top - low) / step) + 1 }, (_, i) => low + i * step);
  const fmt = (v: number) => (v < 100_000 ? v.toLocaleString('en-US') : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(v));
  const dfmt = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  // direct labels at line ends, nudged apart so they never collide
  const ends = series.map((s) => { const last = s.pts.findLastIndex((v) => v != null); return { p: s.p, v: s.pts[last] ?? 0, y: y(s.pts[last] ?? 0) }; })
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;

  const onMove = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (days.length - 1));
    setHover(i >= 0 && i < days.length ? i : null);
  };

  return (
    <div>
      <div className="legend" aria-hidden="true">
        {series.map((s) => <span key={s.p}><i className="swatch" style={{ background: COLOR[s.p] }} />{PLATFORM_LABEL[s.p]}</span>)}
      </div>
      <div className="chart" ref={box} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Followers per platform over the last ${days.length} days`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--rule)" strokeWidth="1" />
              <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--faint)" className="num">{fmt(t)}</text>
            </g>
          ))}
          {[0, Math.floor((days.length - 1) / 2), days.length - 1].map((i) => (
            <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle'} fontSize="11" fill="var(--faint)">{dfmt(days[i])}</text>
          ))}
          {series.map((s) => {
            const d = s.pts.map((v, i) => (v == null ? null : `${x(i)},${y(v)}`)).filter(Boolean).join(' L');
            return <path key={s.p} className="draw" pathLength={1} d={`M${d}`} fill="none" stroke={COLOR[s.p]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />;
          })}
          {ends.map((e) => (
            <text key={e.p} x={W - PAD.r + 10} y={e.y + 4} fontSize="12" fill="var(--chalk)" className="num">
              <tspan fill={COLOR[e.p]}>●</tspan> {fmt(e.v)}
            </text>
          ))}
          {hover != null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke="var(--trace)" strokeWidth="1" strokeDasharray="3 3" />
              {series.map((s) => s.pts[hover] != null && (
                <circle key={s.p} cx={x(hover)} cy={y(s.pts[hover]!)} r="4.5" fill={COLOR[s.p]} stroke="var(--slab)" strokeWidth="2" />
              ))}
            </g>
          )}
        </svg>
        {hover != null && (
          <div className="tip" style={{ left: `${(x(hover) / W) * 100}%`, top: 0 }}>
            <div className="muted" style={{ marginBottom: 4 }}>{dfmt(days[hover])}</div>
            {series.map((s) => (
              <div className="r" key={s.p}><span><i className="pdot" style={{ background: COLOR[s.p], marginRight: 6 }} />{PLATFORM_LABEL[s.p]}</span><b className="num">{s.pts[hover]?.toLocaleString() ?? '-'}</b></div>
            ))}
          </div>
        )}
      </div>
      <details style={{ marginTop: 12 }}>
        <summary className="muted" style={{ cursor: 'pointer', fontSize: 13 }}>Table</summary>
        <div className="table-scroll" style={{ maxHeight: 260, marginTop: 8 }}>
          <table>
            <thead><tr><th>Date</th>{series.map((s) => <th key={s.p} className="r">{PLATFORM_LABEL[s.p]}</th>)}</tr></thead>
            <tbody>{days.map((d, i) => <tr key={d}><td>{dfmt(d)}</td>{series.map((s) => <td key={s.p} className="r">{s.pts[i]?.toLocaleString() ?? '-'}</td>)}</tr>).reverse()}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
