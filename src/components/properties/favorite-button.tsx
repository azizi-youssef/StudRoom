'use client';

import React from 'react';
import { Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFavorites } from '@/context/favorites-context';
import { useToast } from '@/components/ui/toast';

interface FavoriteButtonProps {
  slug: string;
  title: string;
  className?: string;
}

/** Cible tactile 44px (WCAG 2.5.5), état annoncé via aria-pressed. */
export function FavoriteButton({ slug, title, className }: FavoriteButtonProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const toast = useToast();
  const active = isFavorite(slug);

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `Retirer ${title} des favoris` : `Ajouter ${title} aux favoris`}
      onClick={(e) => {
        // La carte peut être dans un lien : on évite la navigation
        e.preventDefault();
        e.stopPropagation();
        const added = toggleFavorite(slug);
        toast.success(added ? 'Ajouté aux favoris' : 'Retiré des favoris', undefined, 2500);
      }}
      className={cn(
        'inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-sm backdrop-blur transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 dark:bg-slate-900/95 dark:text-slate-200',
        className
      )}
    >
      <Heart
        className={cn('h-5 w-5 transition-colors', active ? 'fill-rose-500 text-rose-500' : 'text-slate-600 dark:text-slate-300')}
        aria-hidden="true"
      />
    </button>
  );
}
