import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PICCO — Connect, create, discover',
  description: 'A place to share moments, ideas, stories and what matters.',
  applicationName: 'PICCO',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
