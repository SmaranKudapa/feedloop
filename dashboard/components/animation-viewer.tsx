'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Animation viewer (Characters page): plays any pose or act on any character with the video engine itself
 * (public/rig-viewer.js, bundled from worker/src/render/story/viewer.ts by scripts/build-rig.mjs) and runs the
 * engine's pose check on every frame, so a broken animation shows up here before it shows up in a video.
 */
type Design = { key: string; name?: string } & Record<string, unknown>;
type Anim = { key: string; kind: 'pose' | 'act'; about: string; library: boolean };
type View = { anim: string; kind: 'pose' | 'act'; facing: 1 | -1; walk?: boolean; carry?: boolean };
type Problem = { t: number; problems: string[] };
interface Rig { [k: string]: unknown }
interface Engine {
  SEED_CHARACTERS: Design[];
  useLibrary(rows: { kind: string; key: string; asset: unknown }[]): void;
  animations(): Anim[];
  timing(v: View): { at: number; length: number };
  frame(d: Design, v: View, t: number): { rig: Rig; problems: string[] };
  draw(ctx: CanvasRenderingContext2D, d: Design, rig: Rig): void;
  scan(d: Design, v: View): Problem[];
}
declare global { interface Window { FeedloopRig?: Engine } }

let loading: Promise<Engine> | null = null;
function loadEngine(): Promise<Engine> {
  if (window.FeedloopRig) return Promise.resolve(window.FeedloopRig);
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/rig-viewer.js';
    s.async = true;
    s.onload = () => (window.FeedloopRig ? resolve(window.FeedloopRig) : reject(new Error('engine missing')));
    s.onerror = () => { loading = null; reject(new Error('load failed')); };
    document.head.appendChild(s);
  });
  return loading;
}

const label = (k: string) => k.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const FACINGS = [{ id: 'right', label: 'Right' }, { id: 'left', label: 'Left' }, { id: 'both', label: 'Both' }] as const;
const SPEEDS = [0.25, 0.5, 1] as const;
type Facing = (typeof FACINGS)[number]['id'];

export function AnimationViewer({ characters, assets }: { characters: { key: string; name: string; design: Design | null }[]; assets: { kind: string; key: string; asset: unknown }[] }) {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [failed, setFailed] = useState(false);
  const [who, setWho] = useState('');
  const [anim, setAnim] = useState('shoot');
  const [facing, setFacing] = useState<Facing>('both');
  const [walk, setWalk] = useState(false);
  const [carry, setCarry] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [playing, setPlaying] = useState(true);
  const [t, setT] = useState(0);
  const [sweep, setSweep] = useState<{ running: boolean; done: number; total: number; bad: { anim: string; facing: string; n: number; first: Problem }[] } | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const tRef = useRef(0);

  useEffect(() => {
    loadEngine().then((e) => { e.useLibrary(assets); setEngine(e); }).catch(() => setFailed(true));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false);
    if (window.innerWidth < 640) setFacing('right'); // two figures side by side are too small on a phone
  }, [assets]);

  // the cast: saved designs (seed characters fall back to the engine's own copy)
  const cast = useMemo(() => {
    if (!engine) return [] as { key: string; name: string; design: Design }[];
    const seed = new Map(engine.SEED_CHARACTERS.map((d) => [d.key, d]));
    const list = characters.length
      ? characters.map((c) => ({ key: c.key, name: c.name, design: (c.design && 'skin' in c.design && 'outfit' in c.design ? c.design : seed.get(c.key)) ?? null })).filter((c): c is { key: string; name: string; design: Design } => !!c.design)
      : engine.SEED_CHARACTERS.map((d) => ({ key: d.key, name: String(d.name ?? d.key), design: d }));
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [engine, characters]);
  const anims = useMemo(() => engine?.animations() ?? [], [engine]);
  useEffect(() => { if (!who && cast.length) setWho(cast.find((c) => c.key === 'rama')?.key ?? cast[0].key); }, [cast, who]);

  const d = cast.find((c) => c.key === who)?.design ?? null;
  const a = anims.find((x) => x.key === anim) ?? anims[0];
  const views = useMemo<View[]>(() => !a ? [] : (facing === 'both' ? [1, -1] as const : [facing === 'right' ? 1 : -1] as const).map((f) => ({ anim: a.key, kind: a.kind, facing: f, walk, carry })), [a, facing, walk, carry]);
  const length = engine && views[0] ? engine.timing(views[0]).length : 1;
  const hitAt = engine && views[0] && a?.kind === 'act' ? engine.timing(views[0]).at : null;
  const problems = useMemo(() => {
    if (!engine || !d) return [] as (Problem & { facing: string })[];
    return views.flatMap((v) => engine.scan(d, v).map((p) => ({ ...p, facing: v.facing > 0 ? 'facing right' : 'facing left' })));
  }, [engine, d, views]);

  const paint = useCallback((time: number) => {
    const c = canvas.current;
    if (!c || !engine || !d) return;
    const dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const floor = h - 28;
    ctx.fillStyle = 'rgba(236,238,230,0.06)'; ctx.fillRect(0, floor, w, 1.5);
    const scale = Math.min((h - 60) / 1080, (w / views.length) / 760);
    views.forEach((v, i) => {
      const { rig, problems: bad } = engine.frame(d, v, time);
      const x = (w / views.length) * (i + 0.5);
      ctx.save(); ctx.translate(x, floor); ctx.scale(scale, scale);
      try { engine.draw(ctx, d, rig); } catch { /* a broken design draws nothing rather than stopping the viewer */ }
      ctx.restore();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = '500 12px "Inter Variable", system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = bad.length ? '#f07a6a' : '#757a6b';
      ctx.fillText(bad.length ? `⚠ ${bad[0]}` : v.facing > 0 ? 'Facing right' : 'Facing left', x, h - 9);
    });
  }, [engine, d, views]);

  // playback
  useEffect(() => {
    tRef.current = Math.min(tRef.current, length);
    if (!playing) { paint(tRef.current); return; }
    let raf = 0, last = performance.now(), shown = 0;
    const loop = (now: number) => {
      tRef.current = (tRef.current + ((now - last) / 1000) * speed) % length;
      last = now;
      paint(tRef.current);
      if (now - shown > 66) { setT(tRef.current); shown = now; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, length, paint]);
  useEffect(() => { const r = () => paint(tRef.current); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r); }, [paint]);

  const seek = (time: number) => { setPlaying(false); tRef.current = time; setT(time); paint(time); };

  // check every animation on this character, both ways round (in small slices so the page stays responsive)
  const checkAll = () => {
    if (!engine || !d) return;
    const jobs = anims.flatMap((x) => ([1, -1] as const).map((f) => ({ x, f })));
    const bad: { anim: string; facing: string; n: number; first: Problem }[] = [];
    setSweep({ running: true, done: 0, total: jobs.length, bad: [] });
    let i = 0;
    const step = () => {
      const end = Math.min(jobs.length, i + 6);
      for (; i < end; i++) {
        const { x, f } = jobs[i];
        const found = engine.scan(d, { anim: x.key, kind: x.kind, facing: f, walk, carry });
        if (found.length) bad.push({ anim: x.key, facing: f > 0 ? 'facing right' : 'facing left', n: found.length, first: found[0] });
      }
      setSweep({ running: i < jobs.length, done: i, total: jobs.length, bad: [...bad] });
      if (i < jobs.length) setTimeout(step, 0);
    };
    setTimeout(step, 0);
  };
  useEffect(() => setSweep(null), [who, walk, carry]);

  const groups: [string, Anim[]][] = [
    ['Animations', anims.filter((x) => x.kind === 'act' && !x.library)],
    ['Poses', anims.filter((x) => x.kind === 'pose' && !x.library)],
    ['Story library animations', anims.filter((x) => x.kind === 'act' && x.library)],
    ['Story library poses', anims.filter((x) => x.kind === 'pose' && x.library)],
  ].filter(([, l]) => (l as Anim[]).length) as [string, Anim[]][];
  const name = cast.find((c) => c.key === who)?.name ?? '';

  return (
    <section className="panel" aria-labelledby="anim-h">
      <div className="panel-head">
        <h2 id="anim-h">Animation viewer</h2>
        {engine && <span className="muted" style={{ fontSize: 13 }}>{anims.length} poses and animations</span>}
      </div>
      <p className="muted" style={{ fontSize: 13.5, marginBottom: 14, maxWidth: '75ch' }}>
        Play any pose or animation on any character. It&apos;s drawn by the same code as the videos, and every frame goes through the same pose check, so anything physically impossible is flagged here. Only the body is shown: things a story moves (a thrown stone, an eaten berry) aren&apos;t.
      </p>
      {failed ? <p className="form-error" role="alert">Couldn&apos;t load the animation engine. Reload the page to try again.</p>
        : !engine ? <p className="faint" style={{ fontSize: 13 }} role="status">Loading the animation engine…</p>
        : (
          <div className="anim-viewer">
            <div className="anim-controls">
              <div>
                <label htmlFor="anim-who">Character</label>
                <select id="anim-who" value={who} onChange={(e) => setWho(e.target.value)}>
                  {cast.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="anim-anim">Pose or animation</label>
                <select id="anim-anim" value={a?.key} onChange={(e) => { setAnim(e.target.value); tRef.current = 0; setPlaying(true); }}>
                  {groups.map(([g, list]) => <optgroup key={g} label={g}>{list.map((x) => <option key={x.key} value={x.key}>{label(x.key)}</option>)}</optgroup>)}
                </select>
              </div>
              <div>
                <span className="anim-label" id="anim-facing">Facing</span>
                <div className="seg" role="group" aria-labelledby="anim-facing">
                  {FACINGS.map((f) => <button key={f.id} type="button" className={facing === f.id ? 'on' : ''} aria-pressed={facing === f.id} onClick={() => setFacing(f.id)}>{f.label}</button>)}
                </div>
              </div>
              <div>
                <span className="anim-label" id="anim-speed">Speed</span>
                <div className="seg" role="group" aria-labelledby="anim-speed">
                  {SPEEDS.map((s) => <button key={s} type="button" className={speed === s ? 'on' : ''} aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s === 1 ? '1×' : s === 0.5 ? '½×' : '¼×'}</button>)}
                </div>
              </div>
              <div className="anim-checks">
                <label><input type="checkbox" checked={walk} onChange={(e) => setWalk(e.target.checked)} /> Walking</label>
                <label><input type="checkbox" checked={carry} onChange={(e) => setCarry(e.target.checked)} /> Carrying something in both hands</label>
              </div>
            </div>
            {a?.about && <p className="faint" style={{ fontSize: 13, marginTop: 10 }}>{label(a.key)}: {a.about}</p>}

            <canvas ref={canvas} className="anim-stage" role="img" aria-label={`${name} doing ${a ? label(a.key) : ''}${problems.length ? `, ${problems.length} frames flagged by the pose check` : ''}`} />

            <div className="anim-transport">
              <button type="button" className="btn sm" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'} style={{ minWidth: 64 }}>{playing ? 'Pause' : 'Play'}</button>
              <div className="anim-scrub">
                <input type="range" min={0} max={length} step={1 / 30} value={Math.min(t, length)} onChange={(e) => seek(Number(e.target.value))} aria-label="Time in the animation" />
                <div className="anim-marks" aria-hidden="true">
                  {hitAt !== null && <span className="hit" style={{ left: `${(hitAt / length) * 100}%` }} />}
                  {problems.map((p, i) => <span key={i} className="bad" style={{ left: `${(p.t / length) * 100}%` }} />)}
                </div>
              </div>
              <span className="num mono" style={{ minWidth: 86, textAlign: 'right' }}>{t.toFixed(2)} / {length.toFixed(1)}s</span>
            </div>
            {hitAt !== null && <p className="faint" style={{ fontSize: 12, marginTop: 4 }}>The light mark is where the animation lands on its word in a video.</p>}

            <div className="anim-report" aria-live="polite">
              {problems.length === 0
                ? <p style={{ color: 'var(--ok)', fontSize: 13.5 }}>Pose check: no problems in this animation.</p>
                : (
                  <>
                    <p style={{ color: 'var(--spark)', fontSize: 13.5 }}>Pose check: {problems.length} frame{problems.length === 1 ? '' : 's'} with a problem. Select one to jump there.</p>
                    <ul className="anim-problems">
                      {problems.slice(0, 40).map((p, i) => (
                        <li key={i}><button type="button" className="btn ghost sm" onClick={() => seek(p.t)}><span className="num mono">{p.t.toFixed(2)}s</span> {p.facing}: {p.problems.join('; ')}</button></li>
                      ))}
                    </ul>
                  </>
                )}
            </div>

            <div className="anim-sweep">
              <button type="button" className="btn" onClick={checkAll} disabled={!!sweep?.running}>{sweep?.running ? `Checking ${sweep.done} of ${sweep.total}…` : `Check every animation on ${name}`}</button>
              {sweep && !sweep.running && (sweep.bad.length === 0
                ? <p style={{ color: 'var(--ok)', fontSize: 13.5 }}>All {anims.length} poses and animations pass the pose check, both ways round{walk ? ', walking' : ''}{carry ? ', carrying' : ''}.</p>
                : (
                  <ul className="anim-problems">
                    {sweep.bad.map((b, i) => (
                      <li key={i}><button type="button" className="btn ghost sm" onClick={() => { setAnim(b.anim); setFacing(b.facing === 'facing right' ? 'right' : 'left'); setTimeout(() => seek(b.first.t), 0); }}>
                        <b>{label(b.anim)}</b> {b.facing}: {b.n} frame{b.n === 1 ? '' : 's'} ({b.first.problems[0]} at {b.first.t.toFixed(2)}s)
                      </button></li>
                    ))}
                  </ul>
                ))}
            </div>
          </div>
        )}
    </section>
  );
}
