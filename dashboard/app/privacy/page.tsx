import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT_EMAIL, PublicPage } from '@/components/public-page';

export const metadata: Metadata = {
  title: 'Privacy policy · Feedloop',
  description: 'How Feedloop handles data, including Google and YouTube data.',
};

const UPDATED = 'December 6, 2026';

export default function Privacy() {
  return (
    <PublicPage>
      <h1>Privacy policy</h1>
      <p className="faint">Last updated {UPDATED}</p>

      <p className="lede">
        Feedloop is private software that makes the Fun Sims videos and posts them to the channel owner’s own
        accounts. This policy explains what data it touches, why, and how to remove it. Feedloop is operated by
        Smaran (“we”). Contact: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>Who this applies to</h2>
      <p>
        Only the channel owner can sign in to Feedloop or connect an account to it. Feedloop does not offer
        accounts to the public. If you only watch Fun Sims videos, Feedloop collects nothing about you: viewing,
        liking and commenting happen on YouTube and are covered by{' '}
        <a href="https://policies.google.com/privacy">Google’s privacy policy</a>.
      </p>

      <h2>Google and YouTube data we access</h2>
      <p>When the owner connects their YouTube channel with Google sign-in, Feedloop asks for two permissions:</p>
      <ul>
        <li>
          <strong>Manage your YouTube videos</strong> (<code>youtube.upload</code>): used only to upload Fun Sims
          videos to the owner’s channel and set their title, description, privacy status and publish time.
        </li>
        <li>
          <strong>View your YouTube account</strong> (<code>youtube.readonly</code>): used only to read the owner’s
          channel name and ID, the channel’s subscriber and view counts, and the view, like and comment counts of the
          videos Feedloop uploaded. These numbers help Feedloop decide which kinds of video to make next.
        </li>
      </ul>
      <p>
        Feedloop does not read comments, messages, watch history, subscriber identities or any other information
        about viewers, and it does not access any YouTube channel other than the owner’s.
      </p>

      <h2>What we store</h2>
      <ul>
        <li>The OAuth access and refresh tokens Google issues, so Feedloop can post on schedule without signing in each time.</li>
        <li>The connected channel’s name and ID.</li>
        <li>Statistics for the owner’s channel and for the videos Feedloop posted (counts only).</li>
        <li>The videos Feedloop rendered, their titles and descriptions, and their YouTube video IDs.</li>
      </ul>
      <p>
        This data is kept in our database and file storage (Supabase) and used by our software, which runs on
        Vercel and GitHub Actions. Tokens are readable only by Feedloop’s server-side code and are never shown in
        a browser or sent anywhere except to Google.
      </p>

      <h2>How we use and share it</h2>
      <p>
        We use this data only to run Feedloop for the channel owner: to publish videos and to measure how they
        perform. We do not sell it, rent it, use it for advertising, or share it with anyone, except the service
        providers listed above that store and process it on our behalf, or where the law requires it.
      </p>
      <p>
        Feedloop uses an AI model to write video plans and review rendered videos. Only video plans, rendered
        frames and the aggregate statistics described above are given to it. Google user data is not used to
        train any AI or machine learning model.
      </p>

      <h2>Google API Services User Data Policy</h2>
      <p>
        Feedloop’s use and transfer to any other app of information received from Google APIs will adhere to the{' '}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>,
        including the Limited Use requirements.
      </p>

      <h2>YouTube API Services</h2>
      <p>
        Feedloop uses YouTube API Services. By connecting a YouTube channel to Feedloop you agree to be bound by
        the <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>. Google’s handling of your data
        is described in the <a href="https://policies.google.com/privacy">Google Privacy Policy</a>.
      </p>
      <p>
        Feedloop does not place cookies or similar tracking on viewers’ devices. The only cookie it sets is a
        sign-in cookie for the owner’s private dashboard.
      </p>

      <h2>Keeping and deleting data</h2>
      <ul>
        <li>Tokens are kept while the channel is connected. Pressing <em>Disconnect</em> in Feedloop deletes the stored tokens and channel details immediately.</li>
        <li>Statistics and video records are kept while the channel uses Feedloop, so it can show growth over time. They are deleted within 30 days of a deletion request.</li>
        <li>
          You can revoke Feedloop’s access at any time from your Google Account at{' '}
          <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>. Feedloop then
          stops being able to read or post anything.
        </li>
        <li>To ask for all data to be deleted, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We act on requests within 30 days.</li>
      </ul>

      <h2>Security</h2>
      <p>
        Data is sent only over encrypted connections (HTTPS), and the database and tokens are reachable only with
        server-side keys. The dashboard is protected by a password.
      </p>

      <h2>Children</h2>
      <p>Feedloop is not directed at children and does not knowingly collect any personal information from them.</p>

      <h2>Changes</h2>
      <p>
        If this policy changes, the new version will be posted here with a new date. See also our{' '}
        <Link href="/terms">terms of service</Link>.
      </p>

      <h2>Contact</h2>
      <p>Questions or requests: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </PublicPage>
  );
}
