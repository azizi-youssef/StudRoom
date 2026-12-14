import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Mes favoris — StudRoom',
  description: 'Retrouvez les logements étudiants que vous avez enregistrés pour les comparer.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
