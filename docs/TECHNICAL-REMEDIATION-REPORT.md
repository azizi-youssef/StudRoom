# StudRoom — Rapport de remédiation technique

Date : 2026-12-14. Périmètre de ce lot : **P0 (blocages de production)** + socle de tests backend.
Les phases P2/P3 (refactorisation, Storage, nouvelles fonctionnalités) ne sont **pas** traitées ici.
Tout ce qui est marqué « exécuté » l'a été réellement; le reste est indiqué comme non vérifié.

## A. Résumé exécutif

**État initial.** Le site Vercel appelait `localhost:4000` (4 replis silencieux dans le code et dans la CSP), le cookie `SameSite=Lax`
ne pouvait pas fonctionner avec un backend sur un autre domaine, l'API n'avait pas de `trust proxy`, 10 vulnérabilités de dépendances
(dont 2 critiques) et aucun test backend.

**Travail réalisé.** Configuration d'API centralisée avec refus du build de production si elle est absente; rewrite same-origin
`/api/v1/*`; `trust proxy` configurable et refus de `true`; garde CSRF par origine; correction d'un HTTP 500 sur origine inconnue;
`app.ts` séparé de `server.ts`; 12 tests backend; dépendances backend corrigées (sauf Zod); CI étendu; documentation de déploiement.

**État final.** Code prêt pour un déploiement derrière un rewrite. **Le backend n'est toujours pas déployé** et aucune variable Vercel
n'a été modifiée (accès requis, voir §E). Il reste Next.js 14 (avis critiques, correctif en version majeure) et Zod 3.

## B. Corrections réalisées

| Problème | Fichier(s) | Correction | Statut |
|---|---|---|---|
| Repli silencieux sur `localhost:4000` (4 fichiers) | `src/lib/api-config.ts` (nouveau), `api-client.ts`, `app/page.tsx`, `logements/page.tsx`, `logements/[slug]/page.tsx` | Module unique `getApiBaseUrl()`; en production sans config → même origine `/api/v1`, jamais localhost | Fait |
| Build/démarrage de prod sans cible d'API | `next.config.mjs` | `next build`/`next start` refusés sans `BACKEND_URL` ni `NEXT_PUBLIC_API_URL`; localhost refusé sur Vercel/CI; HTTPS exigé | Fait, testé (4 cas) |
| Cookie cross-site | `next.config.mjs` (`rewrites`) | `/api/v1/:path*` → `BACKEND_URL`; cookie first-party, `Lax` conservé, **auth.controller.ts inchangé** | Code fait; **non testé en conditions réelles** (backend non déployé) |
| CSP : `localhost:4000` en prod; tuiles de carte non autorisées | `next.config.mjs` | `connect-src` dérivé de la config (localhost hors prod seulement); `img-src` + `basemaps.cartocdn.com`, Supabase | Fait (carte non revérifiée visuellement) |
| `remotePatterns` http+https sur tout hôte | `next.config.mjs` | Retrait de `http` (l'onglet « URL » de l'admin accepte encore tout hôte https) | Partiel |
| Pas de `trust proxy` | `backend/src/app.ts`, `config/env.ts` | `TRUST_PROXY` (entier ou sous-réseaux); défaut 1 en prod avec avertissement; `true` refusé | Fait, testé |
| `FRONTEND_URL` retombait sur localhost en prod | `backend/src/config/env.ts` | Obligatoire en production | Fait |
| CORS : origine inconnue → HTTP 500 | `backend/src/config/cors.ts` | Refus par omission des en-têtes (plus d'exception) | Fait, testé (bug révélé par les tests) |
| Pas de protection CSRF | `backend/src/middleware/csrf.middleware.ts` | Origin/Referer contrôlés sur POST/PUT/PATCH/DELETE; cookie sans origine refusé | Fait, testé |
| `server.ts` démarrait à l'import (non testable) | `backend/src/app.ts` (nouveau), `server.ts` | `app` exporté séparément | Fait |
| Aucun test backend | `backend/jest.config.js`, `src/__tests__/*` | Jest + ts-jest + Supertest, env isolé (mémoire, aucun accès Supabase) | Fait, 12 tests |
| CI sans tests backend ni audit | `.github/workflows/ci.yml` | Tests backend, job d'audit (informatif), env de build explicite | Fait, **non exécuté sur GitHub** |
| Clé Supabase réelle dans l'exemple d'env | `.env.local.example` | Placeholders | Fait |
| Dépendances backend vulnérables | `backend/package*.json` | `npm audit fix` + `express@4.22.3` | Fait |
| `fast-uri`, `source-map-js` (frontend) | `package-lock.json` | `npm update` ciblé | Fait |

## C. Tests (exécutés dans cette session)

| Test | Résultat | Commentaire |
|---|---|---|
| `tsc --noEmit` frontend | Réussi | |
| `tsc --noEmit` backend | Réussi | |
| `next lint` | Réussi | |
| Jest frontend | 45/45 | |
| Jest backend | 12/12 | health, CSRF (5 cas), rate limit multi-IP (2), routes protégées (3) |
| Garde de config API | 4 cas OK | prod sans config refusé; localhost refusé sur Vercel; https accepté; dev inchangé |
| `next build` (env CI simulé : `CI=true`, `BACKEND_URL` https) | Réussi | 34/34 pages générées. Un premier essai a été refusé par la garde de config car `.env.local` définissait `localhost` : comportement voulu |

Non couvert : inscription/connexion/déconnexion/session expirée/compte suspendu/changement de rôle de bout en bout,
upload, RLS contre une vraie base, Playwright (non installé), propriété des logements côté backend.

## D. Sécurité

**Vulnérabilités (`npm audit --omit=dev`)**

| | Avant | Après | Reste |
|---|---|---|---|
| Backend | 5 (1 critique : `proxy-addr`; `body-parser`, `qs`, `morgan`, `zod`) | 1 (high) | `zod` (correctif en v4, majeur) |
| Frontend | 5 (1 critique : `next`; `fast-uri`, `postcss`, `source-map-js`, `zod`) | 3 (1 critique, 2 high) | `next` 14.2.35 (correctif = 16.x), `postcss` (embarqué par Next), `zod` |

Zod : l'avis concerne l'épuisement mémoire sur de gros tableaux validés; le corps des requêtes est limité à 100 ko (15 Mo sur `/admin`, authentifié). Risque réel faible, mais à migrer.
Next 14 : plusieurs avis visent des fonctions que le projet n'utilise pas (Server Actions, i18n Pages Router, serveur custom), mais rien n'a été démontré inoffensif pour l'Image Optimizer; **la montée vers Next 16 reste à faire dans une branche dédiée** avec tests.

- **Authentification / cookies :** inchangés (HttpOnly, signé, `Secure` en prod, `Lax`), rendus utilisables par le rewrite.
- **CSRF :** vérification d'origine en plus de `SameSite`; pas de jeton CSRF (non nécessaire tant que toutes les mutations passent par cette garde et que `SameSite=Lax` est conservé).
- **Rate limiting :** testé avec plusieurs IP simulées et tentative de falsification de `X-Forwarded-For`; **le bon nombre de sauts réel est à mesurer après déploiement.**
- **RLS :** non auditées dans ce lot (migration 006 lue, pas testée contre une base).

## E. Infrastructure — interventions externes requises

1. **Déployer le backend** (Render/Railway/Fly) avec les variables de `docs/DEPLOYMENT.md`.
2. **Vercel :** définir `BACKEND_URL`, retirer `NEXT_PUBLIC_API_URL`, redéployer.
3. **Backend :** `FRONTEND_URL=https://stud-room.vercel.app`, `TRUST_PROXY` (voir doc), secrets JWT/cookie distincts.
4. **Google OAuth / Supabase Auth :** vérifier origines et URL de redirection.
5. **Supabase :** confirmer plan, sauvegardes, rétention, tester une restauration.
6. **GitHub :** vérifier que la CI passe (secrets Supabase facultatifs pour le build).

## F. Problèmes non résolus

| Problème | Cause | Risque | Action | Priorité |
|---|---|---|---|---|
| Next.js 14 vulnérable | Correctif seulement en 16.x | Élevé (avis critiques; atténué sur Vercel mais non démontré) | Branche de montée de version + tests | P0 |
| Zod 3 | Correctif en v4 | Faible | Migration avec `@hookform/resolvers` | P1 |
| Backend non déployé / non testé en réel | Accès externe | Bloquant | §E | P0 |
| Adresse exacte publique | `properties.address` est renvoyée par `select('*')` sur les routes publiques (`property.repository.ts:291,312`); `landlord_id` (UUID) aussi | Moyen : adresse complète visible avant toute demande | Restreindre les colonnes publiques; adresse exacte après réservation confirmée | P1 |
| Téléphones/emails bailleurs | Vérifié par lecture du code : aucune colonne téléphone/email dans `properties`, `landlord_phone` n'est jamais renseigné ni affiché | Aucun constaté (test automatisé de non-régression à ajouter) | Test de contrat sur `/properties` | P2 |
| Tests d'auth de bout en bout, propriété, réservations côté backend | Non écrits | Régressions de sécurité | Étendre la suite | P1 |
| Playwright / parcours E2E | Non installé | | Ajouter | P1 |
| Logs structurés + identifiant de requête (22 `console.*`) | Non traité | Diagnostic difficile | Logger JSON | P1 |
| Uploads base64 → Supabase Storage | Non traité | Performance, taille de base | Migration progressive | P2 |
| Doublons front/back, `packages/shared`, gros fichiers, `any` | Non traité | Maintenabilité | Phases 5–6 | P2 |
| Badge « Données de démonstration », promesses « 100 % vérifié » | Non traité | Confiance / conformité | Phase 7 | P1 |
| `studroom: file:..` dans les dépendances du backend | Aucun import trouvé | Installation lourde | Retirer après vérification en CI | P2 |
| Sentry, health check Supabase, alertes | Non traité | | Phase 8 | P1 |
| Hôtes d'images : l'admin accepte toute URL https | Compatibilité | Surface Image Optimizer | Liste blanche + Storage | P2 |

## G. Prochaines étapes

1. **Cette semaine :** déploiement backend + variables (§E); vérifier connexion, actualisation, déconnexion en réel; mesurer `TRUST_PROXY`.
2. **Ensuite (P1) :** tests d'auth et de réservations backend, test d'exposition des données personnelles, logs structurés, Sentry, badge démo.
3. **Puis :** Next 16 et Zod 4 en branches séparées; Playwright; CI staging.
4. **Plus tard (P2/P3) :** Supabase Storage, `packages/shared`, découpage des gros fichiers, messagerie et notifications.

## H. Addendum — configuration infrastructure et variables (2026-12-14)

Des modifications parallèles non commitées (durcissement de `env.ts`, `COOKIE_SAMESITE`, arrêt propre, HSTS, retrait de la dépendance `studroom: file:..`) étaient déjà présentes dans l'arbre de travail : elles ont été conservées et complétées.

| Élément | Fichier(s) | Statut |
|---|---|---|
| Lockfile backend nettoyé (bloc `..` extraneous) | `backend/package-lock.json` | Fait, `npm ci --dry-run` OK |
| Projet Supabase codé en dur (URL + clé) dans le client navigateur | `src/lib/supabase/client.ts` | Supprimé; variables exigées au build |
| Build refusé sans variables Supabase publiques ou avec clé `service_role` en `NEXT_PUBLIC_*` | `next.config.mjs` | Fait, 3 cas testés |
| URL publique canonique (SEO) configurable | `src/lib/site-config.ts`, `layout.tsx`, `robots.ts`, `sitemap.ts`, `logements/[slug]/page.tsx` | Fait (`NEXT_PUBLIC_SITE_URL`) |
| Readiness avec test base de données (sans fuite de détails) | `backend/src/routes/index.ts` | Fait; test unitaire + 503 constaté avec une base injoignable |
| Image Docker non-root + HEALTHCHECK | `backend/Dockerfile`, `.dockerignore` | Écrit; **image non construite** (démon Docker arrêté) — étapes rejouées localement |
| Blueprint Render (optionnel) | `render.yaml` | Écrit, non déployé |
| CI : placeholders Supabase pour les forks | `.github/workflows/ci.yml` | Écrit, non exécuté sur GitHub |
| Guide de déploiement complet (variables, ordre, recette) | `docs/DEPLOYMENT.md` | Fait |

Vérifié sur le build backend compilé en `NODE_ENV=production` : refus sans secrets, refus si `COOKIE_SECRET == JWT_SECRET`, refus si `COOKIE_SAMESITE` invalide,
démarrage OK, `/health` 200, `/health/ready` 503 (base volontairement injoignable), origine étrangère refusée en 403, préflight CORS accepté pour le site.

Reste à faire côté propriétaire (accès externes) : déployer le backend, saisir les variables, appliquer les migrations sur un staging puis la production,
configurer Supabase Auth / Google, mesurer `TRUST_PROXY`, activer sauvegardes et supervision.
