import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
// @ts-ignore - CSS import is side-effect only
import './globals.css';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { AuthProvider } from '@/context/auth-context';
import { AuthModal } from '@/components/forms/auth-modal';

import { ThemeProvider } from '@/context/theme-context';
import { ToastProvider } from '@/components/ui/toast';
import { WidgetProvider } from '@/context/widget-context';
import { FavoritesProvider } from '@/context/favorites-context';
import Script from 'next/script';
import { SITE_URL } from '@/lib/site-config';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'StudRoom — Ton logement étudiant à Selouane / Nador',
  description: 'StudRoom est la marque de logement étudiant au Maroc. Des studios et appartements meublés, ultra-connectés, proches de FSAN, FSJPN, FEGN, FLLAN, EST et ISTA Selouane.',
  keywords: [
    'logement étudiant Nador',
    'logement étudiant Selouane',
    'chambre étudiant Selouane',
    'appartement meublé Al Omrane',
    'FSAN Selouane logement',
    'FEGN Nador logement',
    'FSJPN Nador logement',
    'FLLAN Nador logement',
    'EST Nador logement',
    'StudRoom Maroc',
  ],
  icons: {
    icon: '/images/StudRoom_icon.png',
    shortcut: '/images/StudRoom_icon.png',
    apple: '/images/StudRoom_icon.png',
  },
  openGraph: {
    title: 'StudRoom — Student living, made simple.',
    description: 'Logements étudiants meublés et ultra-connectés à Selouane / Nador.',
    url: SITE_URL,
    siteName: 'StudRoom',
    images: [
      {
        url: '/images/logo_StudRoom1.png',
        width: 800,
        height: 600,
        alt: 'StudRoom Logo',
      },
    ],
    locale: 'fr_MA',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" suppressHydrationWarning className={`scroll-smooth ${plusJakartaSans.variable}`}>
      <head>
        <Script id="theme-init" strategy="beforeInteractive" dangerouslySetInnerHTML={{
          __html: `try{var t=localStorage.getItem('studroom-theme'),d=window.matchMedia('(prefers-color-scheme:dark)').matches;if(t==='dark'||(!t&&d)||(t==='system'&&d)){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}else{document.documentElement.classList.remove('dark');document.documentElement.style.colorScheme='light';}}catch(e){}`
        }} />
      </head>
      <body className="font-sans bg-surface-light dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col min-h-screen antialiased selection:bg-primary-600 selection:text-white">
        <ThemeProvider>
          <WidgetProvider>
            <ToastProvider>
              <AuthProvider>
                <FavoritesProvider>
                  <Header />
                  <main className="flex-grow">{children}</main>
                  <Footer />
                  <AuthModal />
                </FavoritesProvider>
              </AuthProvider>
            </ToastProvider>
          </WidgetProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
