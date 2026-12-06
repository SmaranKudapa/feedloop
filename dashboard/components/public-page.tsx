import Link from 'next/link';
import { Logo } from '@/components/bits';

// Shared frame for the public pages (homepage, privacy, terms). These sit outside
// the dashboard password so Google's OAuth review and viewers can read them.
export const CONTACT_EMAIL = 'fun0sims@gmail.com';
export const CHANNEL_URL = 'https://www.youtube.com/@FunSimsShorts';

export function PublicPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="public">
      <header className="public-head">
        <Link href="/about" className="brand"><Logo size={24} /> Feedloop</Link>
        <nav aria-label="Site">
          <Link href="/about">Home</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
      </header>
      <main className="public-main">{children}</main>
      <footer className="public-foot muted">
        <p>Feedloop · Fun Sims · Contact <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
        <p><Link href="/privacy">Privacy policy</Link> · <Link href="/terms">Terms of service</Link></p>
      </footer>
    </div>
  );
}
