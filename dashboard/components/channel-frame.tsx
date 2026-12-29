'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { createContext, Suspense, use, useContext, ViewTransition } from 'react';
import { ChannelAvatar, Mascot } from '@/components/avatars';
import { Delta, ModeFace, PlatformDots } from '@/components/game';
import { Icon } from '@/components/icons';
import { HeroShell, Tabs } from '@/components/nav';
import { RetireButton } from '@/components/client';
import { Fold, Roll } from '@/components/ui';
import { compact } from '@/lib/format';
import { themeOf } from '@/lib/theme';
import type { Brand, Platform } from '@/lib/types';

/** What the dashboard already knows about every channel, so a tapped channel opens at once, before the server answers. */
export interface Known {
  id: string; name: string; brand: Brand; paused: boolean; retired: boolean; autopilot: boolean;
  followers: number; delta: number; views7d: number; published: number; platforms: Platform[];
  streak: React.ReactNode; fresh: React.ReactNode;
}
export interface Overview { channels: Known[]; health: React.ReactNode }

const Ctx = createContext<Promise<Overview> | null>(null);
export function OverviewProvider({ value, children }: { value: Promise<Overview>; children: React.ReactNode }) {
  return <Ctx value={value}>{children}</Ctx>;
}
const useOverview = () => use(useContext(Ctx)!);

/** The card on Home and the block on the channel's page are the same thing to the eye: one grows into the other. */
function Same({ id, children }: { id: string; children: React.ReactNode }) {
  return <ViewTransition name={`channel-${id}`} share={{ open: 'morph', default: 'none' }} default="none">{children}</ViewTransition>;
}

function Numbers({ c }: { c: Known }) {
  return (
    <div className="big3">
      <div><b><Roll value={compact(c.views7d)} /></b><span>views 7d</span></div>
      <div><b><Roll value={compact(c.followers)} /></b><span>followers <Delta n={c.delta} /></span></div>
      <div><b><Roll value={compact(c.published)} /></b><span>videos</span></div>
    </div>
  );
}

/** A channel's page around its sections. Name, face, colours and numbers are there on tap; `more` streams in. */
export function ChannelFrame({ more, children }: { more: React.ReactNode; children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const c = useOverview().channels.find((x) => x.id === id);
  if (!c) return <>{more}{children}</>; // `more` answers with "not found"
  const base = `/channels/${id}`;
  return (
    // the channel's own colours theme its pages, so it's obvious whose channel this is
    <div style={themeOf(c.brand)} className="themed">
      <Same id={id}>
        <HeroShell base={base} top={
          <div className="hero-id">
            <span className="hero-face"><ChannelAvatar brand={c.brand} size={72} mood={c.delta > 0 ? 'cheer' : 'idle'} /></span>
            <h1>{c.name}</h1>
            {c.streak}
          </div>
        }>
          <Numbers c={c} />
          <Suspense fallback={<div className="hero-wait" />}>{more}</Suspense>
        </HeroShell>
      </Same>
      <Tabs base={base} />
      <div className="page">{children}</div>
    </div>
  );
}

/** Home: the totals, system health and a card per channel. */
export function ChannelCards() {
  const { channels: all, health } = useOverview(), channels = all.filter((c) => !c.retired), retired = all.filter((c) => c.retired);
  if (!all.length) {
    return (
      <div className="panel empty">
        <Mascot size={96} />
        <h1>Start your first channel</h1>
        <Link href="/channels/new" className="btn primary">Create a channel</Link>
      </div>
    );
  }
  const sum = (f: (c: Known) => number) => channels.reduce((s, c) => s + f(c), 0);
  return (
    <>
      <div className="total">
        <p><b><Roll value={compact(sum((c) => c.views7d))} /></b><span>views this week</span></p>
        <p><b><Roll value={compact(sum((c) => c.followers))} /></b><span>followers <Delta n={sum((c) => c.delta)} /></span></p>
      </div>
      {health}
      <div className="roster-cards">
        {channels.map((c, i) => (
          <Same key={c.id} id={c.id}>
            <Link href={`/channels/${c.id}`} transitionTypes={['open']} className={`pcard ${c.paused ? 'off' : ''}`} style={{ ...themeOf(c.brand), '--i': i } as React.CSSProperties}>
              <div className="pcard-id">
                <ModeFace paused={c.paused} autopilot={c.autopilot}><ChannelAvatar brand={c.brand} size={56} mood={c.delta > 0 ? 'cheer' : 'idle'} /></ModeFace>
                <h2>{c.name}</h2>
                {c.streak}
              </div>
              <Numbers c={c} />
              <div className="pcard-foot"><PlatformDots platforms={c.platforms} />{c.fresh}</div>
            </Link>
          </Same>
        ))}
        <Link href="/channels/new" className="pcard new"><Icon name="plus" size={30} /><span>New channel</span></Link>
      </div>
      {retired.length > 0 && (
        <Fold title="Retired" icon="archive" meta={retired.length}>
          <ul className="retired">
            {retired.map((c) => (
              <li key={c.id}>
                <Link href={`/channels/${c.id}`} className="ret"><span className="ret-face"><ChannelAvatar brand={c.brand} size={40} /></span><b>{c.name}</b><span className="faint num">{compact(c.published)} videos</span></Link>
                <RetireButton channelId={c.id} retired />
              </li>
            ))}
          </ul>
        </Fold>
      )}
    </>
  );
}
