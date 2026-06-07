import './globals.css';
import type { Metadata } from 'next';
import { Fraunces, IBM_Plex_Sans } from 'next/font/google';
import { AuthProvider } from '@/lib/auth-context';
import { HeaderBar } from '@/components/HeaderBar';

const plex = IBM_Plex_Sans({ weight: ['400','500','600'], subsets: ['latin'], variable: '--font-plex' });
const fraunces = Fraunces({ weight: ['500','600'], subsets: ['latin'], variable: '--font-fraunces' });

export const metadata: Metadata = { title: 'HMS — Platform', description: 'Hospital Management SaaS' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plex.variable} ${fraunces.variable}`}>
      <body className="font-sans antialiased">
        <AuthProvider>
          <HeaderBar />
          <main className="mx-auto max-w-5xl px-6 py-10">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
