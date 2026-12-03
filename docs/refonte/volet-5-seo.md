# Refonte — volet 5 : SEO et données structurées

**Date** : 2026-12-04 · **Périmètre** : `src/lib/donnees-structurees.ts` (nouveau),
`src/lib/seo.ts`, `src/lib/images.ts`, `src/layouts/Layout.astro`,
`scripts/build-images.mjs`, `src/data/apercus.json` (généré),
`public/images/apercus/` (généré), `tests/`.
**Audit de départ** : [`audit-prod-2026-12.md`](./audit-prod-2026-12.md), §2 ligne
« Données structurées », §4 correction 9.

## 1. Défauts mesurés

| Élément | Avant | Après |
|---|---|---|
| `priceRange` | `"€€"` (symbole) | `"€120–€240"`, calculé sur les `prix_nuit_min` de `content/tarifs.json` |
| Type du logement | `LodgingBusiness` seul | `LodgingBusiness` **+ `VacationRental`** (le type que Google exploite pour une location de vacances) |
| Attributs | capacité, chambres, équipements **recopiés dans le layout** dont « Terrasse » et « Plage à proximité », absents du contenu | capacité, chambres, surface, équipements, géolocalisation, horaires et langues **lus dans `content/*.json`** |
| Note agrégée | absente | inchangée : émise uniquement par le balisage des avis, donc **jamais sans avis réel** |
| `og:image` | une seule image (`og-cover.jpg`) sur les 39 pages | **un aperçu 1200 × 630 par page**, recadré dans une photographie réelle |
| `og:locale` | locale de la page | locale de la page **+ `og:locale:alternate`** pour les trois autres langues |
| Page déclarée | `WebPage` absente | `WebPage` avec `url`, `name`, `description`, `inLanguage` et `about` par page et par langue |

## 2. Données structurées : un graphe, trois nœuds

`src/lib/donnees-structurees.ts` construit un seul `@graph` par page :

- **`LodgingBusiness`** (`#etablissement`) — l'établissement : nom, adresse,
  `geo`, `priceRange`, e-mail. Téléphone et numéro d'enregistrement mairie ne
  sont émis que renseignés : aucune coordonnée inventée.
- **`VacationRental`** (`#logement`) — l'appartement : `containsPlace` (un
  `Apartment` avec `occupancy`, `numberOfBedrooms`, `floorSize`,
  `amenityFeature`), `address`, `geo`, `checkinTime` / `checkoutTime`,
  `knowsLanguage`, `image[]`, `containedInPlace` → `#etablissement`,
  `potentialAction` → `/reserver/`.
- **`WebPage`** — la page servie : `url`, `name`, `description`, `inLanguage`,
  `isPartOf` (`WebSite`) et `about` → `#logement`.

Les trois nœuds se référencent par `@id` : les données du logement ne sont
écrites qu'une fois, et Google les relie. Les deux premières entités
n'apparaissent que sur les pages qui **présentent** le logement
(`SECTIONS_AVEC_LOGEMENT` : accueil, guide, réservation, accès). Une page légale
ne déclare pas une location qu'elle ne montre pas — `@graph: [WebPage]` seule.

### D'où vient chaque valeur

| Propriété | Source |
|---|---|
| `priceRange` | `content/tarifs.json` → `saisons[].prix_nuit_min` (min et max) |
| `occupancy.maxValue`, `numberOfBedrooms`, `floorSize` | `content/site.json` (`capacite`, `chambres`, `surface_m2`) — affichés sur l'accueil |
| `amenityFeature[]` | `content/tarifs.json` → `inclus[].{fr,en,es,de}`, traduits dans la langue de la page |
| `address`, `geo` | `content/site.json` |
| `checkinTime`, `checkoutTime` | `content/acces.json` → `horaires` (16:00 / 11:00, affichés page Accès, guide et FAQ) |
| `image[]` | `content/galerie.json`, filtré sur les photos réellement publiées (manifeste d'images) |
| `knowsLanguage` | les quatre langues publiées |
| `identifier` | `content/site.json` → `numero_enregistrement_mairie` (omis tant qu'il est vide) |

## 3. `AggregateRating` : jamais sans avis réel

La note agrégée n'est pas produite par ce volet : elle vit dans
`src/lib/confiance.ts` (`avisJsonLd`), qui ne l'émet que pour des avis de
`content/avis.json` **réels, complets et de moins de 24 mois** — et
`content/avis.json` est vide par défaut, donc aujourd'hui aucune note n'est
publiée ni affichée. Le graphe du layout n'en émet aucune : deux notes pour un
même logement annonceraient deux chiffres différents. `tests/donnees-structurees.test.ts`
interdit l'apparition d'un `aggregateRating` dans le graphe.

Conséquence assumée : tant que le propriétaire n'a pas fourni d'avis réels avec
accord écrit, le résultat enrichi s'affiche **sans étoiles** — c'est la seule
formulation conforme (art. L121-2 du Code de la consommation).

## 4. Open Graph / Twitter par page et par langue

`partagePage()` (`src/lib/seo.ts`) produit l'ensemble des métadonnées de
partage à partir du chemin servi : titre, description, adresse canonique, image,
texte alternatif, locale et locales alternatives. `Layout.astro` s'y branche,
donc `og:*` et `twitter:*` suivent désormais la page, pas l'accueil.

Les aperçus sont générés par `scripts/build-images.mjs` (nouvelle section
`construireApercus`) :

| Page | Source (photographie réelle) | Fichier |
|---|---|---|
| Accueil | `01-sejour.jpg` | `public/images/apercus/og-accueil.jpg` |
| Guide | `06-vue-ensemble.jpg` | `og-guide.jpg` |
| Réservation | `05-cuisine.jpg` | `og-reserver.jpg` |
| Accès & arrivée | `04-mezzanine.jpg` | `og-acces.jpg` |
| Pages légales | repli sur l'accueil | `og-accueil.jpg` |

Recadrage centré 1200 × 630 (ratio 1.91:1 exigé par Open Graph), JPEG progressif
de 60 à 76 Ko — les réseaux sociaux n'acceptent ni SVG, ni AVIF, ni WebP. Le
manifeste `src/data/apercus.json` fait foi : une clé absente n'affiche aucune
balise `og:image` plutôt qu'une image cassée. `npm run images:build` régénère
les aperçus dont la source a changé.

`public/images/og-cover.jpg` (image unique de l'ancien layout) est supprimé : il
est remplacé par `apercus/og-accueil.jpg`, produit par le pipeline.

## 5. Sitemap et hreflang après la refonte

Vérifié sur le build (`dist/`) :

- `dist/sitemap.xml` — **28 adresses** (7 sections × 4 langues), chacune avec ses
  quatre `hreflang` et un `x-default`, aucune entrée `admin/` ni `tenant/` ;
- chaque page rendue porte `canonical`, quatre `<link rel="alternate">` et
  `x-default` vers la version française ;
- `og:url` et le canonical d'une page traduite pointent la bonne adresse
  (`/en/guide/`, `/de/reserver/`…).

Deux tests verrouillent la cohérence : les sections déclarées dans
`SECTIONS_MULTILINGUES` (`src/lib/seo.ts`) sont exactement celles que le
générateur trouve sur disque, et les pages privées n'annoncent aucune
traduction (`tests/seo.test.ts`).

## 6. Ce qui n'a pas pu être vérifié ici

- **Rich Results Test** : il exige une URL publique déployée et un navigateur ;
  l'hôte de la mission est sans affichage. Le contrôle local porte donc sur la
  conformité des propriétés (types, sources, cohérence avec le contenu visible)
  via `tests/donnees-structurees.test.ts` et sur le HTML produit. **À refaire
  après déploiement** sur l'accueil et le guide, en même temps que le contrôle
  Search Console.
- Photos salle de bain / terrasse / extérieur : toujours manquantes (volet 1
  §5). `image[]` n'annonce donc que les six photographies publiées.

## 7. Reste ouvert (dépend de kiki)

- **Avis réels** exportés d'Airbnb/Booking avec accord écrit : c'est ce qui
  activera la note agrégée (badge, section, `AggregateRating`).
- **Numéro d'enregistrement mairie** : dès qu'il est saisi dans
  `content/site.json`, il entre dans les données structurées sans changement de
  code.
