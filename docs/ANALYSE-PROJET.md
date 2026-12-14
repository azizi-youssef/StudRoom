# StudRoom — Analyse complète du projet

Date : 2026-12-14. Analyse statique du dépôt + exécution de `tsc`, `next lint`, `jest`, `npm audit`.
Non exécuté : `next build`, tests backend (il n'y en a pas), parcours E2E en production.

## 1. Vue d'ensemble

| | |
|---|---|
| Produit | Location de logements étudiants, Selouane / Nador (Maroc) |
| Frontend | Next.js 14 (App Router), React 18, TypeScript strict, Tailwind 3, Leaflet, react-hook-form + Zod |
| Backend | Express 4 + TypeScript strict, Supabase (PostgreSQL), JWT en cookie HttpOnly signé |
| Hébergement | Frontend sur Vercel (`stud-room.vercel.app`); backend **pas encore déployé** |
| Taille | ≈ 29 000 lignes TS/TSX, 14 commits, 7 migrations SQL, 7 suites / 45 tests (tous verts) |

Architecture en couches propre côté backend : `routes → controllers → services → repositories`, validation Zod en middleware, erreurs centralisées.

## 2. Ce qui est solide

- **Auth sérieuse** : bcrypt, JWT en cookie `HttpOnly` signé, **revalidation en base à chaque requête** (compte suspendu ou rôle changé pris en compte immédiatement), tokens Google vérifiés via `supabase.auth.getUser`, contournement OAuth limité au mode dev et opt-in.
- **Échec fermé en production** : les jeux de données mock et les secrets de dev sont refusés hors dev/test (`env.ts`).
- **Défense en profondeur** : Helmet, CORS en liste blanche (jamais `*`), rate limiting à 3 niveaux (global 200, mutations 30, auth 10 par 15 min), corps JSON limité à 100 ko (15 Mo seulement pour l'admin).
- **Base de données** : RLS activée (migration 006), index (005), contraintes et intégrité des réservations (002–004), journal d'audit.
- **Tests ciblés sur le risque** : propriété des ressources (`auth-ownership`), réservations, schémas admin et bailleur.
- **Frontend** : thème sombre, skeletons, focus trap, `prefers-reduced-motion`, middleware de protection de `/dashboard`.

## 3. Problèmes, par gravité

### Bloquants pour la mise en production

1. **Backend non déployé / `NEXT_PUBLIC_API_URL` absent.** Le site Vercel appelle `localhost:4000` (erreurs CORS vues en console). Aucun appel API ne peut aboutir.
2. **Cookie d'auth `SameSite=Lax` incompatible avec un backend sur un autre domaine** (`auth.controller.ts:17`). Même avec l'URL corrigée, le navigateur n'enverra pas le cookie sur les `fetch` cross-site : l'utilisateur sera connecté puis immédiatement déconnecté. Solutions : (a) `SameSite=None; Secure` + CORS `credentials` (déjà actif) ; ou (b) mieux, faire passer l'API par le même domaine via un `rewrite` Vercel (`/api/* → backend`), ce qui garde `Lax` et supprime le CORS.
3. **Pas de `app.set('trust proxy', 1)`** (`server.ts`). Derrière Render/Railway/Vercel, tous les visiteurs partagent l'IP du proxy : le limiteur d'auth (10 tentatives / 15 min) bloquerait **tout le site** après 10 connexions cumulées.
4. **`npm audit` : 5 vulnérabilités côté frontend, 5 côté backend, dont 2 critiques** (`next` ≤ 16.3 preview, `proxy-addr`), plus `body-parser`, `qs`, `morgan`, `zod` (DoS mémoire). Beaucoup se corrigent par mise à jour mineure (`npm audit fix`); `zod` 4 et `next` 15+ sont des changements majeurs à planifier.

### Importants

5. **Aucun test backend** et le CI backend ne fait que `tsc` + build. Les tests de sécurité existants vivent dans `src/__tests__` côté frontend.
6. **Code dupliqué entre front et back** : `data/properties|cities|amenities|universities` (753 vs 765 lignes), `shared/types`, `shared/schemas`, plus `src/types` en doublon de `src/shared/types`. Risque de dérive silencieuse. Le backend dépend même de `"studroom": "file:.."` (il installe tout le frontend comme dépendance).
7. **Données de démonstration servies sans mention** quand l'API est coupée (fallback local du frontend), y compris notes, dates de vérification et « 100 % vérifié ». Contraire à la règle « données de démo explicitement identifiées ».
8. **Promesses commerciales codées en dur** : bandeau « inspecté sur place », « sans frais d'agence ».
9. **CI sans variables de prod** : le build passe avec `localhost:4000`, donc rien n'alerte sur l'oubli de `NEXT_PUBLIC_API_URL`.
10. **Fichiers volumineux** : `dashboard/logements/nouveau/page.tsx` (1 629 lignes), `property.repository.ts` (961), `dashboard/page.tsx` (852), `bailleurs/page.tsx` (716). Difficiles à tester et à relire.

### Mineurs

11. 96 occurrences de `any`, 8 `console.log`, `coverage/` présent localement (ignoré par git, OK), `UI.png` en double (racine et `public/images`).
12. `globals.css` (486 lignes) mélange tokens, composants et surcharges Leaflet; trois systèmes de couleurs coexistent (`primary`, `brand`, `admin`) avec des alias « à migrer ».
13. Upload d'images admin en data URL base64 (limite 15 Mo) : stocké en base ou transitant en JSON, coûteux. Préférer Supabase Storage avec URL signée.
14. Pas de CSRF explicite : atténué par `SameSite=Lax` aujourd'hui, **à réévaluer si vous passez à `SameSite=None`** (option a du point 2).
15. Pas de monitoring (erreurs, logs structurés) ni de sauvegarde documentée de la base.

## 4. Sécurité — synthèse

| Domaine | État |
|---|---|
| Authentification | Bon |
| Autorisation (rôles, propriété) | Bon, testé |
| Entrées (Zod) | Bon |
| Secrets | Bons garde-fous; aucun secret versionné (seuls les `.example`) |
| Transport / cookies | **À corriger** pour le cross-domain (points 2–3) |
| Dépendances | **À corriger** (point 4) |
| Données personnelles | Téléphone et email du bailleur : vérifier qu'ils ne sont exposés qu'après demande (non audité) |

## 5. Plan d'action recommandé

**Cette semaine (débloque la production)**
1. Déployer le backend; définir `NEXT_PUBLIC_API_URL`, `FRONTEND_URL`, `JWT_SECRET`, `COOKIE_SECRET`, clés Supabase.
2. Choisir l'option (a) ou (b) du point 2 et l'appliquer; ajouter `trust proxy`.
3. `npm audit fix` des deux côtés, puis retester.
4. Faire échouer le build Vercel si `NEXT_PUBLIC_API_URL` manque.

**Ce mois-ci**
5. Ajouter Jest au backend (auth, réservations, rôles) et l'exécuter dans le CI.
6. Badge « Données de démonstration » + retrait des promesses non vérifiables.
7. Supprimer `src/types`, factoriser les types/schémas partagés (workspace npm ou dossier `packages/shared`).

**Ensuite**
8. Découper les 4 plus gros fichiers; migrer vers Supabase Storage; ajouter monitoring (Sentry) et E2E (Playwright) sur le parcours recherche → réservation.
9. Fonctionnalités manquantes du brief UX : messagerie, notifications, espace propriétaire distinct de l'admin (voir `docs/UX-AUDIT.md`).
