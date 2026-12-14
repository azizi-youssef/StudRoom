import { CorsOptions } from 'cors';
import { env } from './env';

/**
 * CORS configuration.
 * Only the real frontend URL is allowed — never use '*' for production APIs.
 */
/** Origines navigateur autorisées (CORS + garde CSRF). */
export function getAllowedOrigins(): string[] {
  return [env.FRONTEND_URL, ...env.CORS_EXTRA_ORIGINS];
}

export const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    // Pas d'en-tête Origin = requête non-navigateur ou same-origin : CORS ne s'applique pas.

    const allowed = getAllowedOrigins();
    if (!origin || allowed.includes(origin)) {
      callback(null, true);
    } else {
      // Refus par omission des en-têtes CORS (le navigateur bloque la lecture de la réponse).
      // Lever une erreur ici produisait un HTTP 500 ; les mutations sont refusées en 403 par csrfOriginGuard.
      callback(null, false);
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
};
