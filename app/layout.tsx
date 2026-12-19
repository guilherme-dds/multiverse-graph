import type { Metadata, Viewport } from 'next';
import { Bangers, Barlow, Barlow_Condensed } from 'next/font/google';
import './globals.css';

const bangers = Bangers({ weight: '400', subsets: ['latin'], variable: '--font-bangers' });
const barlow = Barlow({ weight: ['400', '600', '700'], subsets: ['latin'], variable: '--font-barlow' });
const barlowCondensed = Barlow_Condensed({ weight: ['600', '700'], subsets: ['latin'], variable: '--font-barlow-condensed' });

export const metadata: Metadata = {
  title: 'Grafo do Multiverso',
  description: 'Os heróis do MCU ligados pelos filmes em que aparecem juntos. Clique num personagem e veja com quem ele mais contracenou.',
  icons: { icon: '/logo.svg' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#e3262f',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${bangers.variable} ${barlow.variable} ${barlowCondensed.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
