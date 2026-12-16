import type { Metadata } from 'next';
import './globals.css';
import { StaleDeployGuard } from '@/components/stale-deploy';

export const metadata: Metadata = {
  title: 'Feedloop',
  description: 'Control room for your autonomous content channels',
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
    // iOS ignores SVG icons; without this "Add to Home Screen" shows a plain letter
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StaleDeployGuard />
        {children}
      </body>
    </html>
  );
}
