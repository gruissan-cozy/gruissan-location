# Refonte — volet 1 : photos réelles, pipeline AVIF/WebP, polices auto-hébergées

**Date** : 2026-12-03 · **Périmètre** : `src/components/Vitrine.astro`, `src/layouts/*`,
`src/styles/global.css`, `scripts/build-images.mjs`, `public/images/`, `public/fonts/`.
**Audit de départ** : [`docs/refonte/audit-prod-2026-12.md`](./audit-prod-2026-12.md), sections 2 et 4.

## Ce qui change

| Avant (mesuré en production) | Après |
|---|---|
| Héros = illustration SVG de substitution | Héros = photographie du séjour, recadrée en 4:5 (960 × 1200) |
| 6 JPEG de 260 à 322 Ko servis tels quels (**1,76 Mo**) | 27 variantes (54 fichiers) AVIF + WebP en 480/768/1200/1600 px, servies en `srcset` |
| 0 `srcset`, 0 `width`/`height` sur 8 balises `<img>` | `srcset` + `sizes` + dimensions intrinsèques partout (test de garde) |
| `fonts.googleapis.com` + `fonts.gstatic.com` (2 origines tierces, rendu bloqué) | Plus Jakarta Sans auto-hébergée (`public/fonts/`, 2 fichiers woff2, SIL OFL) |
| Aucun préchargement de l'image LCP | `<link rel="preload" as="image" imagesrcset … type="image/avif">` |

## Mesures (build local, `dist/`)

Premier écran de l'accueil, téléphone 390 px de large :

| Ressource | Poids |
|---|---|
| HTML (`index.html`, gzip) | 14,8 Ko |
| CSS global (gzip) | 11,0 Ko |
| JS du module (gzip) | 1,5 Ko |
| Police latine (woff2, déjà compressée) | 26,7 Ko |
| Héros AVIF 768 px (écran ×2) | 40,0 Ko |
| **Total premier écran (×2)** | **94 Ko** |
| Héros AVIF 960 px (écran ×3) → total | 69,5 Ko → **124 Ko** |

Objectif du volet : premier écran sous 500 Ko. Atteint avec une marge de 4×,
police incluse et sans requête tierce.

Page entière, si le visiteur fait défiler toute la galerie (téléphone ×2, toutes
les photos en 768 px AVIF) : 197 Ko d'images + 54 Ko de HTML/CSS/JS/police
= **≈ 251 Ko**, contre 1,76 Mo d'images avant. Les variantes 1200/1600 px ne
partent que sur les écrans qui les demandent réellement.

## Le pipeline (`scripts/build-images.mjs`)

- Dépendance : `sharp` (dépendance d'Astro, Apache 2.0). Aucun service externe,
  aucun secret.
- Entrées : chaque `src` listé dans `content/galerie.json` (donc toute photo
  déposée dans `public/images/galerie/` et déclarée est prise en compte, y
  compris salle de bain / terrasse / extérieur quand elles arriveront) + le
  recadrage 4:5 du héros depuis `01-sejour.jpg`.
- Sorties : `public/images/optimisees/<slug>-<largeur>.{avif,webp}`, **versionnées**
  (un déploiement n'a donc pas besoin de `sharp`) et `src/data/manifeste-images.json`,
  seule source de vérité pour les URL et les dimensions.
- Commande : `npm run images:build` (`--force` pour tout régénérer). Le script
  ne régénère que ce qui est plus vieux que sa source.

Une photo sans variante n'est **pas** publiée : mieux vaut une galerie
incomplète qu'un JPEG de 300 Ko sans dimensions. `tests/images.test.ts` échoue
si une photo du contenu n'a pas ses quatre largeurs sur disque, si un fichier
n'est pas un vrai AVIF/WebP, s'il dépasse 250 Ko, ou si une balise `<img>` du
code n'a ni `srcset` ni `width`/`height`.

## Polices

`Plus Jakarta Sans` (fonte variable 200–800) servie depuis `public/fonts/` :
sous-ensemble latin + latin-ext, `font-display: swap`, licence SIL OFL
versionnée (`public/fonts/OFL.txt`). Aucune feuille de style ni `preconnect`
tiers dans `Layout.astro` ni dans `AdminLayout.astro`.

Conséquence juridique traitée dans le même lot : la politique de confidentialité
ne cite plus Google Fonts comme destinataire (il n'y a plus de transmission
d'IP à un tiers) et le paragraphe sur les transferts hors UE le dit
explicitement. `tests/legal.test.ts` interdit le retour d'un hôte `fonts.*`.

## Reste à faire (volets suivants)

- Photos salle de bain / terrasse / extérieur : le pipeline les prendra dès
  qu'elles seront déposées et déclarées, sans changement de code.
- ~~`og-cover.jpg` (aperçu social) reste un JPEG statique 1200 × 630 : à
  régénérer depuis une photo réelle du séjour.~~ Fait au volet 5 : le pipeline
  produit un aperçu 1200 × 630 par page, recadré dans une photographie réelle
  (`public/images/apercus/`, voir [`volet-5-seo.md`](./volet-5-seo.md)).
