import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Feedloop',
  description: 'Control room for your autonomous content channels',
  icons: { icon: '/icon.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
