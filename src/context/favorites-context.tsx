'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'studroom-favorites';

interface FavoritesContextValue {
  /** Slugs des logements enregistrés par l'étudiant. */
  favorites: string[];
  isFavorite: (slug: string) => boolean;
  toggleFavorite: (slug: string) => boolean;
  /** false tant que le localStorage n'a pas été lu (évite un flash d'état vide). */
  ready: boolean;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

function readStorage(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Favoris persistés localement (aucune donnée envoyée au serveur).
 * Suffisant pour valider l'usage ; une synchronisation par compte pourra
 * être ajoutée côté API sans changer l'interface de ce contexte.
 */
export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setFavorites(readStorage());
    setReady(true);

    // Synchronise les onglets ouverts en parallèle
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setFavorites(readStorage());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const toggleFavorite = useCallback((slug: string) => {
    const current = readStorage();
    const adding = !current.includes(slug);
    const next = adding ? [...current, slug] : current.filter((s) => s !== slug);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* stockage indisponible (navigation privée) : l'état en mémoire reste cohérent */
    }
    setFavorites(next);
    return adding;
  }, []);

  const value = useMemo<FavoritesContextValue>(
    () => ({
      favorites,
      isFavorite: (slug) => favorites.includes(slug),
      toggleFavorite,
      ready,
    }),
    [favorites, toggleFavorite, ready]
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites(): FavoritesContextValue {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites doit être utilisé dans <FavoritesProvider>');
  return ctx;
}
