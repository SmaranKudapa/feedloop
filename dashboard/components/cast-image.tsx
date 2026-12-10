'use client';

import { useState } from 'react';

/**
 * A character portrait that plays the character's little hover animation (an animated WebP drawn by the worker
 * next to the portrait). The animation is only downloaded the first time you hover or focus the card.
 */
export function CastImage({ src, anim, alt }: { src: string; anim: string | null; alt: string }) {
  const [want, setWant] = useState(false);
  const [ready, setReady] = useState(false);
  const [on, setOn] = useState(false);
  const start = () => { if (anim) { setWant(true); setOn(true); } };
  return (
    <div className="cast-img" onMouseEnter={start} onMouseLeave={() => setOn(false)} onFocus={start} onBlur={() => setOn(false)} tabIndex={anim ? 0 : undefined}>
      <img src={src} alt={alt} loading="lazy" style={{ opacity: on && ready ? 0 : 1 }} />
      {want && anim && <img src={anim} alt="" aria-hidden="true" onLoad={() => setReady(true)} className="cast-anim" style={{ opacity: on && ready ? 1 : 0 }} />}
    </div>
  );
}
