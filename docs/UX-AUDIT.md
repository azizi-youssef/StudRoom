# StudRoom — Analyse UX, Design System et feuille de route

> Audit réalisé sur le code existant (Next.js 14 App Router, Tailwind, Express/Supabase).
> Rien n'a été supprimé : les recommandations sont classées en **livré**, **prochain** et **plus tard**.

## 1. Analyse produit

| Utilisateur | Besoin principal | Frein actuel |
|---|---|---|
| Étudiant | Trouver une chambre proche du campus, dans son budget, en confiance | Pas de favoris (comparaison impossible), filtres non partageables, peu de feedback en cas d'erreur réseau |
| Propriétaire | Publier et suivre ses annonces sans friction | Parcours séparé (`/proprietaires`) du dashboard; dashboard orienté administration |
| Administrateur | Modérer, vérifier, suivre l'activité | Couvert (`/dashboard/*`: utilisateurs, bailleurs, audit, support) |

**Force du produit :** ancrage local fort (Selouane/Nador, temps de marche vers chaque faculté), signaux de confiance (bailleur vérifié, photos réelles), carte + split view.

## 2. Sitemap (état réel + ajouts)

```
Public       /  · /logements (grille | split | carte) · /logements/[slug] · /proprietaires
             /comment-ca-marche · /a-propos · /contact · /mentions-legales · /politique-confidentialite
Étudiant     /favoris (NOUVEAU) · /reservations · /connexion · /inscription
Admin        /dashboard · /logements · /reservations · /visites · /bailleurs · /utilisateurs · /audit · /support · /parametres
```
**Absent, à construire :** messagerie, espace propriétaire distinct de l'admin, notifications, profil étudiant.

## 3. Parcours clés

- **Étudiant :** Accueil → Recherche (campus + budget) → Résultats (carte/grille) → ♥ Favori → Détail → Demande de réservation → Suivi (`/reservations`).
- **Propriétaire :** Formulaire `/proprietaires` → Vérification par l'équipe → Publication → Gestion des demandes.
- Règle : ≤ 3 clics entre l'accueil et une demande envoyée.

## 4. Design System (tokens existants à conserver)

| Token | Valeur | Usage |
|---|---|---|
| `primary-500` / `600` | `#0891B2` / `#046C7A` | Actions, liens, focus |
| Accent chaud | `#F97316` / `#D97706` | Alertes douces, "dispo 1er octobre" |
| Succès | `#059669` | Vérifié, disponible |
| Danger | `#EF4444` | Erreurs, favori actif (rose) |
| Surface / fond | `#FFFFFF` / `#F7F9FC` (sombre: `slate-900` / `slate-950`) | Cartes / page |
| Texte | `#172033`, secondaire `#667085` | |
| Police | Plus Jakarta Sans 400–800 | Titres 800, corps 400–500 |
| Rayons | cartes 20–24 px, boutons 12 px / pill | |
| Espacement | échelle 4 px | |
| Cible tactile | ≥ 44 px | Boutons mobiles, cœur favori |

## 5. Audit : constats

### Corrigés dans cette itération
1. **Informations fausses sur les cartes.** « Meublé / Fibre / Bureau » et « Sans frais d'agence · Wi-Fi inclus » s'affichaient pour *tous* les logements. Désormais dérivés des équipements réels (`property.amenities`).
2. **Pas de favoris.** Ajout du bouton ♥ (accessible, `aria-pressed`, toast), de la page `/favoris` (états chargement / vide / erreur) et d'un accès header. Stockage local, aucune donnée envoyée.
3. **Échec réseau déguisé en « Aucun résultat ».** La recherche affiche maintenant une erreur avec bouton Réessayer.
4. **Compteurs de campus trompeurs.** Ils comptaient seulement les résultats déjà filtrés; supprimés. Le total du filtre utilise désormais le total paginé.
5. **Pagination.** Changer de campus remet la page à 1; changer de page remonte en haut.
6. **Recherche non partageable.** Les filtres principaux sont synchronisés dans l'URL.
7. **Prix coupé sur mobile** (carte étroite) : pied de carte en `flex-wrap`.

### À traiter ensuite (par priorité)
| # | Constat | Action |
|---|---|---|
| 1 | Bandeau « 100 % vérifié / inspecté sur place » codé en dur sur la recherche | Le rendre conditionnel au champ `is_verified` ou le reformuler; c'est une promesse contractuelle |
| 2 | Données de démonstration (`src/data/*`) servies sans mention quand l'API est coupée | Ajouter un badge « Données de démonstration » visible quand le fallback local est utilisé |
| 3 | Beaucoup de dégradés et d'emojis dans les badges | Réduire à 1 couleur de statut + icône Lucide |
| 4 | Pas de messagerie ni de notifications | Table `conversations` + page `/messages` |
| 5 | Pas d'espace propriétaire dédié | Séparer rôle `landlord` du dashboard admin |
| 6 | Filtres avancés (équipements, chambre, date) non exposés sur mobile | Panneau de filtres en bottom-sheet |
| 7 | `globals.css` mêle tokens, composants et overrides Leaflet | Scinder en `tokens.css`, `components.css`, `map.css` |

## 6. Accessibilité (WCAG 2.1 AA)
Déjà en place : focus trap dans les dialogues, `prefers-reduced-motion`, cibles tactiles sur pointeur grossier.
À vérifier : contraste des textes `text-xs` en `slate-500` sur fond sombre; libellés des icônes seules; ordre de tabulation de la split view.

## 7. Amélioration continue
- Mesurer : taux recherche → détail, détail → demande, délai de réponse propriétaire.
- Tester avec 5 étudiants sur mobile avant chaque refonte majeure.
- Un composant = un fichier = un état de chargement, vide et erreur documentés.
