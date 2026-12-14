# StudRoom — Déploiement production

## Architecture retenue : rewrite same-origin

```
Navigateur ──► https://stud-room.vercel.app/api/v1/*  ──(rewrite Vercel)──►  https://<backend>/api/v1/*
```

Le navigateur ne parle qu'au domaine du site. Le cookie `studroom_token` est donc **first-party**
(`HttpOnly`, `Secure`, `SameSite=Lax`) et aucune requête cross-origin n'existe : plus d'erreur CORS.

## Variables d'environnement

### Vercel (frontend)
| Variable | Valeur | Remarque |
|---|---|---|
| `BACKEND_URL` | `https://<backend>` | **Obligatoire.** Sans elle (et sans `NEXT_PUBLIC_API_URL`), le build échoue. |
| `NEXT_PUBLIC_API_URL` | *(ne pas définir)* | Laisser vide avec le rewrite : le navigateur utilise `/api/v1`. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | depuis Supabase | La clé `anon` est publique par conception ; la sécurité repose sur les RLS. |

Les variables sont lues **au build** : redéployer après tout changement.

### Backend
| Variable | Obligatoire | Remarque |
|---|---|---|
| `NODE_ENV=production` | oui | |
| `FRONTEND_URL=https://stud-room.vercel.app` | oui | Liste blanche CORS **et** CSRF. Le démarrage échoue sans elle. |
| `JWT_SECRET`, `COOKIE_SECRET` | oui | Distincts ; `openssl rand -base64 64`. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | oui | Jamais côté frontend. |
| `CORS_EXTRA_ORIGINS` | non | Ex. URL de preview Vercel. |
| `TRUST_PROXY` | recommandé | Voir ci-dessous. |

## `TRUST_PROXY` — à vérifier sur l'infrastructure réelle

Express doit connaître le nombre de proxys qui le précèdent pour lire la vraie IP du visiteur
(limitation de débit, logs). Avec ce montage, la chaîne est typiquement
`visiteur → Vercel → load balancer de l'hébergeur → Express`, soit **2** sauts (à confirmer :
cela dépend de l'hébergeur).

Vérification après déploiement : appeler `/api/v1/health` depuis deux réseaux différents et
contrôler l'IP journalisée (`req.ip`). Elle doit différer d'un visiteur à l'autre et ne pas être
celle de Vercel. Trop peu de sauts → tous les visiteurs partagent une IP (le limiteur de connexion
bloque tout le monde). Trop de sauts → `X-Forwarded-For` devient falsifiable.

`TRUST_PROXY=true` est refusé au démarrage.

## Si le rewrite n'est pas utilisable (API sur un autre domaine)
1. `NEXT_PUBLIC_API_URL=https://<backend>/api/v1` sur Vercel (et pas de `BACKEND_URL`).
2. Cookie : `SameSite=None; Secure` (modification de `auth.controller.ts`, **non faite** : le rewrite l'évite).
3. `CORS_EXTRA_ORIGINS`/`FRONTEND_URL` exacts ; `credentials: true` (déjà actif).
4. La garde CSRF par `Origin` (déjà en place) devient la protection principale : `SameSite=None` ne protège plus.

## Sauvegardes (à configurer sur Supabase)
Non vérifié : le plan Supabase utilisé n'est pas connu. À documenter et tester par l'équipe :
fréquence (quotidienne minimum), rétention, procédure de restauration, test de restauration trimestriel.
