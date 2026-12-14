'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart, Search } from 'lucide-react';
import { PropertyDetail } from '@/shared/types';
import { clientPropertyService } from '@/client/services/property.service';
import { useFavorites } from '@/context/favorites-context';
import { PropertyCard } from '@/components/properties/property-card';
import { PropertyCardSkeleton } from '@/components/properties/property-card-skeleton';
import { Button } from '@/components/ui/button';

export default function FavorisPage() {
  const { favorites, ready } = useFavorites();
  const [properties, setProperties] = useState<PropertyDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (favorites.length === 0) {
      setProperties([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(false);
    Promise.allSettled(favorites.map((slug) => clientPropertyService.getPropertyBySlug(slug)))
      .then((results) => {
        if (cancelled) return;
        const found = results.flatMap((r) => (r.status === 'fulfilled' && r.value?.data ? [r.value.data] : []));
        setProperties(found);
        // Échec total (réseau) ≠ « plus disponible » : on le distingue
        setError(found.length === 0 && results.every((r) => r.status === 'rejected'));
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [favorites, ready]);

  const showSkeleton = !ready || loading;

  return (
    <div className="min-h-screen bg-surface-light pb-16 pt-24 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          Mes favoris
        </h1>
        <p className="mt-1.5 max-w-xl text-sm text-slate-600 dark:text-slate-400">
          Enregistrés sur cet appareil. Comparez prix, distance au campus et disponibilité avant de demander une visite.
        </p>

        <div className="mt-8" aria-live="polite">
          {showSkeleton ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <PropertyCardSkeleton key={i} />
              ))}
            </div>
          ) : error ? (
            <EmptyState
              title="Impossible de charger vos favoris"
              text="Vérifiez votre connexion puis réessayez. Vos favoris n'ont pas été supprimés."
              action={<Button onClick={() => window.location.reload()}>Réessayer</Button>}
            />
          ) : properties.length === 0 ? (
            <EmptyState
              title="Aucun favori pour le moment"
              text="Appuyez sur le cœur d'une annonce pour la retrouver ici et comparer vos options."
              action={
                <Link href="/logements">
                  <Button className="gap-2">
                    <Search className="h-4 w-4" aria-hidden="true" />
                    Parcourir les logements
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {properties.map((p) => (
                <PropertyCard key={p.id} property={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyState({ title, text, action }: { title: string; text: string; action: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800">
        <Heart className="h-7 w-7" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">{text}</p>
      <div className="mt-2">{action}</div>
    </div>
  );
}
