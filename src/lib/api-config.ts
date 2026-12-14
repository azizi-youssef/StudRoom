/**
 * Configuration unique de l'URL de l'API.
 *
 * Deux topologies sont supportées :
 *  1. Rewrite same-origin (recommandé en production) :
 *       BACKEND_URL=https://api.exemple.com     (lu par next.config.mjs et par le rendu serveur)
 *       NEXT_PUBLIC_API_URL non défini  → le navigateur appelle `/api/v1` (même origine)
 *  2. API sur un autre domaine :
 *       NEXT_PUBLIC_API_URL=https://api.exemple.com/api/v1
 *
 * `localhost` n'est JAMAIS utilisé comme repli en production : le build est refusé
 * par next.config.mjs si aucune des deux variables n'est définie.
 */

const DEV_API_URL = 'http://localhost:4000/api/v1';
const RELATIVE_API_URL = '/api/v1';

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

/** URL de base de l'API (absolue côté serveur, éventuellement relative côté navigateur). */
export function getApiBaseUrl(): string {
  const isServer = typeof window === 'undefined';

  // Rendu serveur : un fetch Node exige une URL absolue → on vise directement le backend.
  if (isServer && process.env.BACKEND_URL) {
    return `${trimTrailingSlash(process.env.BACKEND_URL)}/api/v1`;
  }

  const configured = process.env.NEXT_PUBLIC_API_URL;
  if (configured) return trimTrailingSlash(configured);

  // Sans configuration : même origine en production, backend local en développement uniquement.
  return process.env.NODE_ENV === 'production' ? RELATIVE_API_URL : DEV_API_URL;
}

/** Construit une URL absolue (nécessaire pour `new URL`) à partir d'un chemin d'endpoint. */
export function buildApiUrl(endpoint: string): URL {
  const base = typeof window !== 'undefined' ? window.location.origin : undefined;
  return new URL(`${getApiBaseUrl()}${endpoint}`, base);
}
