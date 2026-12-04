# Refonte globale — audit du site en production et benchmark

**Date** : 2026-12-03 · **Auteur** : homelab-orch (mission « analyse prod + benchmark + chantier de refonte »)
**Périmètre** : vitrine publique `https://gruissan-cozy.github.io/gruissan-location/` (FR/EN/ES/DE).
Hors périmètre : back-office `/admin/`, espace locataire `/tenant/`, Supabase.

## 1. Méthode

- Rendu réel de production récupéré sans cache (`curl -L`), analysé (titres, sections, images, liens, JSON-LD).
- Poids mesuré asset par asset (HTML, CSS, JS, images) sur le CDN GitHub Pages.
- Lecture du code (`src/components/Vitrine.astro`, `src/components/Reservation.astro`, `content/*.json`) pour distinguer un défaut de rendu d'un défaut de conception.
- Benchmark : 2 concurrents directs à Gruissan + 4 sites de location directe cités comme références sectorielles 2026 ; mêmes mesures appliquées.
- **Non fait ici** : Lighthouse/axe (aucun Chrome sur l'hôte headless). Les scores sont des objectifs de recette, pas des mesures.

## 2. État mesuré du site en production

| Élément | Mesure |
|---|---|
| HTML page d'accueil | 84 Ko |
| CSS | 62 Ko (un seul fichier) |
| JS | 3 Ko |
| Images de la page | 6 photos JPEG, **1,76 Mo** (260 à 322 Ko chacune), + hero SVG 2,5 Ko |
| Poids total approximatif | **≈ 1,9 Mo** avant polices |
| Polices | **Google Fonts en tiers externe** (`fonts.googleapis.com`, bloquant le rendu) |
| Images responsives | **0 `srcset`, 0 `width`/`height`** sur les 8 balises `<img>` → pas de variantes mobile, risque de CLS |
| Photos publiées | **6** (séjour, 2 chambres, mezzanine, cuisine, vue d'ensemble) ; catégories salle de bain / terrasse / extérieur **vides** |
| Hero | **illustration SVG de substitution**, pas une photo du logement |
| Langues | 4 (fr racine, /en/, /es/, /de/), `hreflang` + canonical corrects |
| Avis clients | **0 affiché** : la section est entièrement masquée tant que `content/avis.json` est vide (choix assumé, pas d'avis inventés) |
| Note agrégée / étoiles | absente (pas d'`AggregateRating` dans le JSON-LD) |
| Contact | `telephone`, `whatsapp`, `numero_enregistrement_mairie` **vides** dans `content/site.json` → aucun bouton d'appel, aucune mention légale d'enregistrement |
| Calendrier | chaque jour libre pointe vers `/reserver/?arrivee=<début>&depart=<fin>` de **toute la plage libre** : en décembre, **31 liens identiques** préremplissent 1er → 31 décembre (31 nuits) |
| Devis | page séparée `/reserver/`, 18 champs, calcul de prix côté client, envoi par **FormSubmit** (e-mail), pas de paiement, pas de synchro iCal |
| Données structurées | `LodgingBusiness`, `FAQPage`, `ReserveAction` ; `priceRange: "€€"` au lieu d'un prix, pas de `VacationRental`, pas d'`AggregateRating` |
| Contenu | riche : appartement, proximité, galerie, tarifs saisonniers, disponibilités, guide d'accueil, FAQ, annulation, contact |
| Exposition | `/admin/` et `/tenant/` répondent **200 en public** (garde `ALLOWED_EMAIL` côté client) — hors refonte, à traiter séparément |

Contraintes déjà connues (roadmap) : deux sources de disponibilités qui se contredisent (`sejours` vs `availability`), demandes `bookings` invisibles dans le back-office. **La refonte ne doit pas construire un nouveau tunnel par-dessus ce trou.**

## 3. Benchmark

### 3.1 Concurrents directs (Gruissan)

| Site | Forces measurées | Faiblesses |
|---|---|---|
| `location-gruissan-plage.fr` | images **WebP + srcset + lazy**, avis Airbnb affichés, téléphone visible, formulaire | FR seul, aucun calendrier, aucun prix en ligne |
| `moniqgruissan.com` | 33 images WebP + srcset, ton personnel, téléphone | FR seul, aucun formulaire, aucun calendrier, aucun prix |
| `vacando.fr` / Interhome | fiche structurée, avis vérifiés, prix | plateforme, commission, zéro lien direct |

### 3.2 Références sectorielles 2026 (location directe, FR)

`manoirdeconteville.fr`, `love-lodge-guadeloupe.com`, `la-famille-est-dans-les-bles.com`, `uneclepourdeuxprovence.com` :

- **Photos d'abord** : 31 à 81 images par site, toutes en WebP avec `srcset`.
- **H1 = bénéfice + lieu** (« Chambres d'hôtes et gîtes en Normandie, proche de la mer »).
- **Sections récurrentes** : récit d'accueil → les hébergements → équipements/confort → cas d'usage (couple, famille, groupe) → emplacement → **« Pourquoi réserver en direct »** → avis clients → activités & découverte.
- **Réassurance visible** : téléphone en tête de page, badge de classement (`Gîte classé meublé de tourisme ★★★`), avis nommés.
- **Faiblesse commune** : aucun n'est multilingue. Notre 4 langues est un avantage à conserver et à mettre en avant.

### 3.3 Écarts qui coûtent (site actuel vs benchmark)

1. **Aucune photo en héros** et 6 photos seulement là où les références en publient 30+ → le visiteur décide sur 6 images de 300 Ko.
2. **Aucune preuve sociale** : 0 avis, pas de note, pas de « réservé X fois ».
3. **Aucun argument « réserver en direct »** côté visiteur (il n'existe que dans la meta description) alors que c'est le levier n°1 des sites de référence.
4. **Pas de prix en un coup d'œil** : il faut ouvrir le calendrier puis une page de formulaire pour voir un montant.
5. **Pas de contact humain** : ni téléphone, ni WhatsApp, alors que les deux concurrents locaux en font leur principal CTA.
6. **Calendrier qui préremplit 31 nuits** : le clic sur un jour libre ne correspond à aucun séjour plausible.
7. **Poids et rendu mobile** : 1,9 Mo, images non responsives, polices en tiers externe.
8. **Conformité** : numéro d'enregistrement mairie absent alors que la roadmap l'exige (meublé non classé).

## 4. Corrections priorisées

| # | Correction | Impact | Effort |
|---|---|---|---|
| 1 | Photos réelles (hero + 8 catégories), pipeline WebP/AVIF + srcset | très fort | moyen |
| 2 | Devis instantané sur la home (dates + voyageurs → prix) | très fort | élevé |
| 3 | Section « Pourquoi réserver en direct » + prix d'appel « à partir de X €/nuit » | très fort | faible |
| 4 | Avis réels importés + note agrégée + JSON-LD `AggregateRating` | très fort | moyen |
| 5 | Téléphone/WhatsApp + numéro d'enregistrement mairie | fort | faible |
| 6 | Présélection correcte des dates depuis le calendrier (séjour type 7 nuits) | fort | faible |
| 7 | Polices auto-hébergées, préchargement du hero, dimensions intrinsèques | fort | faible |
| 8 | Restructuration de l'ordre des sections (benchmark §3.2) | moyen | moyen |
| 9 | `VacationRental` + prix + OG par page et par langue | moyen | faible |
| 10 | Guide local enrichi 4 langues + page accès/arrivée | moyen | moyen |

## 5. Ce qu'il faut obtenir de kiki (bloquant ou non)

- **Photos** : séjour, chambres, mezzanine, cuisine, **salle de bain**, **terrasse**, **extérieur/résidence**, vue — 12 minimum, 20+ idéalement (bloquant pour les volets 1 et 2).
- **Téléphone** de contact et **WhatsApp** (bloquant pour le CTA d'appel).
- **Numéro d'enregistrement mairie** (obligatoire, roadmap §2).
- **Avis réels** exportés d'Airbnb/Booking, avec accord écrit des auteurs (sinon la section reste masquée).
- **Décision tarifaire** : un prix d'appel public « à partir de X €/nuit » est-il acceptable hors saison ?

## 6. Contraintes de mise en œuvre (rappel)

- 4 langues obligatoires, `validate:i18n` bloque le build.
- `main` protégé : tout passe par une PR avec `npm run verify` vert.
- Aucun secret dans le code, dépendances open source uniquement.
- Ne pas affaiblir la garde admin ni les politiques RLS.
- Le tunnel de réservation doit s'appuyer sur la source de vérité unique décidée dans `docs/roadmap/2026-11-reservation-disponibilites.md` (site = source de vérité, `calendar_blocks`), pas ajouter une troisième source.
