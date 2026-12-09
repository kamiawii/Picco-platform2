import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PICCO — Connect, create, discover',
  description: 'A place to share moments, ideas, stories and what matters.',
  applicationName: 'PICCO',
  manifest: '/manifest.webmanifest',
  themeColor: '#2864e8',
  icons: { icon: '/picco-icon.svg', apple: '/picco-icon.svg' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
