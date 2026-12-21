'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Icon } from './icons';

const FULL = 72; // how far the marble has to come down for letting go to refresh
const REST = 56; // where it spins while the page reloads

/** Pull down at the top of any page to refresh it, as in Chrome: a marble comes down with your finger, turns as you
 *  pull, and spins until the new data is in. Works in the Home Screen app too, where the browser has none of its own. */
export function PullToRefresh() {
  const router = useRouter();
  const ball = useRef<HTMLDivElement>(null);
  const [refreshing, start] = useTransition();
  const [held, setHeld] = useState(false); // keeps the spin visible for a moment when the reload is instant
  const busy = refreshing || held;
  const busyRef = useRef(false);
  useEffect(() => { busyRef.current = busy; if (!busy) ball.current?.style.setProperty('--y', '0px'); }, [busy]);

  useEffect(() => {
    let from: { x: number; y: number } | null = null, pulling = false, y = 0;
    const show = (v: number) => {
      y = v;
      const el = ball.current;
      if (!el) return;
      el.style.setProperty('--y', `${v}px`);
      el.style.setProperty('--turn', `${v * 3.2}deg`);
      el.classList.toggle('ready', v >= FULL);
    };
    const down = (e: TouchEvent) => {
      const t = e.target as Element;
      from = null; pulling = false;
      if (busyRef.current || e.touches.length !== 1 || window.scrollY > 0) return;
      if (t.closest('[popover], dialog, .dock, input, select, textarea, canvas')) return;
      // inside a box that is itself scrolled down, the pull belongs to that box
      for (let n: Element | null = t; n && n !== document.body; n = n.parentElement) if (n.scrollTop > 0) return;
      from = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const move = (e: TouchEvent) => {
      if (!from) return;
      if (e.touches.length !== 1) { cancel(); return; }
      const dx = e.touches[0].clientX - from.x, dy = e.touches[0].clientY - from.y;
      if (!pulling) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (dy <= 0 || Math.abs(dx) > dy || window.scrollY > 0) { from = null; return; } // a scroll or a sideways swipe
        pulling = true;
        const page = document.querySelector('.themed');
        if (page) for (const v of ['--field', '--field-ink']) ball.current?.style.setProperty(v, getComputedStyle(page).getPropertyValue(v));
        else for (const v of ['--field', '--field-ink']) ball.current?.style.removeProperty(v);
        ball.current?.classList.add('held');
      }
      if (e.cancelable) e.preventDefault(); // the page and the browser's own refresh stay out of it
      const pull = Math.max(0, dy - 8);
      show(110 * (1 - Math.exp(-pull / 130))); // gets heavier the further it goes
    };
    const cancel = () => { from = null; pulling = false; ball.current?.classList.remove('held', 'ready'); show(0); };
    const up = () => {
      if (!pulling) { from = null; return; }
      const go = y >= FULL;
      cancel();
      if (!go) return;
      show(REST);
      busyRef.current = true;
      setHeld(true);
      setTimeout(() => setHeld(false), 700);
      start(() => router.refresh());
    };
    document.addEventListener('touchstart', down, { passive: true });
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', up);
    document.addEventListener('touchcancel', cancel);
    return () => { document.removeEventListener('touchstart', down); document.removeEventListener('touchmove', move); document.removeEventListener('touchend', up); document.removeEventListener('touchcancel', cancel); };
  }, [router]);

  return <div ref={ball} className={`pull ${busy ? 'busy' : ''}`} role="status" aria-label={busy ? 'Refreshing' : undefined}><span><Icon name="sync" size={22} /></span></div>;
}
