# Refonte — volet 2 : restructuration de l'accueil sur le modèle benchmark

**Date** : 2026-12-03 · **Périmètre** : `src/components/Vitrine.astro`, `src/i18n.ts`,
`src/lib/carte.ts`, `src/lib/contenu.ts`, `tests/`.
**Audit de départ** : [`docs/refonte/audit-prod-2026-12.md`](./audit-prod-2026-12.md), sections 3 et 4.

## Ordre des sections (avant → après)

L'audit (§3.2) relève un parcours de décision commun à toutes les références
sectorielles : bénéfice + lieu, puis récit d'accueil, logement, cas d'usage,
équipements, emplacement, « pourquoi réserver en direct », disponibilités,
tarifs, guide, FAQ, contact. L'accueil suit désormais cet ordre.

| # | Avant | Après |
|---|---|---|
| 1 | Héros « Appartement en duplex à Gruissan » | Héros **H1 bénéfice + lieu** (« Duplex vue mer à Gruissan Plage »), récit court, réassurance « réservation directe », 4 repères chiffrés dont la distance réelle de la plage |
| 2 | L'appartement (statistiques **+ grille d'équipements**) | **Récit d'accueil** (`#accueil`) : qui loue, comment se passe l'échange, où se situe la maison, 3 points clés |
| 3 | À proximité | L'appartement (`#appart`) : chiffres et description |
| 4 | Galerie | Galerie (`#galerie`) : photos par pièce, visionneuse |
| 5 | Tarifs | **Cas d'usage** (`#usages`) : en couple / en famille, 3 arguments chacun |
| 6 | Disponibilités | **Équipements et confort** (`#equipements`) : la grille sort du bloc « appartement » |
| 7 | Guide d'accueil | **Emplacement** (`#proxi`) : adresse, trois distances à pied réelles, **carte**, puis les 7 points du quartier |
| 8 | Avis clients (masqué si vide) | **Pourquoi réserver en direct** (`#direct`) : sans commission, contact direct, flexibilité, + prix d'appel |
| 9 | FAQ | Disponibilités (`#dispo`) |
| 10 | Conditions d'annulation | Tarifs (`#tarifs`) |
| 11 | Contact | Guide d'accueil (`#guide`) |
| 12 | — | Avis clients (`#avis`, toujours masqué tant que `content/avis.json` est vide) |
| 13 | — | FAQ (`#faq`) |
| 14 | — | Conditions d'annulation (`#annulation`) |
| 15 | — | Contact (`#contact`) |

Contraintes tenues : ancres de la navigation (`appart`, `proxi`, `galerie`,
`tarifs`, `dispo`) inchangées, `#faq`, `#annulation`, `#contact` conservées,
galerie par pièce et visionneuse intactes, calendrier de disponibilités et
JSON-LD (`LodgingBusiness` du layout, `FAQPage`, avis) inchangés.

`tests/vitrine.test.ts` verrouille cet ordre : une section déplacée casse le
test, tout comme une ancre du menu disparue du rendu.

## Ce que les nouvelles sections corrigent dans l'audit

| Écart mesuré (§3.3) | Correction |
|---|---|
| 3 — aucun argument « réserver en direct » côté visiteur | section `#direct` : trois arguments, dont la commission et le contact humain |
| 4 — pas de prix en un coup d'œil | prix d'appel « à partir de X € la nuit » dans `#direct` et dans le héros (distance réelle), avant le calendrier |
| 6 — le calendrier préremplit 31 nuits | hors périmètre du volet (volet « présélection d'un séjour type ») ; le calendrier est seulement déplacé après la promesse, il garde son comportement actuel |
| 8 — ordre des sections | cette page |
| — | défaut découvert en vérifiant les captures : **la page sautait automatiquement au calendrier au chargement** (voir plus bas) |

## Textes

Toutes les chaînes visibles passent par `src/i18n.ts`, dans les quatre langues
(`fr`, `en`, `es`, `de`) : 223 clés × 4 langues, `npm run validate:i18n` vert.
Nouvelles clés : `hero.stat.plage`, `hero.reassurance`, `accueil.*`,
`usages.*`, `equip.*`, `proxi.adresse.titre`, `proxi.carte.*`, `direct.*`.

Le H1 reste une clé traduite (`hero.title`), jamais du texte en dur : le volet 1
avait déjà posé la règle, `tests/vitrine.test.ts` la vérifie aussi.

## Carte de l'emplacement

- `src/lib/carte.ts` construit l'URL d'intégration **OpenStreetMap** (`export/embed.html`)
  et le lien plein écran à partir des coordonnées de `content/site.json` — les
  mêmes que le `geo` du JSON-LD. Aucune clé d'API, aucun secret, aucune
  coordonnée écrite dans le gabarit.
- L'iframe est en `loading="lazy"` : aucun appel tiers avant que le visiteur
  n'atteigne la section. Le lien « Ouvrir la carte en grand » sert de repli.
- Tests : `tests/carte.test.ts` (emprise, ordre longitude/latitude, bornes,
  zoom, coordonnées invalides → aucune carte).

## Prix d'appel

`prixDepartNuit()` (`src/lib/contenu.ts`) retient la plus basse des
`prix_nuit_min` publiées dans `content/tarifs.json` — aujourd'hui 120 €
(basse saison). Aucune moyenne, aucun montant inventé : si aucune saison ne
porte de prix, la section s'affiche sans montant. Testé dans
`tests/contenu.test.ts`.

## Défaut corrigé : la page sautait au calendrier au chargement

Mesuré en pilotant Chromium (DevTools Protocol) sur le build local :

| État | `scrollY` au chargement |
|---|---|
| Avant | `6731` (desktop) / `11185` (mobile) — la page atterrissait sur `#dispo` |
| Après | `0` / `0` |

Cause : le script du calendrier écrivait `#dispo` dans l'URL à chaque rendu, y
compris au premier. Un `history.replaceState` qui introduit un fragment fait
défiler le navigateur jusqu'à l'élément — reproduit isolément dans Chromium.
Le visiteur ne voyait donc jamais le haut de l'accueil.

Correctif : le fragment n'est écrit que sur une action de l'utilisateur
(changement de mois, flèches), jamais au premier rendu. `?mois=` reste mis à
jour, un lien partagé garde son mois. Gardé par un test dans
`tests/vitrine.test.ts`.

## Captures

| Fichier | Contenu |
|---|---|
| [`captures/volet-2-accueil-desktop.jpg`](./captures/volet-2-accueil-desktop.jpg) | page entière, 1440 px de large |
| [`captures/volet-2-accueil-mobile.jpg`](./captures/volet-2-accueil-mobile.jpg) | page entière, 390 px (mobile émulé, densité ×2) |
| [`captures/volet-2-emplacement-desktop.jpg`](./captures/volet-2-emplacement-desktop.jpg) | section emplacement, carte chargée |
| [`captures/volet-2-direct-mobile.jpg`](./captures/volet-2-direct-mobile.jpg) | section « réserver en direct », mobile |

La carte apparaît blanche sur les captures de page entière : la capture
au-delà du viewport ne compose pas un cadre hors processus (OpenStreetMap).
La capture dédiée de l'emplacement montre le rendu réel.

## Vérifications

```
npm run validate:i18n   ✅ 223 clés × 4 langues
npm run security:check  ✅
npm run check           ✅ 0 erreur
npm test                ✅ 1000 tests (nouveaux : carte, prix d'appel, ordre des sections)
npm run build           ✅ 35 pages
```

## Reste à faire (hors volet)

- **Téléphone / WhatsApp** (audit §5) : les boutons d'appel et le badge de
  contact direct existent, ils restent masqués tant que `content/site.json` ne
  porte pas de numéro réel.
- **Numéro d'enregistrement mairie** : toujours vide, mention masquée.
- **Avis clients** : section `#avis` écrite et masquée ; elle s'active dès que
  `content/avis.json` contient des avis complets dans les 4 langues.
- **Photos** salle de bain / terrasse / extérieur : le pipeline les prend dès
  qu'elles sont déposées et déclarées.
- **Meta description** : la promesse « à 150 m de la plage » (fausse au regard
  de `content/proximite.json` : 450 m à pied) est corrigée en « 450 m de la
  plage du Grazel » dans les 4 langues, pour ne pas contredire la section
  emplacement. Les titres SEO, eux, n'ont pas bougé.
