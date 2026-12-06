import type { Metadata } from 'next';
import Link from 'next/link';
import { CHANNEL_URL, CONTACT_EMAIL, PublicPage } from '@/components/public-page';

export const metadata: Metadata = {
  title: 'Feedloop · Fun Sims',
  description: 'Feedloop makes and posts Fun Sims, short 2D physics simulation videos.',
};

export default function About() {
  return (
    <PublicPage>
      <h1>Feedloop makes Fun Sims, short physics simulation videos</h1>
      <p className="lede">
        Fun Sims is a channel of short 2D simulations: marble races, country showdowns sized by real statistics,
        pieces filling a shape, and marbles bouncing down musical steps. Pip, the channel’s mascot, hosts every video.
      </p>

      <h2>What Feedloop is</h2>
      <p>
        Feedloop is the private software that produces the Fun Sims channel. It plans each video, renders it with a
        physics engine, checks the result for quality, and schedules it on the channel. The videos are generated
        with the help of AI and rendered by computer; no real people appear in them.
      </p>

      <h2>How Feedloop uses YouTube</h2>
      <p>
        Feedloop connects only to the channel owner’s own YouTube channel, through Google sign-in. It uses that
        access for two things:
      </p>
      <ul>
        <li>uploading and scheduling Fun Sims videos to the owner’s channel, and</li>
        <li>reading view, like and subscriber counts for the owner’s own channel and videos, so it can learn which kinds of video do well.</li>
      </ul>
      <p>
        It is not a public app. Nobody else can sign in, and it never reads anything about the people who watch
        the videos. The details are in the <Link href="/privacy">privacy policy</Link>.
      </p>

      <h2>Who runs it</h2>
      <p>
        Feedloop and Fun Sims are run by Smaran, an independent creator. Questions, takedown requests or anything
        else: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <p className="public-cta">
        <a className="btn primary" href={CHANNEL_URL}>Watch Fun Sims on YouTube</a>
      </p>
    </PublicPage>
  );
}
