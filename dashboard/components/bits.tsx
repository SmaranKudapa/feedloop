import type { PostStatus } from '@/lib/types';

export function Logo({ size = 22 }: { size?: number }) {
  // the feedback loop: an open ring with an arrowhead, and the signal dot riding it
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" fill="none" stroke="var(--chalk)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M17.6 2.8v4.1h-4.1" fill="none" stroke="var(--chalk)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3" fill="var(--ball)" />
    </svg>
  );
}

const STATUS: Record<PostStatus, { label: string; cls: string }> = {
  queued: { label: 'Queued', cls: '' },
  ideating: { label: 'Ideating', cls: 'live' },
  rendering: { label: 'Rendering', cls: 'live' },
  awaiting_approval: { label: 'Needs your OK', cls: 'wait' },
  scheduled: { label: 'Scheduled', cls: '' },
  publishing: { label: 'Publishing', cls: 'live' },
  published: { label: 'Published', cls: 'done' },
  failed: { label: 'Failed', cls: 'bad' },
  rejected: { label: 'Rejected', cls: '' },
};

export function StatusTag({ status }: { status: PostStatus }) {
  const s = STATUS[status];
  return <span className={`tag ${s.cls}`}>{s.label}</span>;
}

export const PLATFORM_COLOR = { youtube: 'var(--youtube)', tiktok: 'var(--tiktok)', instagram: 'var(--instagram)' } as const;
