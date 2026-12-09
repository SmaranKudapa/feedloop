import type { Metadata } from 'next';
import Link from 'next/link';
import { CHANNEL_URL, CONTACT_EMAIL, PublicPage } from '@/components/public-page';

export const metadata: Metadata = {
  title: 'Feedloop',
  description: 'Feedloop makes and posts short videos for a small set of channels run by one creator.',
};

export default function About() {
  return (
    <PublicPage>
      <h1>Feedloop makes and posts short videos for one creator’s channels</h1>
      <p className="lede">
        Each channel has its own style and rules. Today they include Fun Sims (short 2D physics simulations),
        Math War (math-themed ball battles), Crush Labs (satisfying crushing simulations) and Guru Tales (stories).
        No real people appear in the videos.
      </p>

      <h2>What Feedloop is</h2>
      <p>
        Feedloop is the private software that produces these channels. For each one it plans videos, renders them,
        checks the result for quality, and schedules them on that channel. The videos are generated
        with the help of AI and rendered by computer; no real people appear in them.
      </p>

      <h2>How Feedloop uses YouTube</h2>
      <p>
        Feedloop connects only to the owner’s own YouTube channels, through Google sign-in. It uses that
        access for two things:
      </p>
      <ul>
        <li>uploading and scheduling videos to the owner’s channels, and</li>
        <li>reading view, like and subscriber counts for the owner’s own channel and videos, so it can learn which kinds of video do well.</li>
      </ul>
      <p>
        It is not a public app. Nobody else can sign in, and it never reads anything about the people who watch
        the videos. The details are in the <Link href="/privacy">privacy policy</Link>.
      </p>

      <h2>Who runs it</h2>
      <p>
        Feedloop and its channels are run by Smaran, an independent creator. Questions, takedown requests or anything
        else: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <p className="public-cta">
        <a className="btn primary" href={CHANNEL_URL}>Watch Fun Sims on YouTube</a>
      </p>
    </PublicPage>
  );
}
