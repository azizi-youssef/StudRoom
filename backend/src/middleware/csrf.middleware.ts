import { Request, Response, NextFunction } from 'express';
import { getAllowedOrigins } from '../config/cors';
import { AUTH_COOKIE_NAME } from '../controllers/auth.controller';
import { AppError } from '../lib/response';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/**
 * Défense CSRF par vérification d'origine (en complément de SameSite=Lax, jamais seul).
 *
 * Pour toute requête qui modifie l'état :
 *  - en-tête Origin présent  → doit appartenir à la liste blanche ;
 *  - sinon Referer présent   → son origine doit appartenir à la liste blanche ;
 *  - ni l'un ni l'autre      → refusé si la requête porte le cookie de session
 *    (un navigateur envoie toujours Origin sur un POST ; les clients API utilisent Bearer).
 */
export function csrfOriginGuard(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) return next();

  const allowed = getAllowedOrigins();
  const origin = req.headers.origin;
  const referer = req.headers.referer;

  const candidate = origin ?? (referer ? originOf(referer) : undefined);

  if (candidate) {
    if (allowed.includes(candidate)) return next();
    return next(new AppError(403, 'FORBIDDEN', 'Origine de la requête non autorisée.'));
  }

  const hasSessionCookie = Boolean(req.signedCookies?.[AUTH_COOKIE_NAME] || req.cookies?.[AUTH_COOKIE_NAME]);
  if (hasSessionCookie) {
    return next(new AppError(403, 'FORBIDDEN', "Origine de la requête absente : refus par mesure de protection CSRF."));
  }
  next();
}
