/**
 * Validation de la configuration d'API en production.
 * Un build/démarrage de production sans cible d'API valide est REFUSÉ (jamais de repli silencieux sur localhost).
 *
 *  - BACKEND_URL           : URL du backend Express (rewrite same-origin `/api/v1/*`) — recommandé
 *  - NEXT_PUBLIC_API_URL   : URL absolue de l'API si le navigateur l'appelle directement
 *  - ALLOW_LOCAL_API=true  : autorise localhost même sur Vercel/CI (déconseillé)
 */
const isProduction = process.env.NODE_ENV === 'production';
// Validation stricte uniquement pour `next build` / `next start` (pas pour `next lint`, qui tourne aussi en NODE_ENV=production)
const isBuildOrStart = process.argv.some((arg) => arg === 'build' || arg === 'start');
const enforceApiConfig = isProduction && isBuildOrStart;
// localhost refusé sur Vercel, en CI, ou si STRICT_API_CONFIG=true (un build local avec .env.local reste possible)
const rejectLocalhost = Boolean(process.env.VERCEL || process.env.CI || process.env.STRICT_API_CONFIG === 'true');
const backendUrl = (process.env.BACKEND_URL || '').trim().replace(/\/+$/, '');
const publicApiUrl = (process.env.NEXT_PUBLIC_API_URL || '').trim();
const allowLocalApi = process.env.ALLOW_LOCAL_API === 'true';
const LOCAL_RE = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i;

function validateApiConfig() {
  const errors = [];
  if (!backendUrl && !publicApiUrl) {
    errors.push('Définissez BACKEND_URL (recommandé, rewrite same-origin) ou NEXT_PUBLIC_API_URL (URL absolue).');
  }
  if (backendUrl && !/^https?:\/\//i.test(backendUrl)) {
    errors.push(`BACKEND_URL doit être une URL absolue http(s) (reçu: "${backendUrl}").`);
  }
  if (publicApiUrl && !/^(https?:\/\/|\/)/i.test(publicApiUrl)) {
    errors.push(`NEXT_PUBLIC_API_URL doit être une URL absolue ou un chemin relatif (reçu: "${publicApiUrl}").`);
  }
  if (rejectLocalhost && !allowLocalApi) {
    if (LOCAL_RE.test(backendUrl)) errors.push('BACKEND_URL pointe vers localhost en production.');
    if (LOCAL_RE.test(publicApiUrl)) errors.push('NEXT_PUBLIC_API_URL pointe vers localhost en production.');
    if (backendUrl && /^http:\/\//i.test(backendUrl) && !LOCAL_RE.test(backendUrl)) {
      errors.push('BACKEND_URL doit utiliser HTTPS en production.');
    }
  }
  for (const key of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']) {
    if (!(process.env[key] || '').trim()) errors.push(`${key} est obligatoire (connexion Google via Supabase).`);
  }
  if (/service_role/i.test(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '') ||
      process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SERVICE_ROLE_KEY) {
    errors.push('Une clé service_role ne doit JAMAIS être exposée au navigateur (variable NEXT_PUBLIC_*).');
  }
  if (errors.length > 0) {
    throw new Error(`[StudRoom] Configuration d'API invalide pour la production :\n - ${errors.join('\n - ')}`);
  }
}

if (enforceApiConfig) validateApiConfig();

// Origine de l'API autorisée par la CSP (connect-src) uniquement si le navigateur l'appelle directement
const apiOrigin = /^https?:\/\//i.test(publicApiUrl) ? new URL(publicApiUrl).origin : null;
const connectSrc = [
  "'self'",
  apiOrigin,
  'https://*.supabase.co',
  // Backend local autorisé uniquement hors production
  isProduction ? null : 'http://localhost:4000',
].filter(Boolean).join(' ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  // Rewrite same-origin : le navigateur appelle /api/v1/* sur le domaine du site, Vercel relaie vers le backend.
  // Le cookie d'authentification reste ainsi first-party (HttpOnly, Secure, SameSite=Lax).
  async rewrites() {
    if (!backendUrl) return [];
    return [{ source: '/api/v1/:path*', destination: `${backendUrl}/api/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          ...(isProduction
            ? [
                {
                  key: 'Strict-Transport-Security',
                  value: 'max-age=31536000; includeSubDomains',
                },
              ]
            : []),
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              "img-src 'self' data: blob: https://images.unsplash.com https://lh3.googleusercontent.com https://*.basemaps.cartocdn.com https://*.supabase.co",
              `connect-src ${connectSrc}`,
              "frame-ancestors 'none'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
