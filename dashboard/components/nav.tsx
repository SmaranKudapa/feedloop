'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function ChannelSwitcher({ channels }: { channels: { id: string; name: string }[] }) {
  const path = usePathname();
  return (
    <nav className="switcher" aria-label="Channels">
      <Link href="/" aria-current={path === '/' ? 'page' : undefined}>All channels</Link>
      {channels.map((c) => (
        <Link key={c.id} href={`/channels/${c.id}`} aria-current={path.startsWith(`/channels/${c.id}`) ? 'page' : undefined}>{c.name}</Link>
      ))}
      <Link href="/costs" aria-current={path === '/costs' ? 'page' : undefined}>Costs</Link>
      <Link href="/channels/new" aria-current={path === '/channels/new' ? 'page' : undefined}>+ New</Link>
    </nav>
  );
}

export function Tabs({ base, needsOk }: { base: string; needsOk: number }) {
  const path = usePathname();
  const tabs: [string, string][] = [['', 'HQ'], ['/videos', 'Videos'], ['/queue', 'Queue'], ['/strategy', 'Strategy'], ['/growth', 'Growth'], ['/costs', 'Costs'], ['/references', 'References'], ['/accounts', 'Accounts'], ['/settings', 'Settings']];
  return (
    <nav className="tabs" aria-label="Channel sections">
      {tabs.map(([href, label]) => (
        <Link key={label} href={base + href} aria-current={path === base + href ? 'page' : undefined}>
          {label}
          {label === 'Queue' && needsOk > 0 && <span className="count" aria-label={`${needsOk} waiting for approval`}>{needsOk}</span>}
        </Link>
      ))}
    </nav>
  );
}
