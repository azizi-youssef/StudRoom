# StudRoom — Guide de déploiement en production

Dernière mise à jour : 2026-12-14. Ce guide décrit la configuration **prête dans le code**.
Il ne prétend pas qu'un déploiement a été fait : aucun accès Vercel / hébergeur / Supabase n'a été utilisé.

## 1. Architecture

```
Navigateur ─► https://stud-room.vercel.app ─┬─ pages Next.js (Vercel)
                                            └─ /api/v1/*  ──(rewrite)──►  API Express (Docker)  ──►  Supabase (PostgreSQL + Auth)
```

- Le navigateur ne parle qu'au domaine du site → cookie `studroom_token` **first-party** (`HttpOnly`, `Secure`, `SameSite=Lax`), aucun CORS.
- Le rendu serveur Next.js appelle directement `BACKEND_URL`.
- La clé `service_role` n'existe **que** dans le backend.

## 2. Variables d'environnement

### 2.1 Vercel (frontend) — lues **au build** : redéployer après tout changement
| Variable | Obligatoire | Exemple / règle |
|---|---|---|
| `BACKEND_URL` | **oui** (ou `NEXT_PUBLIC_API_URL`) | `https://studroom-api.onrender.com` — https, sans `/api/v1`, sans `/` final |
| `NEXT_PUBLIC_SUPABASE_URL` | **oui** | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **oui** | clé `anon` (publique par conception, protégée par les RLS) |
| `NEXT_PUBLIC_SITE_URL` | recommandé | domaine public canonique (SEO) ; défaut : domaine Vercel de production |
| `NEXT_PUBLIC_API_URL` | **non** avec le rewrite | à laisser **vide** ; sinon le navigateur appelle l'API en direct (cross-domain) |

Le build **échoue** si l'API ou Supabase manquent, si `localhost` est utilisé sur Vercel/CI, si `BACKEND_URL` n'est pas en https,
ou si une clé `service_role` est exposée via `NEXT_PUBLIC_*`.

### 2.2 Backend (hébergeur)
| Variable | Obligatoire en prod | Règle |
|---|---|---|
| `NODE_ENV` | oui | `production` |
| `PORT` | non | injecté par l'hébergeur (défaut 4000) ; le serveur écoute `0.0.0.0` |
| `FRONTEND_URL` | oui | origine exacte du site : `https://stud-room.vercel.app` (liste blanche CORS **et** CSRF) |
| `JWT_SECRET` | oui | ≥ 32 caractères aléatoires : `openssl rand -base64 48` |
| `COOKIE_SECRET` | oui | **différent** de `JWT_SECRET` (le démarrage est refusé sinon) |
| `COOKIE_SAMESITE` | non | `lax` (défaut, avec rewrite) ou `none` (API cross-domain, force `Secure`) |
| `TRUST_PROXY` | recommandé | nombre de proxys devant l'API (§4) ; `true` est refusé |
| `SUPABASE_URL` | oui | même projet que le frontend |
| `SUPABASE_SERVICE_ROLE_KEY` | oui | **secret** : jamais côté frontend, jamais dans Git |
| `SUPABASE_ANON_KEY` | oui | |
| `CORS_EXTRA_ORIGINS` | non | ex. URL de preview Vercel, séparées par des virgules |
| `JWT_EXPIRES_IN` | non | défaut `7d` |
| `ALLOW_INSECURE_OAUTH` | **jamais en prod** | ignoré hors développement |

Un démarrage de production sans `JWT_SECRET`, `COOKIE_SECRET`, `FRONTEND_URL`, `SUPABASE_URL` ou `SUPABASE_SERVICE_ROLE_KEY`,
avec des secrets identiques ou un `COOKIE_SAMESITE` invalide, **s'arrête immédiatement** avec un message explicite
(vérifié en local sur le build compilé).

## 3. Ordre de mise en production

1. **Supabase** : `backend/sql/schema.sql` est un schéma consolidé qui reprend déjà une partie des migrations (ex. `audit_logs`, policies `service_role`), **mais pas toutes** : le trigger de création de profil (`handle_new_user`, migration `001`) n'y figure pas. Les scripts sont annoncés idempotents : appliquer `schema.sql` puis chaque `migrations/00x` dans l'ordre numérique sur un projet de **staging** d'abord, et contrôler tables, policies RLS et trigger avant la production. Ne **jamais** exécuter `seed.sql` en production (données de démonstration).
2. **Backend** : déployer l'image (`backend/Dockerfile`) ou le blueprint `render.yaml` ; saisir les secrets dans le tableau de bord. Vérifier :
   - `GET https://<backend>/api/v1/health` → 200 (liveness)
   - `GET https://<backend>/api/v1/health/ready` → 200, `database: ok` (si 503 : variables Supabase ou RLS)
3. **Vercel** : définir §2.1, redéployer, puis `GET https://stud-room.vercel.app/api/v1/health` → 200 (prouve le rewrite).
4. **Supabase Auth** (connexion Google) : `Authentication → URL Configuration` : Site URL = URL du site ; Redirect URLs = `https://stud-room.vercel.app/auth/callback`. Console Google : origine JS autorisée = URL du site.
5. **Créer le premier administrateur** (le rôle `admin` n'est pas auto-attribué) en base, puis tester la connexion.
6. **Recette** : inscription → connexion → actualisation de la page (session maintenue) → déconnexion → `/dashboard` refusé sans session.

## 4. `TRUST_PROXY` — à mesurer sur l'infrastructure réelle

Express doit connaître le nombre de proxys devant lui pour lire la vraie IP du visiteur (limite de débit, journaux).
Avec `Vercel → hébergeur → Express`, la valeur attendue est souvent **2**, mais cela dépend de l'hébergeur : **non vérifié**.

Test après déploiement : trois connexions échouées depuis deux réseaux différents ; la limite (10 / 15 min) doit être comptée par visiteur.
Trop bas → tous les visiteurs partagent une IP (blocage global). Trop haut → `X-Forwarded-For` falsifiable.

## 5. Sécurité en place (vérifié par tests ou démarrage réel)
- Cookie `HttpOnly` + signé + `Secure` ; garde CSRF par `Origin`/`Referer` ; CORS en liste blanche ; limites de débit (global, mutations, auth) ; Helmet.
- Frontend : CSP, `X-Frame-Options`, HSTS (production), `poweredByHeader` désactivé.
- Conteneur : utilisateur non-root, `HEALTHCHECK`, arrêt propre sur `SIGTERM`.

## 6. Si le rewrite n'est pas utilisable (API sur un autre domaine)
`NEXT_PUBLIC_API_URL=https://<backend>/api/v1` (sans `BACKEND_URL`), `COOKIE_SAMESITE=none`, `FRONTEND_URL` exact, `CORS_EXTRA_ORIGINS` si besoin.
La garde CSRF par `Origin` devient alors la protection principale (`SameSite=None` n'en offre plus).

## 7. Sauvegardes et exploitation — **à configurer, non vérifié**
- Supabase : vérifier le plan (les sauvegardes quotidiennes automatiques dépendent du plan) ; définir rétention ; **tester une restauration** chaque trimestre.
- Surveillance : sonde externe (UptimeRobot, Better Stack) sur `/api/v1/health/ready` toutes les minutes avec alerte email ; journaux de l'hébergeur ; Sentry non installé.
- Rotation : changer `JWT_SECRET`/`COOKIE_SECRET` déconnecte tout le monde ; planifier et annoncer.
- Staging : créer un second projet Supabase + second service backend + preview Vercel avec leurs propres variables ; ne jamais pointer un preview vers la base de production.

## 8. Limites connues
Image Docker non construite ici (démon Docker arrêté) : étapes équivalentes rejouées en local (`npm ci`, build, `prune`, démarrage `NODE_ENV=production`).
Next.js 14 : avis de sécurité en attente de migration vers la v16 (voir `docs/TECHNICAL-REMEDIATION-REPORT.md`).
