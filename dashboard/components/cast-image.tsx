'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * A character portrait that comes alive: hovering plays the character's own little loop (an animated WebP drawn
 * by the worker next to the portrait), and clicking plays a one-off celebration (a jump, a laugh and a clap under
 * falling marigold petals, <key>-tap.webp). Animations are only downloaded the first time they're wanted.
 */
const TAP_MS = 2900; // the click animation's length (worker/src/render/story/portrait.ts, CLICK.secs)

export function CastImage({ src, anim, tap, alt }: { src: string; anim: string | null; tap: string | null; alt: string }) {
  const [want, setWant] = useState(false);
  const [ready, setReady] = useState(false);
  const [on, setOn] = useState(false);
  const [tapN, setTapN] = useState(0); // each click gets a fresh URL so the animation starts from its first frame
  const [tapReady, setTapReady] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const start = () => { if (anim) { setWant(true); setOn(true); } };
  const play = () => {
    if (!tap) return;
    setTapReady(false);
    setTapN((n) => n + 1);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setTapN(0), TAP_MS + 1500); // +time to download it the first time
  };
  const tapping = tapN > 0 && tapReady;
  const live = !!(anim || tap);
  return (
    <div
      className="cast-img" style={{ cursor: tap ? 'pointer' : undefined }}
      onMouseEnter={start} onMouseLeave={() => setOn(false)} onFocus={start} onBlur={() => setOn(false)}
      onClick={play} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(); } }}
      tabIndex={live ? 0 : undefined} role={tap ? 'button' : undefined} aria-label={tap ? `${alt}. Click for an animation` : undefined}
    >
      <img src={src} alt={alt} loading="lazy" style={{ opacity: tapping || (on && ready) ? 0 : 1 }} />
      {want && anim && <img src={anim} alt="" aria-hidden="true" onLoad={() => setReady(true)} className="cast-anim" style={{ opacity: !tapping && on && ready ? 1 : 0 }} />}
      {tapN > 0 && tap && (
        <img key={tapN} src={`${tap}${tap.includes('?') ? '&' : '?'}play=${tapN}`} alt="" aria-hidden="true" className="cast-anim"
          onLoad={() => { setTapReady(true); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setTapN(0), TAP_MS); }}
          style={{ opacity: tapping ? 1 : 0 }} />
      )}
    </div>
  );
}
