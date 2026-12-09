import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PICCO — Connect, create, discover',
  description: 'A place to share moments, ideas, stories and what matters.',
  applicationName: 'PICCO',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/picco-icon.svg', apple: '/picco-icon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#2864e8',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
