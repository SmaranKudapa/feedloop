'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon, type IconName } from './icons';

/** Which way the next page comes in from: the side you moved towards (set on tap, used when the page changes). */
let heading = 0;
const steer = (way: number) => { heading = way; };

/** On every page change: sets the side it comes in from and starts at the top. Back and forward keep their place. */
function useArrival(path: string) {
  const was = useRef(path), history = useRef(false);
  useEffect(() => {
    const back = () => { history.current = true; };
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, []);
  useLayoutEffect(() => {
    if (was.current === path) return;
    was.current = path;
    const root = document.documentElement;
    if (heading && !history.current) root.dataset.way = heading > 0 ? 'next' : 'prev'; else delete root.dataset.way;
    if (!history.current && !location.hash) window.scrollTo(0, 0);
    heading = 0; history.current = false;
  }, [path]);
}

/** Every channel is one tap away: home, each channel's face, growth, overseers, usage. */
export function ChannelSwitcher({ channels, waiting = 0 }: { waiting?: number; channels: { id: string; name: string; theme: React.CSSProperties; face: React.ReactNode }[] }) {
  const path = usePathname();
  const strip = useRef<HTMLElement>(null);
  useArrival(path);
  useEffect(() => center(strip.current), [path]);
  const now = channels.findIndex((c) => path.startsWith(`/channels/${c.id}`));
  return (
    <nav className="switcher" aria-label="Channels" ref={strip}>
      {channels.map((c, i) => {
        const on = i === now;
        return (
          <Link key={c.id} href={`/channels/${c.id}`} className="face" style={c.theme} onNavigate={() => steer(now < 0 ? 0 : i - now)} aria-label={c.name} title={c.name} aria-current={on ? 'page' : undefined}>
            <span className="face-pic">{c.face}</span><span className="face-name" aria-hidden="true"><span>{c.name}</span></span>
          </Link>
        );
      })}
      <Link href="/growth" className="iconbtn" aria-label="Growth, all channels" title="Growth" aria-current={path === '/growth' ? 'page' : undefined}><Icon name="growth" /></Link>
      <Link href="/overseers" className="iconbtn seer" aria-label={waiting ? `Overseers, ${waiting} waiting for you` : 'Overseers'} title="Overseers" aria-current={path === '/overseers' ? 'page' : undefined}><Icon name="eye" />{waiting > 0 && <i className="seer-dot" aria-hidden="true" />}</Link>
      <Link href="/costs" className="iconbtn" aria-label="Usage" title="Usage" aria-current={path === '/costs' ? 'page' : undefined}><Icon name="usage" /></Link>
    </nav>
  );
}

/** Slides a strip sideways (never the page) so its current item is in view. */
function center(el: HTMLElement | null) {
  const on = el?.querySelector<HTMLElement>('[aria-current="page"]');
  if (!el || !on) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
}

type Tab = [href: string, label: string, icon: IconName];
const MAIN: Tab[] = [['', 'HQ', 'hq'], ['/queue', 'Queue', 'queue'], ['/videos', 'Videos', 'videos'], ['/strategy', 'Strategy', 'strategy']];
const REST: Tab[] = [['/growth', 'Growth', 'growth'], ['/characters', 'Characters', 'characters'], ['/activity', 'Activity', 'activity'], ['/updates', 'Updates', 'updates'], ['/costs', 'Usage', 'usage'], ['/references', 'References', 'references'], ['/accounts', 'Accounts', 'accounts'], ['/settings', 'Settings', 'settings']];

/** A channel's sections. Wide screens: one strip. Phones: a bar at the thumb, with the rest in a sheet. */
export function Tabs({ base }: { base: string }) {
  const path = usePathname();
  // move the marker on tap, before the page has loaded
  const [going, setGoing] = useState<string | null>(null);
  useEffect(() => setGoing(null), [path]);
  const here = going ?? path;
  const all = [...MAIN, ...REST];
  const strip = useRef<HTMLElement>(null);
  const [mark, setMark] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const el = strip.current;
    if (!el) return;
    const place = () => { const on = el.querySelector<HTMLElement>('[aria-current="page"]'); if (on?.offsetWidth) setMark({ x: on.offsetLeft, w: on.offsetWidth }); };
    place();
    center(el);
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [here]);
  const sheet = useRef<HTMLDivElement>(null);
  const inMore = REST.find(([href]) => here === base + href);
  const slot = inMore ? 4 : Math.max(0, MAIN.findIndex(([href]) => here === base + href));
  const link = ([href, label, icon]: Tab, extra?: () => void) => (
    <Link key={label} href={base + href} aria-current={here === base + href ? 'page' : undefined} onNavigate={() => { steer(all.findIndex((t) => t[0] === href) - all.findIndex((t) => base + t[0] === here)); setGoing(base + href); extra?.(); }}>
      <Icon name={icon} /><span>{label}</span>
    </Link>
  );
  return (
    <>
      <nav className="tabs" aria-label="Channel sections" ref={strip}>
        {mark && <i className="tab-mark" aria-hidden="true" style={{ width: mark.w, transform: `translateX(${mark.x}px)` }} />}
        {all.map((t) => link(t))}
      </nav>
      <nav className="dock" aria-label="Channel sections" style={{ '--slot': slot } as React.CSSProperties}>
        <i className="dock-mark" aria-hidden="true" />
        {MAIN.map((t) => link(t))}
        <button type="button" popoverTarget="more-tabs" className={inMore ? 'on' : ''} aria-label={inMore ? `${inMore[1]}, more sections` : 'More sections'}>
          <Icon name={inMore ? inMore[2] : 'more'} /><span>{inMore ? inMore[1] : 'More'}</span>
        </button>
      </nav>
      <div id="more-tabs" popover="auto" className="sheet more" ref={sheet}>
        <nav aria-label="More sections">{REST.map((t) => link(t, () => sheet.current?.hidePopover()))}</nav>
      </div>
    </>
  );
}

/** The channel's colour block: everything on HQ, just the name on the other tabs. */
export function HeroShell({ base, top, children }: { base: string; top: React.ReactNode; children: React.ReactNode }) {
  const mini = usePathname() !== base;
  return (
    <header className={`hero ${mini ? 'mini' : ''}`}>
      <span className="drift" aria-hidden="true"><i /><i /><i /></span>
      {top}
      <div className="hero-more" inert={mini}><div>{children}</div></div>
    </header>
  );
}
