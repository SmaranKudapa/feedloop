import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT_EMAIL, PublicPage } from '@/components/public-page';

export const metadata: Metadata = { title: 'Terms of service · Feedloop' };

export default function Terms() {
  return (
    <PublicPage>
      <h1>Terms of service</h1>
      <p className="faint">Last updated December 6, 2026</p>
      <p className="lede">
        Feedloop is private software, operated by Smaran, that makes and posts Fun Sims videos to the operator’s own
        channels. It is not offered to the public.
      </p>
      <h2>Use</h2>
      <p>
        Only the operator may sign in to Feedloop or connect accounts to it. Anyone who connects a YouTube channel
        agrees to the <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a> and to
        Feedloop’s <Link href="/privacy">privacy policy</Link>.
      </p>
      <h2>Content</h2>
      <p>
        Fun Sims videos are generated with the help of AI and rendered by computer. Statistics shown in videos come
        from public sources and may be simplified. Videos are for entertainment.
      </p>
      <h2>No warranty</h2>
      <p>Feedloop and its videos are provided as is, without warranties of any kind.</p>
      <h2>Contact</h2>
      <p>Questions, corrections or takedown requests: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </PublicPage>
  );
}
