import dotenv from 'dotenv';
import path from 'path';

// Load .env from backend directory
dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

function getEnv(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (value === undefined) {
    throw new Error(`[ENV] Missing required environment variable: ${key}`);
  }
  return value;
}

function getEnvRequired(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(
      `[ENV] Required environment variable "${key}" is not set. ` +
      'Please copy .env.example to .env and fill in the values.'
    );
  }
  return value;
}

const isDev = (process.env.NODE_ENV ?? 'development') === 'development';
const isProd = process.env.NODE_ENV === 'production';
// Jest définit NODE_ENV=test : secrets factices autorisés uniquement dans ce cas (jamais en production/staging)
const usesDevSecrets = isDev || process.env.NODE_ENV === 'test';

if (!process.env.NODE_ENV) {
  console.warn("[ENV] NODE_ENV n'est pas défini : mode 'development' appliqué. Définissez NODE_ENV=production en déploiement.");
}

function normalizeOrigin(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed;
  }
}

function parseCookieSameSite(raw: string | undefined): 'lax' | 'strict' | 'none' {
  const value = raw?.trim().toLowerCase();
  if (!value || value === 'lax') return 'lax';
  if (value === 'strict') return 'strict';
  if (value === 'none') return 'none';
  throw new Error(`[ENV] COOKIE_SAMESITE invalide ("${raw}"). Valeurs autorisées : lax, strict, none.`);
}

function parseTrustProxy(raw: string | undefined, isProduction: boolean): boolean | number | string {
  const value = raw?.trim();
  if (!value) {
    if (isProduction) {
      console.warn('[ENV] TRUST_PROXY non défini en production : 1 proxy de confiance par défaut. Vérifiez la topologie réelle (docs/DEPLOYMENT.md).');
      return 1;
    }
    return false;
  }
  if (value === 'true') {
    throw new Error('[ENV] TRUST_PROXY=true fait confiance à tout X-Forwarded-For (IP falsifiable). Indiquez un nombre de proxys ou des sous-réseaux.');
  }
  if (/^\d+$/.test(value)) return parseInt(value, 10);
  if (value === 'false') return false;
  return value;
}

const jwtSecret = usesDevSecrets
  ? getEnv('JWT_SECRET', 'studroom_dev_only_secret_change_in_prod')
  : getEnvRequired('JWT_SECRET');

const cookieSecret = usesDevSecrets
  ? getEnv('COOKIE_SECRET', 'studroom_cookie_dev_secret_change_in_prod')
  : getEnvRequired('COOKIE_SECRET');

if (isProd && jwtSecret === cookieSecret) {
  throw new Error('[ENV] COOKIE_SECRET doit être distinct de JWT_SECRET en production.');
}

export const env = {
  PORT: parseInt(getEnv('PORT', '4000'), 10),
  NODE_ENV: getEnv('NODE_ENV', 'development'),
  // Production : FRONTEND_URL obligatoire (pas de repli silencieux sur localhost pour la liste CORS / CSRF)
  FRONTEND_URL: normalizeOrigin(
    isProd
      ? getEnvRequired('FRONTEND_URL')
      : getEnv('FRONTEND_URL', 'http://localhost:3000')
  ),

  /**
   * Nombre de proxys de confiance devant l'API (ou liste de sous-réseaux, ex: "loopback,10.0.0.0/8").
   * Valeur trop faible : tous les visiteurs partagent l'IP du proxy. Trop élevée : X-Forwarded-For est falsifiable.
   * À vérifier sur l'infrastructure réelle (voir docs/DEPLOYMENT.md).
   */
  TRUST_PROXY: parseTrustProxy(process.env.TRUST_PROXY, isProd),

  // JWT — no fallback in production, must be explicitly set
  JWT_SECRET: jwtSecret,
  JWT_EXPIRES_IN: getEnv('JWT_EXPIRES_IN', '7d'),
  // Origines supplémentaires autorisées par CORS (séparées par des virgules)
  CORS_EXTRA_ORIGINS: getEnv('CORS_EXTRA_ORIGINS', '').split(',').map(normalizeOrigin).filter(Boolean),

  // Cookie signing secret & SameSite policy ('lax' for same-origin rewrite, 'none' for cross-domain API)
  COOKIE_SECRET: cookieSecret,
  COOKIE_SAMESITE: parseCookieSameSite(process.env.COOKIE_SAMESITE),

  // Supabase — requis en production pour éviter un démarrage silencieux sans base de données
  SUPABASE_URL: isProd ? getEnvRequired('SUPABASE_URL') : getEnv('SUPABASE_URL', ''),
  SUPABASE_ANON_KEY: getEnv('SUPABASE_ANON_KEY', getEnv('SUPABASE_KEY', '')),
  SUPABASE_SERVICE_ROLE_KEY: isProd
    ? (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || getEnvRequired('SUPABASE_SERVICE_ROLE_KEY'))
    : getEnv('SUPABASE_SERVICE_ROLE_KEY', getEnv('SUPABASE_SERVICE_KEY', '')),

  // Opt-in explicite pour accepter un login OAuth sans jeton vérifié (développement local uniquement)
  ALLOW_INSECURE_OAUTH: process.env.ALLOW_INSECURE_OAUTH === 'true',

  isDev: () => isDev,
  isProd: () => isProd,
  /** Les jeux de données en mémoire ne sont autorisés qu'en développement local et en test. */
  allowMockFallback: () => isDev || process.env.NODE_ENV === 'test',
};


