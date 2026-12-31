'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Delta } from '@/components/game';
import { Empty, Roll } from '@/components/ui';
import { compact, full } from '@/lib/format';
import { RANGES, type ChannelGrowth, type Measure, type Range } from '@/lib/growth';
import { lineColor } from '@/lib/theme';

interface Row { id: string; name: string; primary: string; face: React.ReactNode; growth: ChannelGrowth | null }
interface Line { id: string; name: string; color: string; pts: (number | null)[] }

const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });

function Choice<T extends string | number>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>{text}</button>)}
    </div>
  );
}

/** All channels together: the totals, a line per channel for what it gained (so a channel that joined with an audience
 *  doesn't flatten the rest), and each channel's own curve on its own scale. */
export function GrowthBoard({ days, channels }: { days: string[]; channels: Row[] }) {
  const [measure, setMeasure] = useState<Measure>('followers');
  const [range, setRange] = useState<Range>(30);
  const seen = channels.filter((c): c is Row & { growth: ChannelGrowth } => !!c.growth);
  if (!seen.length) return <section className="panel"><Empty icon="growth">No stats yet. They come in after a channel’s first post.</Empty></section>;

  const total = (k: Measure) => seen.reduce((s, c) => s + c.growth.now[k], 0);
  const gained = (k: Measure) => seen.reduce((s, c) => s + c.growth.gained[range][k], 0);
  const shown = days.slice(-(range + 1));
  const lines = seen.map((c) => ({ id: c.id, name: c.name, color: lineColor(c.primary), pts: c.growth.lines[range][measure] }));
  const gain = (c: Row) => c.growth?.gained[range][measure] ?? null;
  const ranked = [...channels].sort((a, b) => (gain(b) ?? -Infinity) - (gain(a) ?? -Infinity));

  return (
    <>
      <div className="facts">
        {(['followers', 'views'] as const).map((k) => (
          <div key={k}><span>{k === 'followers' ? 'Followers' : 'Views'}, all channels</span><b><Roll value={compact(total(k))} /></b><span><Delta n={gained(k)} /> in {range} days</span></div>
        ))}
      </div>
      <section className="panel" aria-label="Growth by channel">
        <div className="growth-ctl">
          <Choice label="Show" value={measure} options={[['followers', 'Followers'], ['views', 'Views']]} onPick={setMeasure} />
          <Choice label="Period" value={range} options={RANGES.map((r) => [r, `${r} days`])} onPick={setRange} />
        </div>
        <LinesChart key={`${measure}${range}`} days={shown} lines={lines} what={measure === 'followers' ? 'New followers' : 'New views'} />
      </section>
      <section className="panel" aria-labelledby="who-h">
        <div className="panel-head"><h2 id="who-h">{measure === 'followers' ? 'New followers' : 'New views'}</h2><span className="faint">{range} days</span></div>
        <ul className="growers">
          {ranked.map((c) => {
            const n = gain(c);
            return (
              <li key={c.id}>
                <Link href={`/channels/${c.id}/growth`} style={{ '--line': lineColor(c.primary) } as React.CSSProperties}>
                  {c.face}
                  <span><b>{c.name}</b><span className="faint num">{c.growth ? `${full(c.growth.now[measure])} ${measure === 'followers' ? 'followers' : 'views'} in total` : 'No stats yet'}</span></span>
                  <span className={`gain num ${n ? (n > 0 ? 'up' : 'down') : 'zero'}`}>{n == null ? '–' : n ? `${n > 0 ? '+' : '−'}${compact(Math.abs(n))}` : 'No change'}</span>
                  {c.growth && <Spark key={`${measure}${range}`} pts={c.growth.lines[range][measure]} />}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

/** One channel's curve over the period, scaled to itself. The number beside it says how much. */
function Spark({ pts }: { pts: (number | null)[] }) {
  const known = pts.flatMap((v, i) => (v == null ? [] : [{ v, i }]));
  if (known.length < 2) return null;
  const lo = Math.min(...known.map((p) => p.v)), hi = Math.max(...known.map((p) => p.v));
  if (hi === lo) return null;
  const at = known.map(({ v, i }) => `${(i / (pts.length - 1)) * 100},${38 - ((v - lo) / (hi - lo)) * 36}`);
  return (
    <svg className="spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <path d={`M${at.join(' L')} L100,40 L${(known[0].i / (pts.length - 1)) * 100},40 Z`} fill="var(--line)" opacity="0.14" />
      <path d={`M${at.join(' L')}`} fill="none" stroke="var(--line)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** One line per channel on one axis, named at its end (in the legend on phones), with a crosshair and a table. */
function LinesChart({ days, lines, what }: { days: string[]; lines: Line[]; what: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(760);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  if (days.length < 2) return <p className="muted">Fills in after a day or two.</p>;

  const small = W < 560, H = small ? 250 : 320;
  const PAD = { l: 44, r: small ? 52 : 176, t: 12, b: 28 };
  // whole-number steps of 1, 2 or 5
  const max = Math.max(4, ...lines.flatMap((l) => l.pts.map((v) => v ?? 0)));
  const min = Math.min(0, ...lines.flatMap((l) => l.pts.map((v) => v ?? 0)));
  const p10 = 10 ** Math.floor(Math.log10((max - min) / 4));
  const step = Math.max(1, [1, 2, 5, 10].find((m) => m * p10 >= (max - min) / 4)! * p10);
  const top = Math.ceil(max / step) * step;
  const low = Math.floor(min / step) * step;
  const ticks = Array.from({ length: Math.round((top - low) / step) + 1 }, (_, i) => low + i * step);
  const x = (i: number) => PAD.l + (i / (days.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - low) / (top - low)) * (H - PAD.t - PAD.b);

  // labels at the line ends, pushed apart and kept inside the plot
  const ends = lines.map((l) => ({ ...l, v: l.pts.at(-1) ?? 0, y: y(l.pts.at(-1) ?? 0) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 18);
  for (let i = ends.length - 1, floor = H - PAD.b; i >= 0; i--, floor -= 18) ends[i].y = Math.min(ends[i].y, floor);

  const point = (e: React.PointerEvent) => {
    const px = e.clientX - box.current!.getBoundingClientRect().left;
    setHover(Math.min(days.length - 1, Math.max(0, Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (days.length - 1)))));
  };
  const short = (s: string) => (s.length > 16 ? `${s.slice(0, 15)}…` : s);

  return (
    <div>
      {small && <div className="legend">{lines.map((l) => <span key={l.id}><i className="swatch" style={{ background: l.color }} />{l.name}</span>)}</div>}
      <div className="chart" ref={box} style={{ touchAction: 'pan-y' }} onPointerDown={point} onPointerMove={point} onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${what} per channel, ${dayLabel(days[0])} to ${dayLabel(days.at(-1)!)}. The numbers are in the table below.`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--rule)" />
              <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--faint)" className="num">{compact(t)}</text>
            </g>
          ))}
          {[...new Set([0, Math.floor((days.length - 1) / 2), days.length - 1])].map((i) => (
            <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle'} fontSize="11" fill="var(--faint)">{dayLabel(days[i])}</text>
          ))}
          {lines.map((l) => {
            const pts = l.pts.flatMap((v, i) => (v == null ? [] : [`${x(i)},${y(v)}`]));
            return pts.length > 1
              ? <path key={l.id} className="draw" pathLength={1} d={`M${pts.join(' L')}`} fill="none" stroke={l.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              : <circle key={l.id} cx={x(days.length - 1)} cy={y(l.pts.at(-1) ?? 0)} r="4" fill={l.color} />;
          })}
          {ends.map((e) => (
            <g key={e.id}>
              <circle cx={W - PAD.r + 12} cy={e.y} r="4" fill={e.color} />
              <text x={W - PAD.r + 21} y={e.y + 4} fontSize="12" fill="var(--chalk)" className="num">{small ? compact(e.v) : <>{short(e.name)} <tspan fontWeight="700">{compact(e.v)}</tspan></>}</text>
            </g>
          ))}
          {hover != null && <>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke="var(--trace)" strokeDasharray="3 3" />
            {lines.map((l) => l.pts[hover] != null && <circle key={l.id} cx={x(hover)} cy={y(l.pts[hover]!)} r="4.5" fill={l.color} stroke="var(--slab)" strokeWidth="2" />)}
          </>}
        </svg>
        {hover != null && (
          <div className="tip" style={{ left: Math.min(W - 95, Math.max(95, x(hover))), top: 0 }}>
            <div className="muted" style={{ marginBottom: 4 }}>{dayLabel(days[hover])}</div>
            {[...lines].sort((a, b) => (b.pts[hover] ?? -Infinity) - (a.pts[hover] ?? -Infinity)).map((l) => (
              <div className="r" key={l.id}><span><i className="pdot" style={{ background: l.color, marginRight: 6 }} />{short(l.name)}</span><b className="num">{full(l.pts[hover])}</b></div>
            ))}
          </div>
        )}
      </div>
      <details className="morerows">
        <summary>Table</summary>
        <div className="table-scroll" style={{ maxHeight: 300 }}>
          <table>
            <thead><tr><th>Date</th>{lines.map((l) => <th key={l.id} className="r">{l.name}</th>)}</tr></thead>
            <tbody>{days.map((d, i) => <tr key={d}><td style={{ whiteSpace: 'nowrap' }}>{dayLabel(d)}</td>{lines.map((l) => <td key={l.id} className="r">{full(l.pts[i])}</td>)}</tr>).reverse()}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
